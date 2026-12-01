/**
 * CONTROLADOR DE EMPLEADOS
 * Lo usa el administrador para registrar al personal y desactivar a quien
 * ya no trabaja. Desactivar es mejor que borrar: se conserva el historial
 * (quién atendió, quién cobró) y la persona pierde el acceso al instante.
 */
const bcrypt = require('bcryptjs')
const { Empleado, Piso } = require('../models')

// GET /api/empleados
async function listar(req, res) {
  const empleados = await Empleado.findAll({ include: Piso, order: [['nombre', 'ASC']] })
  res.json(empleados)
}

// POST /api/empleados  { nombre, email, password, rol, pisoId }
async function crear(req, res) {
  const { nombre, email, password, rol, pisoId } = req.body
  if (!password || password.length < 8) {
    return res.status(400).json({ mensaje: 'La contraseña debe tener al menos 8 caracteres' })
  }
  const empleado = await Empleado.create({
    nombre,
    email,
    rol,
    pisoId: rol === 'mozo' ? pisoId : null, // solo los mozos tienen piso
    password: await bcrypt.hash(password, 10), // 10 = rondas de cifrado (más rondas, más lento de romper)
  })
  res.status(201).json(empleado)
}

// PATCH /api/empleados/:id/activo  { activo }  → desactivar a quien ya no trabaja
async function cambiarActivo(req, res) {
  const empleado = await Empleado.findByPk(req.params.id)
  if (!empleado) return res.status(404).json({ mensaje: 'Empleado no encontrado' })

  await empleado.update({ activo: Boolean(req.body.activo) })
  res.json(empleado)
}

module.exports = { listar, crear, cambiarActivo }
