/**
 * CONTROLADOR PÚBLICO (CLIENTES)
 * Rutas que usa el cliente desde su celular. No requieren login:
 * la mesa se identifica con el token que viene en el QR.
 * Solo se devuelven los datos necesarios (attributes) para no exponer información interna.
 */
const { Mesa, Piso, Plato } = require('../models')

// GET /api/publico/mesas/:token
// Lo que ve el cliente al escanear el QR: su mesa y la carta disponible.
async function verCarta(req, res) {
  const mesa = await Mesa.findOne({
    where: { token: req.params.token, activa: true },
    attributes: ['id', 'numero'],
    include: { model: Piso, attributes: ['numero', 'nombre'] },
  })
  if (!mesa) return res.status(404).json({ mensaje: 'Este código QR no es válido' })

  // Solo los platos disponibles: los agotados no aparecen en la carta del cliente.
  const platos = await Plato.findAll({
    where: { disponible: true },
    attributes: ['id', 'nombre', 'descripcion', 'categoria', 'precio'],
    order: [
      ['categoria', 'ASC'],
      ['nombre', 'ASC'],
    ],
  })

  res.json({ mesa, platos })
}

module.exports = { verCarta }
