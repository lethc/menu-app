/**
 * INVENTARIO: STOCK DE INSUMOS Y RECETAS
 * Reglas que usan la carta del cliente, los pedidos y la pantalla de inventario:
 *
 *   1. Un pedido ACEPTADO que la cocina aún no empieza ("pendiente") RESERVA sus insumos.
 *      Lo libre = stock − reservado.
 *   2. Cuando la cocina toca "Empezar", los insumos se DESCUENTAN del stock.
 *      Como un pedido empezado ya no se puede cancelar, nunca hay que devolver stock.
 *   3. Un pedido "por confirmar" no reserva nada: así un pedido falso (alguien con la foto
 *      del QR) no puede agotar la carta. Se vuelve a comprobar cuando el mozo lo acepta.
 *   4. Un plato sin insumos suficientes desaparece de la carta y vuelve solo al reponerlos.
 *      Un plato sin receta no se controla (solo con el botón Disponible / Agotado).
 */
const { Transaction } = require('sequelize')
const { sequelize, Insumo, Ingrediente, Pedido, DetallePedido } = require('../models')

// Redondea a 3 decimales (evita cosas como 0.1 + 0.2 = 0.30000000000000004).
const redondear3 = (numero) => Math.round(numero * 1000) / 1000

// Abre una transacción para las operaciones que tocan el stock.
// READ COMMITTED: después de esperar el bloqueo de un insumo, las consultas ven lo que
// la otra transacción acaba de guardar (con el nivel por defecto verían datos antiguos).
function transaccionStock(trabajo) {
  return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, trabajo)
}

// Cuánto de cada insumo gastan unos platos. lineas = [{ platoId, cantidad }]
// Devuelve un Map: insumoId → cantidad total.
function sumarConsumo(lineas, recetas) {
  const consumo = new Map()
  for (const linea of lineas) {
    for (const ingrediente of recetas.filter((r) => r.platoId === linea.platoId)) {
      const anterior = consumo.get(ingrediente.insumoId) || 0
      consumo.set(ingrediente.insumoId, redondear3(anterior + ingrediente.cantidad * linea.cantidad))
    }
  }
  return consumo
}

// Lo reservado por los pedidos aceptados que la cocina todavía no empieza.
async function consumoReservado(t) {
  const detalles = await DetallePedido.findAll({
    attributes: ['platoId', 'cantidad'],
    include: { model: Pedido, attributes: [], where: { estado: 'pendiente' } },
    transaction: t,
  })
  const recetas = await Ingrediente.findAll({ transaction: t })
  return sumarConsumo(detalles, recetas)
}

// Cuántas porciones de cada plato alcanzan: Map platoId → número.
// Los platos sin receta no aparecen en el Map (no tienen límite).
async function porcionesPorPlato(t) {
  const insumos = await Insumo.findAll({ transaction: t })
  const reservado = await consumoReservado(t)
  const recetas = await Ingrediente.findAll({ transaction: t })
  const libre = new Map(insumos.map((i) => [i.id, redondear3(i.stock - (reservado.get(i.id) || 0))]))

  const porciones = new Map()
  for (const { platoId, insumoId, cantidad } of recetas) {
    // El insumo que menos alcanza es el que limita el plato. 1e-9 corrige decimales como 2.9999999.
    const alcanza = Math.max(0, Math.floor(libre.get(insumoId) / cantidad + 1e-9))
    porciones.set(platoId, Math.min(porciones.get(platoId) ?? Infinity, alcanza))
  }
  return porciones
}

// Bloquea (FOR UPDATE) los insumos que usan estos platos hasta que termine la transacción.
// Siempre en orden de id, para que dos transacciones no se queden esperando una a la otra.
async function bloquearInsumos(lineas, t) {
  const recetas = await Ingrediente.findAll({ where: { platoId: lineas.map((l) => l.platoId) }, transaction: t })
  const ids = [...new Set(recetas.map((r) => r.insumoId))]
  const insumos = await Insumo.findAll({
    where: { id: ids },
    order: [['id', 'ASC']],
    lock: t.LOCK.UPDATE,
    transaction: t,
  })
  return { recetas, insumos }
}

// ¿Alcanza lo libre para estos platos? Devuelve los insumos que faltan (lista vacía = alcanza).
async function buscarFaltantes(lineas, t) {
  const { recetas, insumos } = await bloquearInsumos(lineas, t)
  const reservado = await consumoReservado(t)
  const necesario = sumarConsumo(lineas, recetas)

  return insumos
    .filter((i) => redondear3(i.stock - (reservado.get(i.id) || 0)) < necesario.get(i.id))
    .map((i) => ({ nombre: i.nombre, platoIds: recetas.filter((r) => r.insumoId === i.id).map((r) => r.platoId) }))
}

// Descuenta del stock lo que usa un pedido. Devuelve los nombres de los insumos que, según el
// sistema, no alcanzaban: no se detiene la cocina (quien cocina ve lo que de verdad hay),
// pero se avisa para que se corrija el inventario.
async function descontarStock(pedidoId, t) {
  const lineas = await DetallePedido.findAll({ where: { pedidoId }, attributes: ['platoId', 'cantidad'], transaction: t })
  const { recetas, insumos } = await bloquearInsumos(lineas, t)
  const consumo = sumarConsumo(lineas, recetas)

  const descuadres = []
  for (const insumo of insumos) {
    const queda = redondear3(insumo.stock - consumo.get(insumo.id))
    if (queda < 0) descuadres.push(insumo.nombre)
    await insumo.update({ stock: Math.max(0, queda) }, { transaction: t })
  }
  return descuadres
}

module.exports = {
  redondear3,
  transaccionStock,
  consumoReservado,
  porcionesPorPlato,
  buscarFaltantes,
  descontarStock,
}
