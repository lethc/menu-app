/**
 * CONTROLADOR DE PLATOS (CRUD DE LA CARTA)
 * CRUD = Create, Read, Update, Delete (crear, leer, actualizar y eliminar).
 * Cada función recibe la petición (req) y envía la respuesta (res).
 * Las validaciones (precio > 0, nombre obligatorio) están definidas en el modelo Plato.
 * Eliminar no borra la fila: la marca como "retirado" para conservar el historial.
 */
const { Plato } = require('../models')
const { porcionesPorPlato } = require('../utils/inventario')
const { guardarImagen, borrarImagen, conImagen } = require('../utils/imagenes')

// Busca un plato que siga en la carta (uno retirado cuenta como inexistente).
const buscarVigente = (id) => Plato.findOne({ where: { id, retirado: false } })

// GET /api/platos  → toda la carta, incluidos los agotados
async function listar(req, res) {
  const platos = await Plato.findAll({
    where: { retirado: false },
    order: [
      ['categoria', 'ASC'],
      ['nombre', 'ASC'],
    ],
  })
  // "porciones" = para cuántas porciones alcanzan los insumos (null si el plato no tiene receta).
  const porciones = await porcionesPorPlato()
  res.json(platos.map((plato) => ({ ...conImagen(plato), porciones: porciones.get(plato.id) ?? null })))
}

// POST /api/platos
async function crear(req, res) {
  const { nombre, descripcion, categoria, precio, disponible } = req.body
  const plato = await Plato.create({ nombre, descripcion, categoria, precio, disponible })
  res.status(201).json(conImagen(plato))
}

// PUT /api/platos/:id
async function actualizar(req, res) {
  const plato = await buscarVigente(req.params.id)
  if (!plato) return res.status(404).json({ mensaje: 'Plato no encontrado' })

  const { nombre, descripcion, categoria, precio, disponible } = req.body
  await plato.update({ nombre, descripcion, categoria, precio, disponible })
  res.json(conImagen(plato))
}

// DELETE /api/platos/:id → lo retira de la carta; los pedidos y reportes anteriores no cambian.
// La receta se conserva por si aún hay un pedido suyo por cocinar (hay que descontar sus insumos).
async function eliminar(req, res) {
  const plato = await buscarVigente(req.params.id)
  if (!plato) return res.status(404).json({ mensaje: 'Plato no encontrado' })

  await plato.update({ retirado: true })
  res.status(204).end()
}

// PUT /api/platos/:id/imagen → el cuerpo de la petición es el archivo de la foto (JPG, PNG o WebP).
async function subirImagen(req, res) {
  const plato = await buscarVigente(req.params.id)
  if (!plato) return res.status(404).json({ mensaje: 'Plato no encontrado' })

  const nombre = await guardarImagen(req.body)
  if (!nombre) return res.status(400).json({ mensaje: 'Sube una foto en formato JPG, PNG o WebP' })

  const anterior = plato.imagen
  await plato.update({ imagen: nombre })
  await borrarImagen(anterior)
  res.json(conImagen(plato))
}

// DELETE /api/platos/:id/imagen → deja el plato sin foto.
async function quitarImagen(req, res) {
  const plato = await buscarVigente(req.params.id)
  if (!plato) return res.status(404).json({ mensaje: 'Plato no encontrado' })

  const anterior = plato.imagen
  await plato.update({ imagen: null })
  await borrarImagen(anterior)
  res.status(204).end()
}

module.exports = { listar, crear, actualizar, eliminar, subirImagen, quitarImagen }
