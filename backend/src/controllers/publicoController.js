/**
 * CONTROLADOR PÚBLICO (CLIENTES)
 * Rutas que usa el cliente desde su celular. No requieren login:
 * la mesa se identifica con el token que viene en el QR.
 * Solo se devuelven los datos necesarios (attributes) para no exponer información interna.
 */
const { Op } = require('sequelize')
const { sequelize, Mesa, Piso, Plato, Cuenta, Pedido, DetallePedido, Llamada, Empleado, Pago } = require('../models')
const restaurante = require('../config/restaurante')
const { calcularCuenta, redondear, motivoParaNoPedirCuenta } = require('../utils/cuentas')
const { transaccionStock, porcionesPorPlato, buscarFaltantes } = require('../utils/inventario')
const { platosEnCarta } = require('../utils/carta')
const { conImagen } = require('../utils/imagenes')
const { claveOpenRouter } = require('../utils/openrouter')
const { revisarNota } = require('../utils/notas')
const { revisarRelevancia } = require('../utils/relevanciaNota')
const { asegurarCodigo } = require('../facturacion/servicio')
const { pedidoDeCuenta } = require('../facturacion/datosCliente')
const { comprobanteDeCuenta, paraCliente, reglasParaCliente } = require('../facturacion/vista')

// Límites para evitar abusos (por ejemplo, alguien que envía pedidos sin parar).
const MAX_PLATOS_DISTINTOS = 20
const MAX_CANTIDAD_POR_PLATO = 20
const MAX_PEDIDOS_PENDIENTES = 3

// Busca la mesa activa que corresponde al token del QR (o null si no existe).
// Se reutiliza en las tres rutas públicas para no repetir la misma consulta.
function buscarMesa(token) {
  return Mesa.findOne({
    where: { token, activa: true },
    attributes: ['id', 'numero'],
    include: { model: Piso, attributes: ['numero', 'nombre'] },
  })
}

// Mensaje para el cliente cuando su pedido no se puede preparar (sin nombrar insumos).
async function mensajeSinStock(items, platos, faltantes, t) {
  const porciones = await porcionesPorPlato(t)
  const nombre = (platoId) => platos.find((p) => p.id === platoId).nombre

  for (const { platoId, cantidad } of items) {
    const quedan = porciones.get(platoId)
    if (quedan === undefined || cantidad <= quedan) continue
    // Con 0 porciones la carta ya no muestra el plato: el carrito lo quita solo al recargarla.
    if (quedan === 0) return `Se agotó ${nombre(platoId)}. Lo quitamos de tu pedido: revísalo y vuelve a enviarlo.`
    return `Solo ${quedan === 1 ? 'queda 1 porción' : `quedan ${quedan} porciones`} de ${nombre(platoId)}.`
  }
  // Cada plato alcanza por separado, pero comparten un insumo que no da para todos juntos.
  const afectados = items.filter((i) => faltantes.some((f) => f.platoIds.includes(i.platoId)))
  const nombres = [...new Set(afectados.map((i) => nombre(i.platoId)))]
  return `No alcanza para preparar ${nombres.join(' y ')} en esas cantidades. Reduce alguna.`
}

// GET /api/publico/mesas/:token
// Lo que ve el cliente al escanear el QR: su mesa y la carta disponible.
async function verCarta(req, res) {
  const mesa = await buscarMesa(req.params.token)
  if (!mesa) return res.status(404).json({ mensaje: 'Este código QR no es válido' })

  const platos = await platosEnCarta()
  // "asistente" le indica a la carta si debe mostrar el botón del chat (solo si hay clave configurada).
  res.json({ mesa, platos: platos.map(conImagen), asistente: Boolean(claveOpenRouter()) })
}

