/**
 * CONTROLADOR DE AUTENTICACIÓN
 * Inicio de sesión del personal. Si el correo y la contraseña son correctos,
 * devuelve un JWT (JSON Web Token): una "credencial firmada" que el frontend
 * envía en cada petición para demostrar quién es, sin volver a mandar la contraseña.
 */
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { Empleado, Piso } = require('../models')

// POST /api/auth/login  { email, password }
async function login(req, res) {
  const { email, password } = req.body
  if (!email || !password) {
    return res.status(400).json({ mensaje: 'Ingresa tu correo y contraseña' })
  }

  const empleado = await Empleado.findOne({ where: { email, activo: true }, include: Piso })
  // bcrypt.compare compara la contraseña escrita con el hash guardado en la base.
  // Se responde el mismo mensaje si falla el correo o la contraseña, para no revelar qué correos existen.
  const passwordValida = empleado && (await bcrypt.compare(password, empleado.password))
  if (!passwordValida) {
    return res.status(401).json({ mensaje: 'Correo o contraseña incorrectos' })
  }

  // El token guarda el id y el rol del empleado, firmados con JWT_SECRET para que no se puedan falsificar.
  const token = jwt.sign({ id: empleado.id, rol: empleado.rol }, process.env.JWT_SECRET, {
    expiresIn: '12h', // dura un turno
  })
  res.json({ token, empleado })
}

// GET /api/auth/yo  → datos del empleado que inició sesión
async function yo(req, res) {
  const empleado = await Empleado.findByPk(req.empleado.id, { include: Piso })
  res.json(empleado)
}

module.exports = { login, yo }
