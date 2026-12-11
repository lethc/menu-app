/**
 * MANEJO CENTRAL DE ERRORES
 * En lugar de poner try/catch en cada controlador, los errores llegan aquí
 * y se convierten en una respuesta JSON con el código HTTP adecuado:
 *   400 → datos inválidos, 404 → no existe, 409 → duplicado, 500 → error inesperado
 */
const { ValidationError, UniqueConstraintError } = require('sequelize')

// Ruta que no existe.
function noEncontrado(req, res) {
  res.status(404).json({ mensaje: 'Ruta no encontrada' })
}

// Manejador central de errores. Express 5 envía aquí los errores de las funciones async.
function manejarErrores(err, req, res, next) {
  // El cuerpo de la petición supera el límite (por ejemplo, una foto demasiado grande).
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ mensaje: 'El archivo es demasiado grande' })
  }
  if (err instanceof UniqueConstraintError) {
    return res.status(409).json({ mensaje: 'Ya existe un registro con ese valor' })
  }
  if (err instanceof ValidationError) {
    return res.status(400).json({ mensaje: err.errors.map((e) => e.message).join(', ') })
  }
  console.error(err)
  res.status(500).json({ mensaje: 'Error interno del servidor' })
}

module.exports = { noEncontrado, manejarErrores }
