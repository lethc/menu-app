/**
 * RUTAS DE PEDIDOS (PERSONAL) → /api/pedidos
 * Requieren login. Quién puede hacer cada cambio de estado se revisa
 * dentro del controlador (tabla TRANSICIONES).
 */
const { Router } = require('express')
const pedidos = require('../controllers/pedidoController')
const { verificarToken, permitirRoles } = require('../middlewares/auth')

const router = Router()
router.use(verificarToken)

router.get('/cocina', permitirRoles('cocina', 'admin'), pedidos.listarCocina)
router.get('/mozo', permitirRoles('mozo', 'admin'), pedidos.listarMozo)
router.patch('/:id/estado', pedidos.cambiarEstado)
router.patch('/:id/tomar', permitirRoles('cocina', 'admin'), pedidos.tomar)

module.exports = router
