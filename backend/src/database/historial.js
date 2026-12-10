/**
 * HISTORIAL DE PRUEBA
 * Uso: npm run db:historial          (14 días)    ·    npm run db:historial -- 30   (30 días)
 *
 * Los reportes necesitan días de operación para tener algo que mostrar. En vez de
 * esperar semanas, este script INVENTA el historial de los últimos días: cuentas ya
 * cerradas, con pedidos, pagos y llamadas al mozo, y algunos clientes que se fueron sin pagar.
 * No borra nada: agrega datos nuevos a los que ya existan. Para empezar de cero usa db:seed.
 *
 * Los números simulan un restaurante real con un problema: el 3.er piso (la terraza)
 * es más lento y es donde más gente se va sin pagar, así los reportes tienen algo que contar.
 * (Más adelante estos mismos datos sirven para entrenar la predicción de demanda.)
 */
require('dotenv').config({ quiet: true })
const { sequelize, Piso, Mesa, Empleado, Plato, Cuenta, Pedido, DetallePedido, Pago, Llamada } = require('../models')

// Generador de números aleatorios con "semilla": siempre produce la misma secuencia,
// así dos personas que ejecutan el script obtienen los mismos reportes.
function crearAzar(semilla) {
  let s = semilla
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const azar = crearAzar(2026)
const entre = (min, max) => min + azar() * (max - min) // número decimal entre min y max
const elegir = (lista) => lista[Math.floor(azar() * lista.length)]
const sumarMin = (fecha, minutos) => new Date(fecha.getTime() + minutos * 60000)

// Cómo se comporta cada piso. "lentitud" multiplica los tiempos de atención y
// "fuga" es la probabilidad de que una cuenta termine con clientes que no pagaron.
const PERFIL_PISO = {
  1: { lentitud: 1.0, fuga: 0.03 },
  2: { lentitud: 1.15, fuga: 0.05 },
  3: { lentitud: 1.7, fuga: 0.12 }, // la terraza: está lejos de la cocina y casi sin supervisión
}

// Horas de entrada de los clientes: almuerzo (12–15 h) y cena (19–22 h).
const HORAS_PICO = [12, 12, 13, 13, 13, 14, 14, 15, 19, 19, 20, 20, 20, 21, 21, 22]

async function generar(dias) {
  const [pisos, mesas, platos, mozos, caja] = await Promise.all([
    Piso.findAll(),
    Mesa.findAll(),
    Plato.findAll({ where: { disponible: true, retirado: false } }),
    Empleado.findAll({ where: { rol: 'mozo' } }),
    Empleado.findOne({ where: { rol: 'caja' } }),
  ])
  if (!pisos.length || !platos.length || !caja) {
    throw new Error('Primero carga los datos base con: npm run db:seed')
  }

  const ahora = new Date()
  let totalCuentas = 0
  let totalFugas = 0

  for (let atras = dias - 1; atras >= 0; atras--) {
    // Un día más tranquilo entre semana y más movimiento viernes, sábado y domingo.
    const dia = new Date(ahora.getTime() - atras * 86400000)
    const diaSemana = dia.getDay()
    const cuentasDelDia = Math.round(entre(14, 20) * ([5, 6, 0].includes(diaSemana) ? 1.6 : 1))

    for (let i = 0; i < cuentasDelDia; i++) {
      // Hora de llegada en hora de Lima (UTC-5): se arma sobre el día de Lima de esa fecha.
      const diaLima = new Date(dia.getTime() - 5 * 3600000).toISOString().slice(0, 10)
      const llegada = new Date(`${diaLima}T${String(elegir(HORAS_PICO)).padStart(2, '0')}:00:00-05:00`)
      llegada.setMinutes(Math.floor(entre(0, 59)))
      // Hoy solo se simula lo que ya pasó (los clientes tardan ~2 h en comer y pagar).
      if (llegada > sumarMin(ahora, -120)) continue

      const piso = elegir(pisos)
      const perfil = PERFIL_PISO[piso.numero] || PERFIL_PISO[1]
      const mesa = elegir(mesas.filter((m) => m.pisoId === piso.id))
      const mozosDelPiso = mozos.filter((m) => m.pisoId === piso.id)

      // ---- Pedidos: 1 o 2 por visita, cada uno con 1 a 4 platos ----
      const pedidos = []
      let consumido = 0
      let ultimaEntrega = llegada
      for (let p = 0; p < (azar() < 0.35 ? 2 : 1); p++) {
        const creado = sumarMin(llegada, p === 0 ? entre(2, 6) : entre(30, 50))
        const empieza = sumarMin(creado, entre(1, 4) * perfil.lentitud)
        const listo = sumarMin(empieza, entre(7, 16) * perfil.lentitud)
        const entregado = sumarMin(listo, entre(1, 4) * perfil.lentitud)
        const lineas = []
        for (let l = 0; l < Math.ceil(entre(0.01, 4)); l++) {
          const plato = elegir(platos)
          if (lineas.some((x) => x.plato.id === plato.id)) continue
          const cantidad = Math.ceil(entre(0.01, 2.5))
          lineas.push({ plato, cantidad })
          consumido += cantidad * Number(plato.precio)
        }
        pedidos.push({ creado, empieza, listo, entregado, lineas })
        if (entregado > ultimaEntrega) ultimaEntrega = entregado
      }

      // ---- ¿Pagaron todo o se fueron sin pagar? ----
      const sePuso = azar() < perfil.fuga
      const pagaron = sePuso ? (azar() < 0.4 ? consumido * entre(0.2, 0.6) : 0) : consumido
      const cerradaEn = sumarMin(ultimaEntrega, sePuso ? entre(25, 40) : entre(8, 30) * perfil.lentitud)

      const cuenta = await Cuenta.create({
        mesaId: mesa.id,
        estado: sePuso ? 'fuga' : 'cerrada',
        verificada: true,
        cerradaEn,
        montoPerdido: sePuso ? Math.round((consumido - pagaron) * 100) / 100 : null,
        cerradaPorId: caja.id,
        createdAt: llegada,
      })

      for (const p of pedidos) {
        const pedido = await Pedido.create({
          cuentaId: cuenta.id,
          estado: 'entregado',
          preparandoEn: p.empieza,
          listoEn: p.listo,
          entregadoEn: p.entregado,
          createdAt: p.creado,
        })
        await DetallePedido.bulkCreate(
          p.lineas.map((l) => ({
            pedidoId: pedido.id,
            platoId: l.plato.id,
            cantidad: l.cantidad,
            precioUnitario: l.plato.precio,
          })),
        )
      }

      // ---- Pagos: 1 o 2 personas pagan, con medios distintos ----
      if (pagaron > 0) {
        const partes = azar() < 0.4 ? 2 : 1
        let restante = Math.round(pagaron * 100) / 100
        for (let k = 0; k < partes; k++) {
          const monto = k === partes - 1 ? restante : Math.round((restante / 2) * 100) / 100
          restante = Math.round((restante - monto) * 100) / 100
          const metodo = elegir(['yape', 'yape', 'yape', 'plin', 'efectivo', 'efectivo', 'tarjeta'])
          const hora = sumarMin(cerradaEn, -entre(0, 3))
          await Pago.create({
            cuentaId: cuenta.id,
            monto,
            metodo,
            estado: 'confirmado',
            origen: metodo === 'yape' || metodo === 'plin' ? 'cliente' : 'personal',
            confirmadoEn: hora,
            confirmadoPorId: caja.id,
            createdAt: hora,
          })
        }
      }

      // ---- Llamadas al mozo: de 0 a 2 por visita ----
      for (let c = 0; c < Math.floor(entre(0, 2.99)); c++) {
        const llamada = sumarMin(llegada, entre(10, 50))
        const enCamino = sumarMin(llamada, entre(0.5, 3) * perfil.lentitud)
        await Llamada.create({
          mesaId: mesa.id,
          motivo: elegir(['atencion', 'atencion', 'cuenta']),
          estado: 'atendida',
          enCaminoEn: enCamino,
          atendidaEn: sumarMin(enCamino, entre(1, 3)),
          atendidaPorId: mozosDelPiso.length ? elegir(mozosDelPiso).id : null,
          createdAt: llamada,
        })
      }

      totalCuentas++
      if (sePuso) totalFugas++
    }
  }

  console.log(`✔ Historial generado: ${totalCuentas} cuentas de los últimos ${dias} días (${totalFugas} clientes se fueron sin pagar)`)
}

const dias = Math.min(Math.max(Number(process.argv[2]) || 14, 1), 120)
generar(dias)
  .catch((error) => {
    console.error('✘ Error al generar el historial:', error.message)
    process.exitCode = 1
  })
  .finally(() => sequelize.close())
