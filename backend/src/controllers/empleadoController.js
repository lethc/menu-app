/**
 * CONTROLADOR DE EMPLEADOS
 * Lo usa el administrador para registrar al personal, desactivar a quien
 * ya no trabaja y decidir cómo se llama cada cocina.
 * Desactivar es mejor que borrar: se conserva el historial
 * (quién atendió, quién cobró, quién cocinó) y la persona pierde el acceso al instante.
 */
const bcrypt = require('bcryptjs')
const { sequelize, Empleado, Piso } = require('../models')
const { conflictoDeEtiqueta } = require('../utils/cocinas')

// Siguiente número libre para una cocina nueva.
async function siguienteNumeroDeCocina() {
  const mayor = await Empleado.max('cocinaNumero', { where: { rol: 'cocina' } })
  return (mayor || 0) + 1
}

// GET /api/empleados
async function listar(req, res) {
  const empleados = await Empleado.findAll({ include: Piso, order: [['nombre', 'ASC']] })
  res.json(empleados)
}

// POST /api/empleados  { nombre, email, password, rol, pisoId }
// Una cocina nueva se llama "Cocina N" (el siguiente número); el administrador puede cambiarlo después.
async function crear(req, res) {
  const { nombre, email, password, rol, pisoId } = req.body
  if (!password || password.length < 8) {
    return res.status(400).json({ mensaje: 'La contraseña debe tener al menos 8 caracteres' })
  }
  const empleado = await Empleado.create({
    nombre,
    email,
    rol,
    pisoId: rol === 'mozo' ? pisoId : null, // solo los mozos tienen piso al registrarse
    cocinaNumero: rol === 'cocina' ? await siguienteNumeroDeCocina() : null,
    password: await bcrypt.hash(password, 10), // 10 = rondas de cifrado (más rondas, más lento de romper)
  })
  res.status(201).json(empleado)
}

// PATCH /api/empleados/:id/activo  { activo }  → desactivar a quien ya no trabaja
async function cambiarActivo(req, res) {
  const empleado = await Empleado.findByPk(req.params.id, { include: Piso })
  if (!empleado) return res.status(404).json({ mensaje: 'Empleado no encontrado' })

  const activo = Boolean(req.body.activo)
  // Al reactivar una cocina, su nombre no puede coincidir con el de otra que ya trabaja.
  if (activo && empleado.rol === 'cocina') {
    const conflicto = await conflictoDeEtiqueta(empleado)
    if (conflicto) return res.status(409).json({ mensaje: conflicto })
  }
  await empleado.update({ activo })
  res.json(empleado)
}

// PATCH /api/empleados/:id/cocina  { etiqueta: 'numero' | 'piso', numero, pisoId }
// Decide cómo se ve esa cocina: "Cocina 2" (por número, lo predeterminado) o "Cocina · Segundo piso".
// Una cocina por piso solo recibe los pedidos de ese piso; los pisos sin cocina propia los ven todas.
async function configurarCocina(req, res) {
  const { etiqueta, numero, pisoId } = req.body
  if (!['numero', 'piso'].includes(etiqueta)) {
    return res.status(400).json({ mensaje: 'Elige cómo se llama la cocina: por número o por piso' })
  }

  const t = await sequelize.transaction()
  try {
    const empleado = await Empleado.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE })
    if (!empleado) {
      await t.rollback()
      return res.status(404).json({ mensaje: 'Empleado no encontrado' })
    }
    if (empleado.rol !== 'cocina') {
      await t.rollback()
      return res.status(400).json({ mensaje: 'Solo las cuentas de cocina tienen nombre de cocina' })
    }

    const cambios = { cocinaEtiqueta: etiqueta }
    if (etiqueta === 'numero') {
      const n = numero === undefined || numero === '' ? empleado.cocinaNumero || (await siguienteNumeroDeCocina()) : Number(numero)
      if (!Number.isInteger(n) || n < 1 || n > 99) {
        await t.rollback()
        return res.status(400).json({ mensaje: 'El número de la cocina debe ser un entero entre 1 y 99' })
      }
      cambios.cocinaNumero = n
      cambios.pisoId = null
    } else {
      const piso = await Piso.findByPk(pisoId, { transaction: t })
      if (!piso) {
        await t.rollback()
        return res.status(400).json({ mensaje: 'Elige un piso válido' })
      }
      cambios.pisoId = piso.id
      cambios.cocinaNumero = empleado.cocinaNumero || (await siguienteNumeroDeCocina()) // se recuerda por si vuelve a números
    }
    await empleado.update(cambios, { transaction: t })

    const actualizado = await Empleado.findByPk(empleado.id, { include: Piso, transaction: t })
    const conflicto = await conflictoDeEtiqueta(actualizado, t)
    if (conflicto) {
      await t.rollback()
      return res.status(409).json({ mensaje: conflicto })
    }
    await t.commit()
    res.json(actualizado)
  } catch (error) {
    await t.rollback()
    throw error
  }
}

module.exports = { listar, crear, cambiarActivo, configurarCocina }
