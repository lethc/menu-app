/**
 * RUTAS DE EMPLEADOS → /api/empleados
 * Todas son exclusivas del administrador.
 */
const { Router } = require('express')
const empleados = require('../controllers/empleadoController')
const { verificarToken, permitirRoles } = require('../middlewares/auth')

const router = Router()
router.use(verificarToken, permitirRoles('admin'))

router.get('/', empleados.listar)
router.post('/', empleados.crear)
router.patch('/:id/activo', empleados.cambiarActivo)
router.patch('/:id/cocina', empleados.configurarCocina)

module.exports = router
