const { sequelize, Plato } = require('../models')
const cartaBase = require('./cartaBase')

async function cargarFotos() {
  const total = await sequelize.transaction(async (transaction) => {
    let actualizados = 0
    for (const { nombre, categoria, imagen } of cartaBase) {
      if (!imagen) continue // los platos agregados después todavía no traen foto de muestra
      const [cantidad] = await Plato.update({ imagen }, {
        where: { nombre, categoria, imagen: null, retirado: false },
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
