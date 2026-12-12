/**
 * RUTAS DE COMPROBANTES (PERSONAL) → /api/comprobantes
 * Solo caja y admin: manejan datos personales de los clientes (DNI, RUC) y la relación con SUNAT.
 */
const { Router } = require('express')
const comprobantes = require('../controllers/comprobanteController')
const { verificarToken, permitirRoles } = require('../middlewares/auth')

const router = Router()
router.use(verificarToken, permitirRoles('caja', 'admin'))

router.get('/', comprobantes.listar)
router.get('/estado', comprobantes.estado)
router.post('/cuenta/:cuentaId', comprobantes.datosYEmision)
router.post('/cuenta/:cuentaId/emitir', comprobantes.emitirAhora)
router.get('/:id/pdf', comprobantes.pdf)
router.get('/:id/xml', comprobantes.xml)
router.get('/:id/cdr', comprobantes.cdr)
router.post('/:id/reintentar', comprobantes.reintentar)
router.post('/:id/correo', comprobantes.correo)

module.exports = router
