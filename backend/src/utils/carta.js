/**
 * LA CARTA QUE VE EL CLIENTE
 * La usan la pantalla del cliente y el asistente: así el asistente nunca recomienda
 * un plato que no se puede pedir.
 */
const { Plato } = require('../models')
const { porcionesPorPlato } = require('./inventario')

async function platosEnCarta() {
  // Solo los platos disponibles: los agotados no aparecen en la carta del cliente.
  const platos = await Plato.findAll({
    where: { disponible: true, retirado: false },
    attributes: ['id', 'nombre', 'descripcion', 'categoria', 'precio', 'imagen'],
    order: [
      ['categoria', 'ASC'],
      ['nombre', 'ASC'],
    ],
  })
  // Tampoco aparecen los platos para los que ya no alcanzan los insumos (0 porciones).
  const porciones = await porcionesPorPlato()
  return platos.filter((plato) => porciones.get(plato.id) !== 0)
}

module.exports = { platosEnCarta }
