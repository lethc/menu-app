/**
 * PUNTO DE ENTRADA DEL BACKEND
 * Es el archivo que se ejecuta con "npm run dev" o "npm start".
 * 1. Carga las variables de entorno del archivo .env.
 * 2. Comprueba que la base de datos responde.
 * 3. Pone a escuchar la API de Express en el puerto indicado (PORT).
 */
require('dotenv').config({ quiet: true })
const app = require('./app')
const { sequelize } = require('./models')

const PORT = process.env.PORT || 3001

// Se usa una función async para poder esperar (await) a la base de datos antes de abrir el puerto.
async function iniciar() {
  try {
    await sequelize.authenticate()
    console.log('✔ Conectado a la base de datos')
  } catch (error) {
    console.error('✘ No se pudo conectar a la base de datos:', error.message)
    process.exit(1)
  }

  app.listen(PORT, process.env.API_BIND_HOST, () => console.log(`✔ API escuchando en http://localhost:${PORT}`))
  require('./facturacion/servicio').iniciarTareas() // reintentos a SUNAT y comprobantes que faltan por emitir
}

iniciar()
