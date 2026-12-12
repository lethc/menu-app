/**
 * RESPUESTAS SOBRE LA CUENTA DE LA MESA (para el asistente del cliente)
 * El modelo de IA solo interpreta qué pregunta el cliente ("¿cuánto llevo?", "¿ya viene mi pedido?",
 * "somos 4, ¿cuánto pagamos cada uno?"). Los montos, los estados y las divisiones los calcula y redacta
 * este módulo con los datos de la base: la IA no los ve ni los inventa, y la cuenta no sale a OpenRouter.
 *
 * Todas las funciones reciben el id de la mesa y devuelven el texto de la respuesta.
 * "t" es una transacción opcional (las pruebas la usan para no guardar nada).
 */
const { Cuenta, Plato } = require('../models')
const { calcularCuenta, redondear } = require('./cuentas')

const MAX_PERSONAS = 30
const MAX_LINEAS = 12
const PREGUNTA_PERSONAS = '¿Entre cuántas personas dividimos la cuenta?'

const soles = (monto) => `S/ ${monto.toFixed(2)}`

// Cómo se le explica al cliente cada estado de un pedido (sin prometer tiempos que no se conocen).
const ESTADOS = {
  por_confirmar: 'esperando que un mozo confirme tu mesa (todavía no llega a la cocina)',
  pendiente: 'recibido, esperando su turno en la cocina',
  en_preparacion: 'se está preparando',
  listo: 'listo, el mozo lo llevará a tu mesa',
}

async function cuentaAbierta(mesaId, t) {
  return Cuenta.findOne({ where: { mesaId, estado: 'abierta' }, transaction: t })
}

async function nombresDePlatos(t) {
  const platos = await Plato.findAll({ attributes: ['id', 'nombre'], transaction: t })
  return new Map(platos.map((p) => [p.id, p.nombre]))
}

// "¿Cuánto llevo?"
async function responderCuenta(mesaId, t) {
  const cuenta = await cuentaAbierta(mesaId, t)
  if (!cuenta) return 'Tu mesa todavía no tiene pedidos, así que no llevas nada consumido.'

  const totales = await calcularCuenta(cuenta.id, t)
  if (totales.consumido === 0) return 'Tu mesa todavía no tiene platos en la cuenta.'

  const nombres = await nombresDePlatos(t)
  // Agrupa por plato y precio: dos pedidos de "1 ceviche" se muestran como "2 × Ceviche clásico".
  const lineas = new Map()
  for (const pedido of totales.pedidos.filter((p) => p.estado !== 'cancelado')) {
    for (const d of pedido.detalles) {
      const clave = `${d.platoId}-${d.precioUnitario}`
      const linea = lineas.get(clave) ?? { nombre: nombres.get(d.platoId) ?? 'Plato', cantidad: 0, precio: d.precioUnitario }
      linea.cantidad += d.cantidad
      lineas.set(clave, linea)
    }
  }
  const detalle = [...lineas.values()].slice(0, MAX_LINEAS).map((l) => `• ${l.cantidad} × ${l.nombre}: ${soles(redondear(l.cantidad * l.precio))}`)
  if (lineas.size > MAX_LINEAS) detalle.push(`• …y ${lineas.size - MAX_LINEAS} platos más`)

  const partes = [`Tu mesa lleva ${soles(totales.consumido)} en total:`, ...detalle]
  if (totales.pagado > 0) partes.push(`Ya se pagó ${soles(totales.pagado)}.`)
  if (totales.porConfirmar > 0) partes.push(`Hay ${soles(totales.porConfirmar)} en pagos que el personal aún debe confirmar.`)
  partes.push(totales.saldo > 0 ? `Falta pagar ${soles(totales.saldo)}.` : 'No queda nada por pagar.')
  if (totales.pedidosEnCurso > 0) partes.push('Incluye pedidos que todavía no te entregan.')
  return partes.join('\n')
}