// POST /api/publico/mesas/:token/pedidos
// Body: { items: [{ platoId: 4, cantidad: 2 }, ...], nota: "sin cebolla" }
// Crea un pedido en la cuenta abierta de la mesa (si no hay cuenta, la abre).
async function crearPedido(req, res) {
  // "Desestructuración": saca items y nota del cuerpo de la petición (JSON enviado por el frontend).
  const { items, nota } = req.body

  // 1. Validar lo que envía el cliente. Nunca confiar en los datos del navegador.
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ mensaje: 'El pedido está vacío' })
  }
  if (items.length > MAX_PLATOS_DISTINTOS) {
    return res.status(400).json({ mensaje: 'El pedido tiene demasiados platos' })
  }
  for (const item of items) {
    // Number.isInteger evita cantidades como 1.5, "2" (texto) o -3.
    const cantidadValida =
      Number.isInteger(item.cantidad) && item.cantidad >= 1 && item.cantidad <= MAX_CANTIDAD_POR_PLATO
    if (!Number.isInteger(item.platoId) || !cantidadValida) {
      return res.status(400).json({ mensaje: `La cantidad de cada plato debe estar entre 1 y ${MAX_CANTIDAD_POR_PLATO}` })
    }
  }
  if (nota != null && typeof nota !== 'string') {
    return res.status(400).json({ mensaje: 'La nota debe ser un texto' })
  }
  if (nota && nota.length > 255) {
    return res.status(400).json({ mensaje: 'La nota es demasiado larga' })
  }

  const mesa = await buscarMesa(req.params.token)
  if (!mesa) return res.status(404).json({ mensaje: 'Este código QR no es válido' })

  // 2. Leer los precios desde la base de datos (no desde el navegador, donde se podrían cambiar).
  const ids = items.map((i) => i.platoId)
  // where: { id: [4, 9] } genera en SQL: WHERE id IN (4, 9)
  const platos = await Plato.findAll({ where: { id: ids, disponible: true, retirado: false } })
  // new Set(ids) quita los ids repetidos. Si la base devolvió menos platos que los pedidos,
  // es porque alguno no existe o se marcó como agotado mientras el cliente elegía.
  if (platos.length !== new Set(ids).size) {
    return res.status(409).json({ mensaje: 'Algún plato se agotó. Actualiza la carta e inténtalo de nuevo.' })
  }

  // La nota tiene que tratar de la comida ("sin cebolla", "bien cocido"), no de cualquier cosa ("six seven").
  const sinRelacion = await revisarRelevancia(nota, platos)
  if (sinRelacion) return res.status(400).json({ mensaje: sinRelacion.mensaje })

  // Filtro de notas absurdas: la cocina no puede preparar "arroz chaufa sin arroz".
  const absurda = await revisarNota(nota, { pedido: platos })
  if (absurda) return res.status(400).json({ mensaje: absurda.mensaje })

  // 3. Guardar todo dentro de una TRANSACCIÓN: o se guarda el pedido completo, o no se guarda nada.
  // Todas las consultas dentro reciben { transaction: t }. Si algo falla, Sequelize
  // deshace todo (ROLLBACK); si todo sale bien, lo confirma (COMMIT).
  const resultado = await transaccionStock(async (t) => {
    // Bloquea la fila de la mesa hasta terminar. Si dos personas de la misma mesa piden a la vez,
    // la segunda espera a la primera y así no se abren dos cuentas para la misma mesa.
    await Mesa.findByPk(mesa.id, { lock: t.LOCK.UPDATE, transaction: t })

    // ¿Alcanzan los insumos para todo el pedido? Los insumos quedan bloqueados hasta guardar,
    // así dos mesas no pueden quedarse a la vez con la última porción.
    const faltantes = await buscarFaltantes(items, t)
    if (faltantes.length > 0) return { status: 409, error: await mensajeSinStock(items, platos, faltantes, t) }

    // La primera vez que la mesa pide se abre su cuenta; los siguientes pedidos se suman a la misma.
    let cuenta = await Cuenta.findOne({ where: { mesaId: mesa.id, estado: 'abierta' }, transaction: t })
    if (!cuenta) {
      cuenta = await Cuenta.create({ mesaId: mesa.id }, { transaction: t })
    }

    const pendientes = await Pedido.count({
      where: { cuentaId: cuenta.id, estado: ['por_confirmar', 'pendiente'] },
      transaction: t,
    })
    // Si la mesa ya tiene varios pedidos que la cocina ni siquiera ha empezado, no se acepta otro.
    // Se devuelve el error y fuera de la transacción se responde con el 429 (demasiadas peticiones).
    if (pendientes >= MAX_PEDIDOS_PENDIENTES) {
      return { status: 429, error: 'Espera a que la cocina reciba tus pedidos anteriores' }
    }

    // Protección contra pedidos falsos: si ningún mozo verificó la mesa todavía,
    // el pedido espera su confirmación ("por_confirmar") y no llega a la cocina.
    const estado = cuenta.verificada ? 'pendiente' : 'por_confirmar'
    const nuevo = await Pedido.create({ cuentaId: cuenta.id, nota: nota || null, estado }, { transaction: t })
    // bulkCreate inserta varias filas en una sola consulta: una por cada plato del pedido.
    // Se guarda el precio actual del plato (precioUnitario) por si mañana cambia en la carta.
    await DetallePedido.bulkCreate(
      items.map((item) => ({
        pedidoId: nuevo.id,
        platoId: item.platoId,
        cantidad: item.cantidad,
        precioUnitario: platos.find((p) => p.id === item.platoId).precio,
      })),
      { transaction: t },
    )
    return { pedido: nuevo }
  })

  if (resultado.error) return res.status(resultado.status).json({ mensaje: resultado.error })
  const { pedido } = resultado
  // 201 = Created (se creó un recurso nuevo). Se devuelve el estado para que el cliente
  // sepa si su pedido ya está en cocina o espera la confirmación del mozo.
  res.status(201).json({ id: pedido.id, estado: pedido.estado })
}

