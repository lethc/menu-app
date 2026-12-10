/**
 * RUTAS DE INVENTARIO → /api/inventario
 * La administración gestiona insumos y recetas. La cocina solo puede ver el stock
 * (para mostrar el aviso de lo que se está acabando).
 */
const { Router } = require('express')
const inventario = require('../controllers/inventarioController')
const { verificarToken, permitirRoles } = require('../middlewares/auth')

const router = Router()
router.use(verificarToken)

router.get('/', permitirRoles('admin', 'cocina'), inventario.listar)
router.post('/', permitirRoles('admin'), inventario.crear)
router.put('/:id', permitirRoles('admin'), inventario.actualizar)
router.post('/:id/stock', permitirRoles('admin'), inventario.moverStock)
router.delete('/:id', permitirRoles('admin'), inventario.eliminar)
router.get('/recetas/:platoId', permitirRoles('admin'), inventario.verReceta)
router.put('/recetas/:platoId', permitirRoles('admin'), inventario.guardarReceta)

module.exports = router
