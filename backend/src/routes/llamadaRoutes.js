/**
 * RUTAS DE LLAMADAS (PERSONAL) → /api/llamadas
 * Solo para mozos (de su piso) y el administrador.
 */
const { Router } = require('express')
const llamadas = require('../controllers/llamadaController')
const { verificarToken, permitirRoles } = require('../middlewares/auth')

const router = Router()
router.use(verificarToken, permitirRoles('mozo', 'admin'))

router.get('/', llamadas.listar)
router.patch('/:id', llamadas.cambiarEstado)

module.exports = router
