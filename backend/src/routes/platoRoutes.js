/**
 * RUTAS DE PLATOS → /api/platos
 * router.use(verificarToken) protege TODAS las rutas de este archivo.
 * Luego cada ruta indica qué roles pueden usarla con permitirRoles().
 */
const { Router, raw } = require('express')
const platos = require('../controllers/platoController')
const { verificarToken, permitirRoles } = require('../middlewares/auth')

const router = Router()
router.use(verificarToken)

router.get('/', platos.listar)
router.post('/', permitirRoles('admin'), platos.crear)
router.put('/:id', permitirRoles('admin', 'cocina'), platos.actualizar) // cocina marca agotados
router.delete('/:id', permitirRoles('admin'), platos.eliminar)
// raw() entrega el archivo tal cual en req.body (como Buffer). El navegador reduce la foto antes de subirla.
router.put('/:id/imagen', permitirRoles('admin'), raw({ type: 'image/*', limit: '2mb' }), platos.subirImagen)
router.delete('/:id/imagen', permitirRoles('admin'), platos.quitarImagen)

module.exports = router
