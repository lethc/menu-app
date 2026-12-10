/**
 * CONTROLADOR DE PLATOS (CRUD DE LA CARTA)
 * CRUD = Create, Read, Update, Delete (crear, leer, actualizar y eliminar).
 * Cada función recibe la petición (req) y envía la respuesta (res).
 * Las validaciones (precio > 0, nombre obligatorio) están definidas en el modelo Plato.
 */
const { Plato } = require('../models')
const { porcionesPorPlato } = require('../utils/inventario')

// GET /api/platos  → toda la carta, incluidos los agotados
async function listar(req, res) {
  const platos = await Plato.findAll({
    order: [
      ['categoria', 'ASC'],
      ['nombre', 'ASC'],
    ],
  })
  // "porciones" = para cuántas porciones alcanzan los insumos (null si el plato no tiene receta).
  const porciones = await porcionesPorPlato()
  res.json(platos.map((plato) => ({ ...plato.toJSON(), porciones: porciones.get(plato.id) ?? null })))
}

// POST /api/platos
async function crear(req, res) {
  const { nombre, descripcion, categoria, precio, disponible } = req.body
  const plato = await Plato.create({ nombre, descripcion, categoria, precio, disponible })
  res.status(201).json(plato)
}

// PUT /api/platos/:id
async function actualizar(req, res) {
  const plato = await Plato.findByPk(req.params.id)
  if (!plato) return res.status(404).json({ mensaje: 'Plato no encontrado' })

  const { nombre, descripcion, categoria, precio, disponible } = req.body
  await plato.update({ nombre, descripcion, categoria, precio, disponible })
  res.json(plato)
}

// DELETE /api/platos/:id
async function eliminar(req, res) {
  const plato = await Plato.findByPk(req.params.id)
  if (!plato) return res.status(404).json({ mensaje: 'Plato no encontrado' })

  await plato.destroy()
  res.status(204).end()
}

module.exports = { listar, crear, actualizar, eliminar }
