/**
 * CONFIGURACIÓN DE EXPRESS
 * Aquí se arma la aplicación: middlewares globales, rutas y manejo de errores.
 * Está separado de server.js para poder reutilizar "app" (por ejemplo, en pruebas)
 * sin tener que levantar el servidor.
 */
const express = require('express')
const cors = require('cors')
const { noEncontrado, manejarErrores } = require('./middlewares/errores')

const app = express()

// ---- Middlewares globales ----
// CORS: el navegador solo permite que el frontend (otro puerto) llame a la API si esta lo autoriza.
app.use(cors({ origin: process.env.FRONTEND_URL }))
// Convierte el cuerpo JSON de las peticiones en un objeto disponible en req.body.
app.use(express.json())

// ---- Rutas ----
// Ruta de prueba para comprobar que la API está viva.
app.get('/api/salud', (req, res) => res.json({ ok: true }))
// Cada app.use monta un grupo de rutas bajo un prefijo. Ejemplo: la ruta '/login'
// de authRoutes queda disponible en '/api/auth/login'.
app.use('/api/auth', require('./routes/authRoutes'))
app.use('/api/publico', require('./routes/publicoRoutes'))
app.use('/api/platos', require('./routes/platoRoutes'))
app.use('/api/faltantes', require('./routes/faltanteRoutes')) // lo que piden y no está en la carta (admin)
app.use('/api/pedidos', require('./routes/pedidoRoutes')) // cocina y mozos
app.use('/api/llamadas', require('./routes/llamadaRoutes')) // mozos
app.use('/api/cuentas', require('./routes/cuentaRoutes')) // caja, mozos y admin
app.use('/api/comprobantes', require('./routes/comprobanteRoutes')) // boletas y facturas (caja y admin)
app.use('/api/reportes', require('./routes/reporteRoutes')) // solo admin
app.use('/api/inventario', require('./routes/inventarioRoutes')) // insumos y recetas
app.use('/api/empleados', require('./routes/empleadoRoutes'))
app.use('/api', require('./routes/mesaRoutes'))

// ---- Errores (siempre al final) ----
// El orden importa: si ninguna ruta anterior respondió, la URL no existe.
app.use(noEncontrado)
app.use(manejarErrores)

module.exports = app
