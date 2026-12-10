/**
 * CONTROLADOR DE INVENTARIO → /api/inventario
 * - Insumos: crear, editar, eliminar y actualizar su stock (llegó mercadería o se contó el almacén).
 * - Recetas: qué insumos usa cada plato y en qué cantidad.
 * Las reglas de reserva y descuento están en utils/inventario.js.
 */
const { Insumo, Ingrediente, Plato } = require('../models')
const { redondear3, transaccionStock, consumoReservado } = require('../utils/inventario')

const MAX_INGREDIENTES = 30

// GET /api/inventario → todos los insumos con lo reservado, lo libre y si hay que comprar
async function listar(req, res) {
  const insumos = await Insumo.findAll({
    // Para saber en cuántos platos de la carta se usa (los retirados no cuentan).
    include: { model: Ingrediente, attributes: ['id'], include: { model: Plato, attributes: ['retirado'] } },
    order: [['nombre', 'ASC']],
  })
  const reservado = await consumoReservado()

  res.json(
    insumos.map((i) => {
      const apartado = reservado.get(i.id) || 0
      const libre = redondear3(i.stock - apartado)
      return {
        id: i.id,
        nombre: i.nombre,
        unidad: i.unidad,
        stock: i.stock,
        stockMinimo: i.stockMinimo,
        reservado: apartado,
        libre,
        bajo: libre <= i.stockMinimo,
        platos: i.Ingredientes.filter((ingrediente) => !ingrediente.Plato.retirado).length,
      }
    }),
  )
}

// POST /api/inventario   Body: { nombre, unidad, stock, stockMinimo }
async function crear(req, res) {
  const { nombre, unidad, stock, stockMinimo } = req.body
  const insumo = await Insumo.create({ nombre, unidad, stock, stockMinimo })
  res.status(201).json(insumo)
}

// PUT /api/inventario/:id   Body: { nombre, unidad, stockMinimo }
// El stock no se cambia aquí, sino con /stock, que dice si fue un ingreso o un conteo.
async function actualizar(req, res) {
  const insumo = await Insumo.findByPk(req.params.id)
  if (!insumo) return res.status(404).json({ mensaje: 'Insumo no encontrado' })

  const { nombre, unidad, stockMinimo } = req.body
  await insumo.update({ nombre, unidad, stockMinimo })
  res.json(insumo)
}

// POST /api/inventario/:id/stock   Body: { accion: 'ingreso' | 'conteo', cantidad }
//   ingreso → llegó mercadería: se SUMA al stock
//   conteo  → se contó el almacén: el stock pasa a ser ESA cantidad (mermas, errores)
async function moverStock(req, res) {
  const { accion } = req.body
  const cantidad = Number(req.body.cantidad)
  if (!['ingreso', 'conteo'].includes(accion)) return res.status(400).json({ mensaje: 'Acción no válida' })
  const valida = accion === 'ingreso' ? cantidad > 0 : cantidad >= 0 && String(req.body.cantidad ?? '') !== ''
  if (!valida) return res.status(400).json({ mensaje: 'Escribe una cantidad válida' })

  const insumo = await transaccionStock(async (t) => {
    // Se bloquea la fila: si la cocina descuenta al mismo tiempo, no se pisa el cambio.
    const fila = await Insumo.findByPk(req.params.id, { lock: t.LOCK.UPDATE, transaction: t })
    if (!fila) return null
    const stock = accion === 'ingreso' ? redondear3(fila.stock + cantidad) : redondear3(cantidad)
    return fila.update({ stock }, { transaction: t })
  })
  if (!insumo) return res.status(404).json({ mensaje: 'Insumo no encontrado' })
  res.json(insumo)
}

// DELETE /api/inventario/:id
async function eliminar(req, res) {
  const insumo = await Insumo.findByPk(req.params.id)
  if (!insumo) return res.status(404).json({ mensaje: 'Insumo no encontrado' })

  const usos = await Ingrediente.count({
    where: { insumoId: insumo.id },
    include: { model: Plato, where: { retirado: false } },
  })
  if (usos > 0) {
    return res.status(409).json({ mensaje: `${insumo.nombre} está en ${usos} receta(s). Quítalo de ellas primero.` })
  }
  if ((await consumoReservado()).get(insumo.id)) {
    return res.status(409).json({ mensaje: `Hay pedidos por cocinar que usan ${insumo.nombre}.` })
  }
  // Si solo quedaba en recetas de platos retirados, esas líneas se borran junto con él.
  await transaccionStock(async (t) => {
    await Ingrediente.destroy({ where: { insumoId: insumo.id }, transaction: t })
    await insumo.destroy({ transaction: t })
  })
  res.status(204).end()
}

// GET /api/inventario/recetas/:platoId → [{ insumoId, cantidad }]
async function verReceta(req, res) {
  const ingredientes = await Ingrediente.findAll({
    where: { platoId: req.params.platoId },
    attributes: ['insumoId', 'cantidad'],
    order: [['id', 'ASC']],
  })
  res.json(ingredientes)
}

// PUT /api/inventario/recetas/:platoId   Body: { ingredientes: [{ insumoId, cantidad }] }
// Reemplaza la receta completa (una lista vacía deja el plato sin control de stock).
async function guardarReceta(req, res) {
  const { ingredientes } = req.body
  if (!Array.isArray(ingredientes) || ingredientes.length > MAX_INGREDIENTES) {
    return res.status(400).json({ mensaje: 'La receta no es válida' })
  }
  const ids = ingredientes.map((i) => i?.insumoId)
  if (new Set(ids).size !== ids.length) {
    return res.status(400).json({ mensaje: 'Hay un insumo repetido en la receta' })
  }
  if (!ingredientes.every((i) => Number(i?.cantidad) > 0)) {
    return res.status(400).json({ mensaje: 'Cada ingrediente necesita una cantidad mayor que 0' })
  }

  const plato = await Plato.findOne({ where: { id: req.params.platoId, retirado: false } })
  if (!plato) return res.status(404).json({ mensaje: 'Plato no encontrado' })
  if ((await Insumo.count({ where: { id: ids } })) !== ids.length) {
    return res.status(400).json({ mensaje: 'Algún insumo no existe' })
  }

  // Borrar la receta anterior y crear la nueva debe ocurrir junto, o nada.
  await transaccionStock(async (t) => {
    await Ingrediente.destroy({ where: { platoId: plato.id }, transaction: t })
    await Ingrediente.bulkCreate(
      ingredientes.map((i) => ({ platoId: plato.id, insumoId: i.insumoId, cantidad: Number(i.cantidad) })),
      { transaction: t, validate: true },
    )
  })
  res.json({ ok: true })
}

module.exports = { listar, crear, actualizar, moverStock, eliminar, verReceta, guardarReceta }
