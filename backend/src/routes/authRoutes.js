/**
 * RUTAS DE AUTENTICACIÓN → /api/auth
 * Una ruta une una URL + método HTTP con la función del controlador que la atiende.
 */
const { Router } = require('express')
const { login, yo } = require('../controllers/authController')
const { verificarToken } = require('../middlewares/auth')

const router = Router()
router.post('/login', login)
router.get('/yo', verificarToken, yo)

module.exports = router
