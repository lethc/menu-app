/**
 * CONTROLADOR DE REPORTES → /api/reportes
 * Responde las tres preguntas del dueño del restaurante:
 *   1. ¿Cuánto vendemos?            → ventas, cuentas atendidas, ticket promedio y platos más pedidos
 *   2. ¿Cuánto perdemos?            → clientes que se fueron sin pagar (cuentas en estado "fuga")
 *   3. ¿Qué tan rápido atendemos?   → tiempos de cocina, de entrega y de respuesta al llamar al mozo,
 *                                     y cuánto tarda cada cocinero en preparar sus pedidos
 * Todo se calcula por rango de fechas y se desglosa por piso, que es lo que
 * permite ver en qué parte del local se está fallando.
 *
 * Los datos se leen con Sequelize y se suman en JavaScript (no en SQL) para que el
 * código sea fácil de seguir; para un restaurante son pocos miles de filas por semana.
 */
const { Op } = require('sequelize')
const { Piso, Mesa, Cuenta, Pedido, DetallePedido, Plato, Pago, Llamada, Empleado } = require('../models')
const { redondear } = require('../utils/cuentas')
const etiquetaCocina = require('../utils/etiquetaCocina')

// Lima está en UTC-5 todo el año (no tiene horario de verano).
const DESFASE_LIMA_MS = 5 * 60 * 60 * 1000
const MAX_DIAS = 366
// Una llamada sin responder por más de 3 minutos cuenta como "demorada" (igual que en el panel del mozo).
const LIMITE_LLAMADA_MIN = 3
// Un pedido que tarda más de 30 minutos desde que se hace hasta que llega a la mesa cuenta como "lento".
const LIMITE_PEDIDO_MIN = 30
// Un cocinero se marca como lento si prepara más de 30 % por encima del promedio de la cocina,
// pero solo con 5 pedidos o más: con menos, el promedio no dice nada.
const COCINERO_FACTOR = 1.3
const COCINERO_MIN_PEDIDOS = 5

// Convierte "2026-12-01" en la fecha y hora exacta en que empieza ese día en Lima.
const inicioDelDia = (texto) => new Date(`${texto}T00:00:00-05:00`)
const finDelDia = (texto) => new Date(`${texto}T23:59:59.999-05:00`)

// Fecha de hoy en Lima con el formato "AAAA-MM-DD".
function hoyEnLima() {
  return new Date(Date.now() - DESFASE_LIMA_MS).toISOString().slice(0, 10)
}

// "AAAA-MM-DD" del día de Lima al que pertenece una fecha. Sirve para agrupar ventas por día.
function diaEnLima(fecha) {
  return new Date(new Date(fecha).getTime() - DESFASE_LIMA_MS).toISOString().slice(0, 10)
}

// Minutos entre dos fechas, con un decimal. Devuelve null si falta alguna (el paso aún no ocurrió).
function minutosEntre(desde, hasta) {
  if (!desde || !hasta) return null
  const minutos = (new Date(hasta) - new Date(desde)) / 60000
  return minutos >= 0 ? minutos : null
}

// Promedio de una lista de números ignorando los null. Si no hay datos devuelve null
// (así el frontend muestra "—" en lugar de un 0 que parecería una atención perfecta).
function promedio(numeros) {
  const validos = numeros.filter((n) => n !== null)
  if (validos.length === 0) return null
  return Math.round((validos.reduce((suma, n) => suma + n, 0) / validos.length) * 10) / 10
}

// Suma una lista de números con 2 decimales.
const sumar = (numeros) => redondear(numeros.reduce((suma, n) => suma + Number(n), 0))

function fechaValida(fecha) {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false
  const inicio = inicioDelDia(fecha)
  return !isNaN(inicio) && diaEnLima(inicio) === fecha
}

function leerRango(desde = hoyEnLima(), hasta = desde) {
  if (!fechaValida(desde) || !fechaValida(hasta)) {
    return { error: 'Ingresa fechas válidas con el formato AAAA-MM-DD' }
  }
  if (desde > hasta) return { error: 'La fecha de inicio no puede ser posterior a la final' }
  const dias = Math.round((inicioDelDia(hasta) - inicioDelDia(desde)) / 86400000) + 1
  if (dias > MAX_DIAS) return { error: `El rango máximo es de ${MAX_DIAS} días` }
  return { desde, hasta, dias }
}

