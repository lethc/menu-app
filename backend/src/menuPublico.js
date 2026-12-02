require('dotenv').config({ quiet: true })
const { access } = require('node:fs/promises')
const path = require('node:path')
const express = require('express')
const { sequelize } = require('./models')
const publico = require('./routes/publicoRoutes')
const { noEncontrado, manejarErrores } = require('./middlewares/errores')

const frontend = path.resolve(__dirname, '../../frontend/dist')
const carta = path.join(frontend, 'index.html')
const puerto = Number(process.env.PUBLIC_MENU_PORT || 3002)
const app = express()

app.use('/assets', express.static(path.join(frontend, 'assets')))
app.get('/mesa/:token', (req, res) => res.sendFile(carta))
app.use('/api/publico', express.json(), publico)
app.use(noEncontrado)
app.use(manejarErrores)

async function iniciar() {
  await access(carta)
  await sequelize.authenticate()
  app.listen(puerto, '127.0.0.1', (error) => {
    if (error) return fallar(error)
    console.log(`Menú público disponible para el túnel en http://127.0.0.1:${puerto}`)
  })
}

async function fallar(error) {
  console.error(`No se pudo iniciar el menú público: ${error.message}`)
  process.exitCode = 1
  await sequelize.close()
}

iniciar().catch(fallar)
