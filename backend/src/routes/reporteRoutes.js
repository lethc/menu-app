/**
 * RUTAS DE REPORTES → /api/reportes
 * Solo la administración: los reportes muestran dinero y el desempeño de cada empleado.
 */
const { Router } = require('express')
const reportes = require('../controllers/reporteController')
const { consultar } = require('../controllers/asistenteController')
const { verificarToken, permitirRoles } = require('../middlewares/auth')

const router = Router()
router.use(verificarToken, permitirRoles('admin'))

router.get('/', reportes.resumen)
router.post('/asistente', consultar)

module.exports = router
