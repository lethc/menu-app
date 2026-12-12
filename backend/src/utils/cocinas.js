/**
 * COCINAS
 * Cada cuenta de cocina es una cocina con nombre propio. El administrador decide cómo se ve:
 *   - por número (por defecto):  "Cocina 1", "Cocina 2"…  Atiende los pedidos de todos los pisos.
 *   - por piso:                  "Cocina · Segundo piso".  Atiende solo los pedidos de ese piso.
 * Así, si dos cocinas comparten el piso, se distinguen por número.
 *
 * Reparto de pedidos:
 *   - Un piso con cocina propia manda sus pedidos solo a esa cocina.
 *   - Un piso sin cocina propia manda sus pedidos a todas las cocinas (nunca queda un pedido sin ver).
 *   - El administrador ve todo.
 */
const { Op } = require('sequelize')
const { Empleado, Piso } = require('../models')
const etiquetaCocina = require('./etiquetaCocina')

// Datos mínimos de quien prepara un pedido, listos para mandar al navegador.
function datosDeCocinero(emp) {
  return emp ? { id: emp.id, nombre: emp.nombre, etiqueta: etiquetaCocina(emp) } : null
}

// Pisos que tienen una cocina propia (cocinas activas configuradas "por piso").
async function pisosConCocinaPropia(t) {
  const cocinas = await Empleado.findAll({
    where: { rol: 'cocina', activo: true, cocinaEtiqueta: 'piso', pisoId: { [Op.ne]: null } },
    attributes: ['pisoId'],
    transaction: t,
  })
  return [...new Set(cocinas.map((c) => c.pisoId))]
}

// ¿Esta cocina debe ver los pedidos de ese piso? (el admin siempre)
function cocinaVePiso(empleado, pisoId, cubiertos) {
  if (empleado.rol === 'admin') return true
  if (!cubiertos.includes(pisoId)) return true // piso sin cocina propia: lo ven todas
  return empleado.cocinaEtiqueta === 'piso' && empleado.pisoId === pisoId
}

// Filtro de mesas para la consulta de pedidos de una cocina (undefined = sin filtro).
function filtroDeMesaParaCocina(empleado, cubiertos) {
  if (empleado.rol === 'admin' || cubiertos.length === 0) return undefined
  const sinCocinaPropia = { pisoId: { [Op.notIn]: cubiertos } }
  if (empleado.cocinaEtiqueta === 'piso' && empleado.pisoId) {
    return { [Op.or]: [{ pisoId: empleado.pisoId }, sinCocinaPropia] }
  }
  return sinCocinaPropia
}

// Etiquetas repetidas confunden ("Cocina 2" dos veces): el administrador debe elegir otra.
// "empleado" debe traer su Piso cargado. Devuelve el texto del problema o null si la etiqueta es válida.
async function conflictoDeEtiqueta(empleado, t) {
  const propia = etiquetaCocina(empleado)
  const otras = await Empleado.findAll({
    where: { rol: 'cocina', activo: true, id: { [Op.ne]: empleado.id } },
    include: Piso,
    transaction: t,
  })
  const repetida = otras.find((o) => etiquetaCocina(o) === propia)
  return repetida ? `Ya existe «${propia}» (${repetida.nombre}). Usa otro número, o números si comparten piso.` : null
}

module.exports = { etiquetaCocina, datosDeCocinero, pisosConCocinaPropia, cocinaVePiso, filtroDeMesaParaCocina, conflictoDeEtiqueta }
