/**
 * ACTUALIZAR TABLAS SIN BORRAR DATOS
 * Uso: npm run db:sync
 * Cuando se agrega un campo nuevo a un modelo, este script agrega la columna
 * en la base de datos y conserva los datos que ya existen (sync con alter: true).
 * Si quieres empezar de cero con datos de prueba, usa "npm run db:seed".
 */
require('dotenv').config({ quiet: true })
const { sequelize } = require('../models')

sequelize
  .sync({ alter: true })
  .then(() => console.log('✔ Tablas actualizadas'))
  .catch((error) => {
    console.error('✘ Error al actualizar las tablas:', error.message)
    process.exitCode = 1
  })
  .finally(() => sequelize.close())
