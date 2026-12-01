/**
 * MIDDLEWARES DE AUTENTICACIÓN
 * Un middleware es una función que se ejecuta ANTES del controlador.
 * Si todo está bien llama a next() para continuar; si no, responde con un error.
 *   verificarToken → ¿la petición trae un JWT válido? (¿quién es?)
 *   permitirRoles  → ¿su rol puede hacer esto?       (¿qué puede hacer?)
 */
const jwt = require('jsonwebtoken')
const { Empleado } = require('../models')

// Verifica el token JWT que el frontend envía en la cabecera:
//   Authorization: Bearer <token>
async function verificarToken(req, res, next) {
  const cabecera = req.headers.authorization || ''
  const token = cabecera.startsWith('Bearer ') ? cabecera.slice(7) : null
  if (!token) return res.status(401).json({ mensaje: 'Debes iniciar sesión' })

  let datos
  try {
    datos = jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return res.status(401).json({ mensaje: 'Sesión vencida, vuelve a ingresar' })
  }

  // Se vuelve a leer el empleado para que uno desactivado pierda el acceso al instante.
  const empleado = await Empleado.findByPk(datos.id)
  if (!empleado || !empleado.activo) {
    return res.status(401).json({ mensaje: 'Usuario sin acceso' })
  }

  req.empleado = empleado
  next()
}

// Deja pasar solo a los roles indicados. Uso: permitirRoles('admin', 'caja')
function permitirRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.empleado.rol)) {
      return res.status(403).json({ mensaje: 'No tienes permiso para esta acción' })
    }
    next()
  }
}

module.exports = { verificarToken, permitirRoles }