// GET /api/publico/mesas/:token/pedidos
// Los pedidos de la cuenta abierta de la mesa, para que el cliente vea su estado y el total.
async function verPedidos(req, res) {
  const mesa = await buscarMesa(req.params.token)
  if (!mesa) return res.status(404).json({ mensaje: 'Este código QR no es válido' })

  const cuenta = await Cuenta.findOne({ where: { mesaId: mesa.id, estado: 'abierta' } })
  if (!cuenta) return res.json({ pedidos: [], total: 0 }) // la mesa todavía no ha pedido nada

  const pedidos = await Pedido.findAll({
    where: { cuentaId: cuenta.id },
    attributes: ['id', 'estado', 'nota', 'createdAt'],
    include: {
      model: DetallePedido,
      as: 'detalles',
      attributes: ['id', 'cantidad', 'precioUnitario'],
      include: { model: Plato, attributes: ['nombre'] },
    },
    order: [['createdAt', 'DESC']],
  })

  // Total consumido: suma de cantidad × precio de los pedidos que no se cancelaron.
  const total = pedidos
    .filter((p) => p.estado !== 'cancelado')
    .flatMap((p) => p.detalles)
    .reduce((suma, d) => suma + d.cantidad * d.precioUnitario, 0)

  // Se redondea a 2 decimales porque las sumas con decimales en JavaScript pueden dar 84.99999…
  res.json({ pedidos, total: Math.round(total * 100) / 100 })
}

// Llamada activa = la que todavía no se atendió.
const ACTIVA = ['pendiente', 'en_camino']

