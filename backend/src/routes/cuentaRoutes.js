/**
 * RUTAS DE CUENTAS Y PAGOS (PERSONAL) → /api/cuentas
 * Caja y admin ven y gestionan las cuentas de los 3 pisos; el mozo, solo las de su piso
 * (se revisa dentro del controlador). Registrar una fuga es solo para caja y admin.
 */
const { Router } = require('express')
const cuentas = require('../controllers/cuentaController')
const { verificarToken, permitirRoles } = require('../middlewares/auth')

const router = Router()
router.use(verificarToken, permitirRoles('caja', 'mozo', 'admin'))

router.get('/', cuentas.listarAbiertas)
router.patch('/pagos/:pagoId', cuentas.revisarPago)
router.post('/:id/pagos', cuentas.registrarPago)
router.post('/:id/cerrar', cuentas.cerrar)
router.post('/:id/fuga', permitirRoles('caja', 'admin'), cuentas.registrarFuga)

module.exports = router
