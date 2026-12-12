/**
 * CÁLCULOS DE UNA CUENTA
 * Funciones que usan varios controladores (cliente, caja, mozo) para saber
 * cuánto consumió una mesa, cuánto pagó y cuánto le falta pagar.
 *
 *   consumido    = suma de cantidad × precio de los pedidos que no se cancelaron
 *   pagado       = suma de los pagos confirmados
 *   porConfirmar = suma de los pagos que el cliente avisó pero el personal aún no confirmó
 *   saldo        = consumido − pagado   (lo que falta pagar)
 */
const { Cuenta, Pedido, DetallePedido, Pago } = require('../models')

// Redondea a 2 decimales: evita resultados como 84.99999999 al sumar precios.
const redondear = (n) => Math.round(n * 100) / 100

// Pedidos que todavía no terminan su recorrido (no se puede cerrar la mesa con estos).
const EN_CURSO = ['por_confirmar', 'pendiente', 'en_preparacion', 'listo']

// Calcula los totales de una cuenta. "t" es una transacción opcional.
async function calcularCuenta(cuentaId, t) {
  const pedidos = await Pedido.findAll({
    where: { cuentaId },
    include: { model: DetallePedido, as: 'detalles' },
    transaction: t,
  })
  const pagos = await Pago.findAll({ where: { cuentaId }, transaction: t })

  const consumido = pedidos
    .filter((p) => p.estado !== 'cancelado')
    .flatMap((p) => p.detalles)
    .reduce((suma, d) => suma + d.cantidad * d.precioUnitario, 0)
  const sumar = (estado) => pagos.filter((p) => p.estado === estado).reduce((suma, p) => suma + p.monto, 0)
  const pagado = sumar('confirmado')
  const porConfirmar = sumar('pendiente')

  // Última vez que se entregó un plato: sirve para detectar mesas que ya comieron y no pagan.
  const entregas = pedidos.filter((p) => p.entregadoEn).map((p) => p.entregadoEn.getTime())

  return {
    consumido: redondear(consumido),
    pagado: redondear(pagado),
    porConfirmar: redondear(porConfirmar),
    saldo: redondear(consumido - pagado),
    pedidosEnCurso: pedidos.filter((p) => EN_CURSO.includes(p.estado)).length,
    ultimaEntrega: entregas.length ? new Date(Math.max(...entregas)) : null,
    pedidos,
    pagos,
  }
}

// ¿Puede el cliente pedir la cuenta? Solo cuando ya le entregaron algo: pedirla antes obliga al mozo
// a ir a la mesa sin que haya nada que cobrar. Devuelve null si puede, o el motivo (texto para el cliente).
async function motivoParaNoPedirCuenta(mesaId, t) {
  const cuenta = await Cuenta.findOne({ where: { mesaId, estado: 'abierta' }, transaction: t })
  if (!cuenta) return 'Todavía no has pedido nada.'
  if ((await Pedido.count({ where: { cuentaId: cuenta.id, estado: 'entregado' }, transaction: t })) > 0) return null
  const enCurso = await Pedido.count({ where: { cuentaId: cuenta.id, estado: EN_CURSO }, transaction: t })
  return enCurso > 0 ? 'Podrás pedir la cuenta cuando te entreguen tu primer pedido.' : 'Todavía no has pedido nada.'
}

// ¿Se puede cerrar la cuenta? Devuelve null si sí, o el motivo por el que no.
function motivoParaNoCerrar(totales) {
  if (totales.pedidosEnCurso > 0) return 'Hay pedidos que todavía no se entregan'
  if (totales.porConfirmar > 0) return 'Hay pagos por confirmar'
  if (totales.saldo > 0) return 'La mesa todavía debe dinero'
  return null
}

// Cierra la cuenta sola si ya está todo pagado y entregado (y tuvo consumo).
// Se llama después de confirmar un pago o de entregar un pedido, para ahorrarle un paso al personal.
async function cerrarSiCorresponde(cuenta, empleadoId, t) {
  const totales = await calcularCuenta(cuenta.id, t)
  if (totales.consumido > 0 && !motivoParaNoCerrar(totales)) {
    await cuenta.update(
      { estado: 'cerrada', cerradaEn: new Date(), cerradaPorId: empleadoId },
      { transaction: t },
    )
    avisarCierre(cuenta.id, t)
    return true
  }
  return false
}

// Avisa a facturación que la cuenta se cerró (el comprobante se emite después, sin frenar el cierre).
// Se pide el servicio aquí dentro, y no arriba, porque facturación también usa este archivo.
function avisarCierre(cuentaId, t) {
  require('../facturacion/servicio').avisarCierre(cuentaId, t)
}

module.exports = { avisarCierre, redondear, calcularCuenta, motivoParaNoCerrar, motivoParaNoPedirCuenta, cerrarSiCorresponde }