// GET /api/publico/mesas/:token/llamadas
// La llamada activa de la mesa (o null), para mostrar al cliente "Luis va en camino".
async function verLlamada(req, res) {
  const mesa = await buscarMesa(req.params.token)
  if (!mesa) return res.status(404).json({ mensaje: 'Este código QR no es válido' })

  const llamada = await Llamada.findOne({
    where: { mesaId: mesa.id, estado: ACTIVA },
    attributes: ['id', 'motivo', 'estado', 'createdAt'],
    // Solo el nombre del mozo: el cliente no necesita más datos del empleado.
    include: { model: Empleado, as: 'atendidaPor', attributes: ['nombre'] },
  })
  // "motivoSinCuenta": por qué todavía no puede pedir la cuenta (null si ya puede). La pantalla lo usa
  // para desactivar el botón y explicarlo.
  res.json({ llamada, motivoSinCuenta: await motivoParaNoPedirCuenta(mesa.id) }) // llamada es null si no hay una activa
}

// POST /api/publico/mesas/:token/llamadas   Body: { motivo: "atencion" | "cuenta" }
async function llamarMozo(req, res) {
  const { motivo } = req.body
  if (!['atencion', 'cuenta'].includes(motivo)) {
    return res.status(400).json({ mensaje: 'Motivo no válido' })
  }

  const mesa = await buscarMesa(req.params.token)
  if (!mesa) return res.status(404).json({ mensaje: 'Este código QR no es válido' })

  // La cuenta solo se puede pedir cuando ya entregaron algo (no se confía en que el botón esté desactivado).
  if (motivo === 'cuenta') {
    const motivoSin = await motivoParaNoPedirCuenta(mesa.id)
    if (motivoSin) return res.status(409).json({ mensaje: motivoSin })
  }

  // Si la mesa ya tiene una llamada activa no se crea otra: tocar el botón 10 veces
  // no debe llenar el panel del mozo de avisos repetidos.
  const activa = await Llamada.findOne({ where: { mesaId: mesa.id, estado: ACTIVA } })
  if (activa) {
    // Si primero llamó por "atención" y ahora pide la cuenta, se actualiza el motivo.
    if (activa.motivo !== motivo) await activa.update({ motivo })
    return res.json({ id: activa.id })
  }

  const llamada = await Llamada.create({ mesaId: mesa.id, motivo })
  res.status(201).json({ id: llamada.id })
}

// Minutos que el cliente sigue viendo su cuenta como "pagada" después de que se cierra.
const MINUTOS_CUENTA_CERRADA = 15
const MAX_PAGOS_POR_CONFIRMAR = 5

// GET /api/publico/mesas/:token/cuenta
// La cuenta de la mesa: lo consumido (agrupado por plato), los pagos y lo que falta pagar.
async function verCuenta(req, res) {
  const mesa = await buscarMesa(req.params.token)
  if (!mesa) return res.status(404).json({ mensaje: 'Este código QR no es válido' })

  // Primero se busca la cuenta abierta. Si no hay, la que se cerró hace poco, para que el
  // cliente que acaba de pagar vea "¡Gracias!" en lugar de una cuenta vacía.
  let cuenta = await Cuenta.findOne({ where: { mesaId: mesa.id, estado: 'abierta' } })
  if (!cuenta) {
    const desde = new Date(Date.now() - MINUTOS_CUENTA_CERRADA * 60000)
    cuenta = await Cuenta.findOne({
      where: { mesaId: mesa.id, estado: 'cerrada', cerradaEn: { [Op.gte]: desde } }, // Op.gte = mayor o igual
      order: [['cerradaEn', 'DESC']],
    })
  }
  const yape = { numero: restaurante.yapeNumero, titular: restaurante.yapeTitular }
  if (!cuenta) return res.json({ estado: null, yape })

  const totales = await calcularCuenta(cuenta.id)

  // Agrupa lo consumido por plato: 2 pedidos de "1 ceviche" se muestran como "2 × Ceviche".
  const platos = await Plato.findAll({ attributes: ['id', 'nombre'] })
  const lineas = {}
  for (const pedido of totales.pedidos.filter((p) => p.estado !== 'cancelado')) {
    for (const d of pedido.detalles) {
      const clave = `${d.platoId}-${d.precioUnitario}`
      lineas[clave] ??= { nombre: platos.find((p) => p.id === d.platoId)?.nombre, cantidad: 0, precio: d.precioUnitario }
      lineas[clave].cantidad += d.cantidad
    }
  }

  // Boleta o factura. Con la cuenta abierta, cualquiera de la mesa puede ver y completar los datos.
  // Ya cerrada, solo quien trae el código privado de la cuenta (otro cliente en la misma mesa no ve nada).
  let comprobante = null
  let codigo
  if (cuenta.estado === 'abierta' || (req.query.codigo && req.query.codigo === cuenta.codigo)) {
    codigo = await asegurarCodigo(cuenta)
    comprobante = {
      pedido: pedidoDeCuenta(cuenta),
      emitido: paraCliente(await comprobanteDeCuenta(cuenta.id)),
      ...reglasParaCliente(),
    }
  }

  res.json({
    estado: cuenta.estado,
    codigo,
    comprobante,
    consumido: totales.consumido,
    pagado: totales.pagado,
    porConfirmar: totales.porConfirmar,
    saldo: totales.saldo,
    lineas: Object.values(lineas),
    pagos: totales.pagos
      .filter((p) => p.estado !== 'rechazado')
      .map((p) => ({ id: p.id, monto: p.monto, metodo: p.metodo, estado: p.estado })),
    yape,
  })
}