// "¿Ya viene mi pedido?"
async function responderPedidos(mesaId, t) {
  const cuenta = await cuentaAbierta(mesaId, t)
  if (!cuenta) return 'Todavía no has hecho ningún pedido en esta mesa.'

  const { pedidos } = await calcularCuenta(cuenta.id, t)
  if (pedidos.length === 0) return 'Todavía no has hecho ningún pedido en esta mesa.'

  const nombres = await nombresDePlatos(t)
  const enCurso = pedidos
    .filter((p) => ESTADOS[p.estado])
    .sort((a, b) => a.createdAt - b.createdAt)
  const entregados = pedidos.filter((p) => p.estado === 'entregado').length
  const cancelados = pedidos.filter((p) => p.estado === 'cancelado').length

  const partes = []
  if (enCurso.length === 0) {
    partes.push(entregados > 0 ? 'Todo lo que pediste ya te lo entregaron.' : 'No tienes pedidos en curso.')
  } else {
    partes.push(enCurso.length === 1 ? 'Tienes 1 pedido en curso:' : `Tienes ${enCurso.length} pedidos en curso:`)
    for (const pedido of enCurso) {
      const platos = pedido.detalles.map((d) => `${d.cantidad} × ${nombres.get(d.platoId) ?? 'Plato'}`).join(', ')
      partes.push(`• ${platos}: ${ESTADOS[pedido.estado]}.`)
    }
    if (entregados > 0) partes.push(entregados === 1 ? 'Otro pedido ya te lo entregaron.' : `Otros ${entregados} pedidos ya te los entregaron.`)
  }
  if (cancelados > 0) partes.push(cancelados === 1 ? 'Hay 1 pedido cancelado.' : `Hay ${cancelados} pedidos cancelados.`)
  return partes.join('\n')
}

// "Somos 4, ¿cuánto pagamos cada uno?" Se divide lo que falta pagar, en partes iguales y en céntimos
// enteros: nunca sobra ni falta un céntimo.
async function dividirCuenta(mesaId, personas, t) {
  if (!Number.isInteger(personas)) return PREGUNTA_PERSONAS
  if (personas < 2) return 'Para dividir la cuenta necesito al menos 2 personas.'
  if (personas > MAX_PERSONAS) return `Puedo dividir la cuenta hasta entre ${MAX_PERSONAS} personas.`

  const cuenta = await cuentaAbierta(mesaId, t)
  if (!cuenta) return 'Tu mesa todavía no tiene pedidos, así que no hay nada que dividir.'
  const totales = await calcularCuenta(cuenta.id, t)
  if (totales.consumido === 0) return 'Tu mesa todavía no tiene platos en la cuenta, así que no hay nada que dividir.'
  if (totales.saldo <= 0) return 'No queda nada por pagar en tu mesa.'

  const centimos = Math.round(totales.saldo * 100)
  const base = Math.floor(centimos / personas)
  const sobran = centimos - base * personas // personas que pagan 1 céntimo más
  const partes = [`Falta pagar ${soles(totales.saldo)}. Entre ${personas} personas, en partes iguales:`]
  if (sobran === 0) {
    partes.push(`• Cada uno paga ${soles(base / 100)}.`)
  } else {
    partes.push(`• ${personas - sobran} ${personas - sobran === 1 ? 'persona paga' : 'personas pagan'} ${soles(base / 100)}.`)
    partes.push(`• ${sobran} ${sobran === 1 ? 'persona paga' : 'personas pagan'} ${soles((base + 1) / 100)} (por el céntimo que sobra).`)
  }
  if (totales.pedidosEnCurso > 0) partes.push('Ojo: todavía hay pedidos en curso; si piden algo más, el monto cambia.')
  partes.push('Cada quien puede pagar su parte desde la pestaña Cuenta.')
  return partes.join('\n')
}

module.exports = { responderCuenta, responderPedidos, dividirCuenta, PREGUNTA_PERSONAS }