async function calcularReporte({ desde, hasta, dias }) {
  const entre = { [Op.between]: [inicioDelDia(desde), finDelDia(hasta)] }

  // Cada consulta es independiente, así que se lanzan juntas con Promise.all.
  const [pisos, pagos, fugas, cuentasCerradas, pedidos, detalles, llamadas] = await Promise.all([
    Piso.findAll({ order: [['numero', 'ASC']] }),
    // Ventas = pagos confirmados. Los pendientes o rechazados todavía no son dinero cobrado.
    Pago.findAll({
      where: { estado: 'confirmado', createdAt: entre },
      include: { model: Cuenta, attributes: ['id'], include: { model: Mesa, attributes: ['pisoId'] } },
    }),
    // Pérdidas = cuentas donde los clientes se fueron sin pagar.
    Cuenta.findAll({
      where: { estado: 'fuga', cerradaEn: entre },
      include: [
        { model: Mesa, attributes: ['numero', 'pisoId'] },
        { model: Empleado, as: 'cerradaPor', attributes: ['nombre'] },
      ],
      order: [['cerradaEn', 'DESC']],
    }),
    Cuenta.findAll({
      where: { estado: 'cerrada', cerradaEn: entre },
      include: { model: Mesa, attributes: ['pisoId'] },
    }),
    // Pedidos que llegaron a la cocina en el rango (los cancelados no cuentan).
    Pedido.findAll({
      where: { createdAt: entre, estado: { [Op.ne]: 'cancelado' } },
      include: [
        { model: Cuenta, attributes: ['id'], include: { model: Mesa, attributes: ['pisoId'] } },
        // Para el reporte por cocinero: quién lo preparó y cuántos platos llevaba.
        {
          model: Empleado,
          as: 'cocinero',
          attributes: ['id', 'nombre', 'rol', 'cocinaEtiqueta', 'cocinaNumero', 'pisoId'],
          include: { model: Piso, attributes: ['nombre'] },
        },
        { model: DetallePedido, as: 'detalles', attributes: ['cantidad'] },
      ],
    }),
    DetallePedido.findAll({
      include: [
        { model: Pedido, attributes: [], where: { createdAt: entre, estado: { [Op.ne]: 'cancelado' } } },
        { model: Plato, attributes: ['nombre', 'categoria'] },
      ],
    }),
    Llamada.findAll({
      where: { createdAt: entre },
      include: { model: Mesa, attributes: ['pisoId'] },
    }),
  ])

  // ---- Reporte por piso (más una fila "Todo el local" que suma los tres pisos) ----
  function calcularPiso(pisoId) {
    // pisoId === null significa "todos los pisos".
    const delPiso = (fila, pisoDeLaFila) => pisoId === null || pisoDeLaFila === pisoId

    const pagosPiso = pagos.filter((p) => delPiso(p, p.Cuenta.Mesa.pisoId))
    const fugasPiso = fugas.filter((c) => delPiso(c, c.Mesa.pisoId))
    const cerradasPiso = cuentasCerradas.filter((c) => delPiso(c, c.Mesa.pisoId))
    const pedidosPiso = pedidos.filter((p) => delPiso(p, p.Cuenta.Mesa.pisoId))
    const llamadasPiso = llamadas.filter((l) => delPiso(l, l.Mesa.pisoId))

    const ventas = sumar(pagosPiso.map((p) => p.monto))
    const perdido = sumar(fugasPiso.map((c) => c.montoPerdido || 0))
    const cuentasAtendidas = cerradasPiso.length + fugasPiso.length

    // Tiempos de los pedidos: cuánto tarda la cocina y cuánto tarda el mozo en llevarlo.
    const tiemposCocina = pedidosPiso.map((p) => minutosEntre(p.createdAt, p.listoEn))
    const tiemposEntrega = pedidosPiso.map((p) => minutosEntre(p.listoEn, p.entregadoEn))
    const tiemposTotales = pedidosPiso.map((p) => minutosEntre(p.createdAt, p.entregadoEn)).filter((t) => t !== null)

    // Tiempos de las llamadas: cuánto tardó un mozo en tocar "Voy". Una llamada que sigue
    // sin respuesta también se cuenta como demorada si ya pasó el límite.
    const respuestas = llamadasPiso.map((l) => minutosEntre(l.createdAt, l.enCaminoEn ?? l.atendidaEn))
    const demoradas = llamadasPiso.filter((l, i) => {
      const espera = respuestas[i] ?? (Date.now() - new Date(l.createdAt)) / 60000
      return espera > LIMITE_LLAMADA_MIN
    }).length

    return {
      ventas,
      perdido,
      // De cada S/ 100 que se debieron cobrar, cuántos se perdieron.
      porcentajePerdido: ventas + perdido > 0 ? Math.round((perdido / (ventas + perdido)) * 1000) / 10 : 0,
      cuentasCerradas: cerradasPiso.length,
      cuentasEnFuga: fugasPiso.length,
      ticketPromedio: cerradasPiso.length > 0 ? redondear(ventas / cerradasPiso.length) : null,
      cuentasAtendidas,
      pedidos: pedidosPiso.length,
      minCocina: promedio(tiemposCocina),
      minEntrega: promedio(tiemposEntrega),
      pedidosLentos: tiemposTotales.filter((t) => t > LIMITE_PEDIDO_MIN).length,
      pedidosMedidos: tiemposTotales.length,
      llamadas: llamadasPiso.length,
      minRespuestaLlamada: promedio(respuestas),
      llamadasDemoradas: demoradas,
    }
  }

  const porPiso = pisos.map((piso) => ({ pisoId: piso.id, piso: piso.nombre, ...calcularPiso(piso.id) }))
  const total = calcularPiso(null)

  // ---- Tiempos por cocinero ----
  // Solo cuentan los pedidos que ya salieron de cocina. El tiempo de preparación va desde que el cocinero
  // toca "Empezar" (o toma el pedido de otro) hasta "Listo": no incluye la espera antes de empezar
  // (que depende de cuánto trabajo había) ni el tiempo que tarda el mozo en llevarlo.
  const preparados = pedidos.filter((p) => p.listoEn)
  const tiempoDePreparacion = (p) => minutosEntre(p.cocineroDesde ?? p.preparandoEn, p.listoEn)
  const resumirCocinero = (lista) => ({
    pedidos: lista.length,
    platos: lista.reduce((suma, p) => suma + p.detalles.reduce((s, d) => s + d.cantidad, 0), 0),
    minPreparacion: promedio(lista.map(tiempoDePreparacion)),
    minMasLento: lista.length ? Math.round(Math.max(...lista.map((p) => tiempoDePreparacion(p) ?? 0)) * 10) / 10 : null,
  })
  const gruposCocineros = new Map()
  for (const p of preparados.filter((p) => p.cocinero)) {
    if (!gruposCocineros.has(p.cocinero.id)) gruposCocineros.set(p.cocinero.id, { cocinero: p.cocinero, lista: [] })
    gruposCocineros.get(p.cocinero.id).lista.push(p)
  }
  const promedioCocina = resumirCocinero(preparados.filter((p) => p.cocinero))
  const porCocinero = [...gruposCocineros.values()]
    .map(({ cocinero, lista }) => {
      const resumen = resumirCocinero(lista)
      return {
        id: cocinero.id,
        nombre: cocinero.nombre,
        cocina: etiquetaCocina(cocinero),
        ...resumen,
        // Más lento que el resto de la cocina (solo con suficientes pedidos para que el promedio signifique algo).
        lento:
          resumen.pedidos >= COCINERO_MIN_PEDIDOS &&
          resumen.minPreparacion !== null &&
          promedioCocina.minPreparacion !== null &&
          resumen.minPreparacion > promedioCocina.minPreparacion * COCINERO_FACTOR,
      }
    })
    .sort((a, b) => b.pedidos - a.pedidos || a.nombre.localeCompare(b.nombre))

  // ---- Ventas por día (rellena con 0 los días sin ventas para que el gráfico no tenga huecos) ----
  const ventasPorDia = {}
  for (let i = 0; i < dias; i++) {
    ventasPorDia[diaEnLima(new Date(inicioDelDia(desde).getTime() + i * 86400000 + 3600000))] = 0
  }
  for (const pago of pagos) {
    const dia = diaEnLima(pago.createdAt)
    ventasPorDia[dia] = redondear((ventasPorDia[dia] || 0) + Number(pago.monto))
  }

  // ---- Ventas por medio de pago ----
  const porMetodo = {}
  for (const pago of pagos) porMetodo[pago.metodo] = redondear((porMetodo[pago.metodo] || 0) + Number(pago.monto))

  // ---- Platos más pedidos ----
  const platos = {}
  for (const d of detalles) {
    const nombre = d.Plato.nombre
    platos[nombre] ??= { nombre, categoria: d.Plato.categoria, cantidad: 0, ingresos: 0 }
    platos[nombre].cantidad += d.cantidad
    platos[nombre].ingresos = redondear(platos[nombre].ingresos + d.cantidad * Number(d.precioUnitario))
  }
  const topPlatos = Object.values(platos)
    .sort((a, b) => b.cantidad - a.cantidad)
    .slice(0, 8)

  return {
    desde,
    hasta,
    total,
    porPiso,
    ventasPorDia: Object.entries(ventasPorDia).map(([dia, monto]) => ({ dia, monto })),
    porMetodo,
    topPlatos,
    porCocinero,
    promedioCocina, // el promedio de toda la cocina, para comparar a cada cocinero
    sinCocinero: preparados.filter((p) => !p.cocinero).length, // pedidos de antes de que se registrara quién cocina
    // Detalle de cada pérdida: cuándo, en qué mesa, cuánto y quién la registró (para revisarla).
    fugas: fugas.map((c) => ({
      id: c.id,
      fecha: c.cerradaEn,
      mesa: c.Mesa.numero,
      piso: pisos.find((p) => p.id === c.Mesa.pisoId)?.nombre,
      monto: Number(c.montoPerdido || 0),
      registradoPor: c.cerradaPor?.nombre || null,
    })),
    limites: {
      llamadaMin: LIMITE_LLAMADA_MIN,
      pedidoMin: LIMITE_PEDIDO_MIN,
      cocineroFactor: COCINERO_FACTOR,
      cocineroMinPedidos: COCINERO_MIN_PEDIDOS,
    },
  }
}

// GET /api/reportes?desde=2026-12-01&hasta=2026-12-07   (sin parámetros: solo hoy)
async function resumen(req, res) {
  const rango = leerRango(req.query.desde || undefined, req.query.hasta || undefined)
  if (rango.error) return res.status(400).json({ mensaje: rango.error })
  res.json(await calcularReporte(rango))
}

module.exports = { resumen, leerRango, calcularReporte, inicioDelDia, finDelDia }
