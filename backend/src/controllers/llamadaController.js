/**
 * CONTROLADOR DE LLAMADAS (PERSONAL)
 * El mozo ve las llamadas activas de las mesas de SU piso:
 *   - "Voy":      la llamada pasa a "en_camino" y queda a su nombre, así sus compañeros
 *                 saben que ya alguien va y el cliente ve "Luis va en camino".
 *   - "Atendida": se cierra la llamada.
 * El administrador ve las llamadas de los 3 pisos y cuánto tiempo llevan esperando.
 */
const { Llamada, Mesa, Piso, Empleado } = require('../models')

// GET /api/llamadas → llamadas activas, de la más antigua a la más nueva
async function listar(req, res) {
  const { rol, pisoId } = req.empleado
  const llamadas = await Llamada.findAll({
    where: { estado: ['pendiente', 'en_camino'] },
    include: [
      {
        model: Mesa,
        attributes: ['id', 'numero', 'pisoId'],
        where: rol === 'mozo' ? { pisoId } : undefined, // el mozo solo ve su piso
        include: { model: Piso, attributes: ['nombre'] },
      },
      { model: Empleado, as: 'atendidaPor', attributes: ['id', 'nombre'] },
    ],
    order: [['createdAt', 'ASC']],
  })
  res.json(llamadas)
}

// PATCH /api/llamadas/:id   Body: { estado: "en_camino" | "atendida" }
async function cambiarEstado(req, res) {
  const { estado } = req.body
  if (!['en_camino', 'atendida'].includes(estado)) {
    return res.status(400).json({ mensaje: 'Estado no válido' })
  }

  const llamada = await Llamada.findByPk(req.params.id, { include: Mesa })
  if (!llamada) return res.status(404).json({ mensaje: 'Llamada no encontrada' })
  if (req.empleado.rol === 'mozo' && llamada.Mesa.pisoId !== req.empleado.pisoId) {
    return res.status(403).json({ mensaje: 'Esta mesa es de otro piso' })
  }
  // Si dos mozos tocan "Voy" casi a la vez, el segundo recibe este aviso (409 = conflicto).
  if (llamada.estado === 'atendida' || (estado === 'en_camino' && llamada.estado !== 'pendiente')) {
    return res.status(409).json({ mensaje: 'Otro compañero ya está atendiendo esta llamada' })
  }

  const ahora = new Date()
  // "??" (nullish coalescing): si la llamada ya tiene un mozo asignado se mantiene;
  // si no (alguien tocó "Atendida" sin tocar "Voy"), se asigna al mozo actual.
  const cambios = { estado, atendidaPorId: llamada.atendidaPorId ?? req.empleado.id }
  if (estado === 'en_camino') cambios.enCaminoEn = ahora
  if (estado === 'atendida') cambios.atendidaEn = ahora
  await llamada.update(cambios)

  res.json({ id: llamada.id, estado: llamada.estado })
}

module.exports = { listar, cambiarEstado }
