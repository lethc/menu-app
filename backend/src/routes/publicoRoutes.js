/**
 * RUTAS PÚBLICAS → /api/publico
 * No usan verificarToken porque las llama el cliente, que no inicia sesión.
 */
const { Router } = require('express')
const { verCarta } = require('../controllers/publicoController')

// Rutas sin login: las usa el cliente desde su celular.
const router = Router()
router.get('/mesas/:token', verCarta)

module.exports = router
