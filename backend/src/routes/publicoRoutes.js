/**
 * RUTAS PÚBLICAS → /api/publico
 * No usan verificarToken porque las llama el cliente, que no inicia sesión.
 * La mesa se identifica con el token del QR que va en la URL.
 */
const { Router } = require('express')
const publico = require('../controllers/publicoController')

const router = Router()
router.get('/mesas/:token', publico.verCarta)
router.get('/mesas/:token/pedidos', publico.verPedidos)
router.post('/mesas/:token/pedidos', publico.crearPedido)
router.get('/mesas/:token/llamadas', publico.verLlamada)
router.post('/mesas/:token/llamadas', publico.llamarMozo)
router.get('/mesas/:token/cuenta', publico.verCuenta)
router.post('/mesas/:token/pagos', publico.avisarPago)

module.exports = router
