const { Op } = require('sequelize')
const { sequelize, Plato } = require('../models')
const { PREFIJO_CARTA_BASE } = require('../utils/imagenes')
const cartaBase = require('./cartaBase')

// Estas dos porciones usaban la foto de muestra del cuarto de pollo.
const porcionesConFotoDelCuarto = new Set(['Pollo a la brasa (1/2)', 'Pollo a la brasa (entero)'])
const fotoDelCuarto = `${PREFIJO_CARTA_BASE}/pollo-a-la-brasa.webp`

async function cargarFotos() {
  const total = await sequelize.transaction(async (transaction) => {
    let actualizados = 0
    for (const { nombre, categoria, imagen } of cartaBase) {
      if (!imagen) continue
      const imagenActual = porcionesConFotoDelCuarto.has(nombre) ? { [Op.or]: [null, fotoDelCuarto] } : null
      const [cantidad] = await Plato.update({ imagen }, {
        where: { nombre, categoria, imagen: imagenActual, retirado: false },
        transaction,
      })
      actualizados += cantidad
    }
    return actualizados
  })
  console.log(`Fotos de la carta cargadas: ${total}`)
}

cargarFotos()
  .catch((error) => {
    console.error('Error al cargar las fotos de la carta:', error.message)
    process.exitCode = 1
  })
  .finally(() => sequelize.close())
