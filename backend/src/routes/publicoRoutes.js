/**
 * RUTAS PÚBLICAS → /api/publico
 * No usan verificarToken porque las llama el cliente, que no inicia sesión.
 * La mesa se identifica con el token del QR que va en la URL.
 */
const { Router, static: archivos } = require('express')
const publico = require('../controllers/publicoController')
const asistente = require('../controllers/chatController')
const comprobantes = require('../controllers/comprobantePublicoController')
const { CARPETA, CARPETA_CARTA_BASE, PREFIJO_CARTA_BASE } = require('../utils/imagenes')

const router = Router()
router.use(`/imagenes/${PREFIJO_CARTA_BASE}`, archivos(CARPETA_CARTA_BASE, { maxAge: '1d', index: false }))
// Fotos de los platos. El nombre cambia con cada foto nueva, así que se pueden guardar en caché.
router.use('/imagenes', archivos(CARPETA, { maxAge: '30d', immutable: true, index: false }))
router.get('/mesas/:token', publico.verCarta)
router.get('/mesas/:token/pedidos', publico.verPedidos)
router.post('/mesas/:token/pedidos', publico.crearPedido)
router.get('/mesas/:token/llamadas', publico.verLlamada)
router.post('/mesas/:token/llamadas', publico.llamarMozo)
router.get('/mesas/:token/cuenta', publico.verCuenta)
router.post('/mesas/:token/pagos', publico.avisarPago)
router.post('/mesas/:token/asistente', asistente.conversar)
// Boleta o factura: el cliente deja sus datos y luego recupera su comprobante con el código privado de su cuenta.
router.put('/mesas/:token/comprobante', comprobantes.guardarDatos)
router.delete('/mesas/:token/comprobante', comprobantes.borrarDatos)
router.get('/comprobantes/:codigo', comprobantes.ver)
router.get('/comprobantes/:codigo/pdf', comprobantes.pdf)
router.post('/comprobantes/:codigo/correo', comprobantes.enviarCorreo)

module.exports = router
