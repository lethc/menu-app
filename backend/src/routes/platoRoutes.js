/**
 * RUTAS DE PLATOS → /api/platos
 * router.use(verificarToken) protege TODAS las rutas de este archivo.
 * Luego cada ruta indica qué roles pueden usarla con permitirRoles().
 */
const { Router } = require('express')
const platos = require('../controllers/platoController')
const { verificarToken, permitirRoles } = require('../middlewares/auth')

const router = Router()
router.use(verificarToken)

router.get('/', platos.listar)
router.post('/', permitirRoles('admin'), platos.crear)
router.put('/:id', permitirRoles('admin', 'cocina'), platos.actualizar) // cocina marca agotados
router.delete('/:id', permitirRoles('admin'), platos.eliminar)

module.exports = router