// POST /api/publico/mesas/:token/pagos   Body: { monto: 42.5, metodo: "yape" }
// El cliente avisa que pagó (Yape/Plin) o que pagará (efectivo/tarjeta). Queda "pendiente"
// hasta que el personal confirme. Varias personas de la mesa pueden pagar su parte.
async function avisarPago(req, res) {
  // Number() convierte el texto a número; si no es un número válido da NaN y "!(NaN > 0)" es true.
  const monto = redondear(Number(req.body.monto))
  const { metodo } = req.body
  if (!['yape', 'plin', 'efectivo', 'tarjeta'].includes(metodo)) {
    return res.status(400).json({ mensaje: 'Medio de pago no válido' })
  }
  if (!(monto > 0)) return res.status(400).json({ mensaje: 'El monto debe ser mayor que 0' })

  const mesa = await buscarMesa(req.params.token)
  if (!mesa) return res.status(404).json({ mensaje: 'Este código QR no es válido' })

  const resultado = await sequelize.transaction(async (t) => {
    // Bloqueo de la mesa: si dos amigos pagan a la vez, el segundo espera y ve el saldo actualizado.
    await Mesa.findByPk(mesa.id, { lock: t.LOCK.UPDATE, transaction: t })
    const cuenta = await Cuenta.findOne({ where: { mesaId: mesa.id, estado: 'abierta' }, transaction: t })
    if (!cuenta) return { error: 'Tu mesa no tiene una cuenta abierta' }

    const totales = await calcularCuenta(cuenta.id, t)
    // Lo que todavía se puede pagar: el saldo menos lo que otros ya avisaron que pagaron.
    const disponible = redondear(totales.saldo - totales.porConfirmar)
    if (monto > disponible) return { error: `El monto máximo a pagar es S/ ${disponible.toFixed(2)}` }
    if (totales.pagos.filter((p) => p.estado === 'pendiente').length >= MAX_PAGOS_POR_CONFIRMAR) {
      return { error: 'Espera a que el personal confirme los pagos anteriores' }
    }

    const pago = await Pago.create({ cuentaId: cuenta.id, monto, metodo, origen: 'cliente' }, { transaction: t })
    return { pago }
  })

  if (resultado.error) return res.status(409).json({ mensaje: resultado.error })
  res.status(201).json({ id: resultado.pago.id })
}

module.exports = { buscarMesa, verCarta, crearPedido, verPedidos, verLlamada, llamarMozo, verCuenta, avisarPago }
