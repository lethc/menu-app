/**
 * CONTROLADOR DE LO QUE PIDEN Y NO ESTÁ EN LA CARTA (solo administración)
 *   GET    /api/faltantes            → lista agrupada, la más pedida primero
 *   DELETE /api/faltantes/:termino   → la descarta (ya no se muestra ni se vuelve a guardar)
 */
const { listarFaltantes, descartarFaltante } = require('../utils/faltantes')

async function listar(req, res) {
  res.json(await listarFaltantes())
}

async function descartar(req, res) {
  const cantidad = await descartarFaltante(req.params.termino)
  if (!cantidad) return res.status(404).json({ mensaje: 'Ese plato ya no está en la lista' })
  res.status(204).end()
}

module.exports = { listar, descartar }
