/**
 * RUTAS DE PISOS Y MESAS → /api/pisos y /api/mesas
 * Todas requieren haber iniciado sesión. Crear mesas y ver o cambiar el QR
 * es solo para el administrador; ver y abrir las mesas del piso, para mozos y admin.
 */
const { Router } = require('express')
const mesas = require('../controllers/mesaController')
const { verificarToken, permitirRoles } = require('../middlewares/auth')

const router = Router()
router.use(verificarToken)

router.get('/pisos', mesas.listarPisos)
router.post('/mesas', permitirRoles('admin'), mesas.crear)
router.get('/mesas/:id/qr', permitirRoles('admin'), mesas.verQr)
router.post('/mesas/:id/nuevo-qr', permitirRoles('admin'), mesas.regenerarQr)
router.get('/mesas/mi-piso', permitirRoles('mozo', 'admin'), mesas.listarMiPiso)
router.post('/mesas/:id/abrir', permitirRoles('mozo', 'admin'), mesas.abrirMesa)

module.exports = router
