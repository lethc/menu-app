/**
 * COMPROBANTES: LO QUE USA EL CLIENTE (sin iniciar sesión)
 *   - Pedir boleta con sus datos o factura con su RUC (mientras la mesa está abierta, o un rato después).
 *   - Ver su comprobante, descargar el PDF o recibirlo por correo.
 * La mesa se identifica con el token del QR. Después de cerrada la cuenta, el celular del cliente
 * usa el "código" privado de su cuenta: otro cliente que se siente en la misma mesa no puede ver su comprobante.
 */
const { Op } = require('sequelize')
const { Cuenta, Comprobante } = require('../models')
const { buscarMesa } = require('./publicoController')
const { calcularCuenta } = require('../utils/cuentas')
const servicio = require('../facturacion/servicio')
const { leerConfig } = require('../facturacion/config')
const { pdfDeComprobante } = require('../facturacion/pdf')
const { correoConfigurado, enviarPorCorreo } = require('../facturacion/correo')
const { guardarPedido, borrarPedido } = require('../facturacion/datosCliente')
const { comprobanteDeCuenta, paraCliente } = require('../facturacion/vista')
const { esCorreo } = require('../facturacion/validaciones')
const { permitido } = require('../facturacion/ritmo')
const restaurante = require('../config/restaurante')

// Tiempo después de cerrar la cuenta en que el cliente aún puede pedir su factura desde la mesa.
const MINUTOS_PARA_PEDIR = 60

// La cuenta de la mesa: la abierta, o la que acaba de cerrar si el cliente trae su código.
async function cuentaDeLaMesa(token, codigo) {
  const mesa = await buscarMesa(token)
  if (!mesa) return { status: 404, error: 'Este código QR no es válido' }
  let cuenta = await Cuenta.findOne({ where: { mesaId: mesa.id, estado: 'abierta' } })
  if (!cuenta && typeof codigo === 'string' && codigo) {
    const desde = new Date(Date.now() - MINUTOS_PARA_PEDIR * 60000)
    cuenta = await Cuenta.findOne({ where: { mesaId: mesa.id, estado: 'cerrada', codigo, cerradaEn: { [Op.gte]: desde } } })
  }
  if (!cuenta) return { status: 404, error: 'Tu mesa no tiene una cuenta para el comprobante' }
  return { cuenta, mesa }
}

// PUT /api/publico/mesas/:token/comprobante   Body: { tipo, docTipo, docNumero, nombre, direccion, email, codigo? }
async function guardarDatos(req, res) {
  const { cuenta, error, status } = await cuentaDeLaMesa(req.params.token, req.body?.codigo)
  if (error) return res.status(status).json({ mensaje: error })
  if (!permitido(`datos:${cuenta.id}`, 30, 3600000)) return res.status(429).json({ mensaje: 'Demasiados intentos. Espera un poco.' })

  const cfg = leerConfig()
  if (cuenta.estado === 'cerrada') {
    const existente = await comprobanteDeCuenta(cuenta.id)
    if (existente && ['aceptado', 'simulado', 'pendiente'].includes(existente.estado)) {
      return res.status(409).json({ mensaje: 'Tu comprobante ya fue emitido. Si necesitas cambiarlo, pídelo en caja.' })
    }
  }
  const { consumido } = await calcularCuenta(cuenta.id)
  const resultado = await guardarPedido(cuenta, req.body, consumido, cfg.limiteSinDocumento)
  if (resultado.error) return res.status(400).json({ mensaje: resultado.error })

  // Si la mesa ya cerró, se emite en cuanto el cliente confirma sus datos (no hace falta esperar).
  if (cuenta.estado === 'cerrada') {
    const emision = await servicio.emitir(cuenta.id)
    if (!emision.ok) return res.status(emision.status || 500).json({ mensaje: emision.motivo })
  }
  res.json({ guardado: true, comprobante: paraCliente(await comprobanteDeCuenta(cuenta.id)) })
}

// DELETE /api/publico/mesas/:token/comprobante → el cliente se arrepiente: boleta sin datos.
async function borrarDatos(req, res) {
  const { cuenta, error, status } = await cuentaDeLaMesa(req.params.token)
  if (error) return res.status(status).json({ mensaje: error })
  await borrarPedido(cuenta)
  res.json({ guardado: false })
}

// La cuenta a la que pertenece un código privado (o null).
const cuentaPorCodigo = (codigo) =>
  typeof codigo === 'string' && /^[a-f0-9]{24}$/.test(codigo) ? Cuenta.findOne({ where: { codigo } }) : null

// GET /api/publico/comprobantes/:codigo → estado del comprobante de esa cuenta
async function ver(req, res) {
  const cuenta = await cuentaPorCodigo(req.params.codigo)
  if (!cuenta) return res.status(404).json({ mensaje: 'No encontramos ese comprobante' })
  const cfg = leerConfig()
  const base = { restaurante: restaurante.nombre, correoDisponible: correoConfigurado() }

  const comprobante = await comprobanteDeCuenta(cuenta.id)
  if (comprobante) return res.json({ ...base, ...paraCliente(comprobante) })
  if (cuenta.estado !== 'cerrada') return res.json({ ...base, estado: 'sin_emitir', motivo: 'Tu comprobante se emite cuando se cierra la cuenta.' })
  const emiteEn = new Date(cuenta.cerradaEn.getTime() + cfg.esperaMinutos * 60000)
  return res.json({ ...base, estado: 'sin_emitir', emiteEn, motivo: 'Estamos preparando tu comprobante.' })
}

// Busca el comprobante completo (con XML) de un código, si se puede descargar.
async function comprobanteDescargable(codigo) {
  const cuenta = await cuentaPorCodigo(codigo)
  if (!cuenta) return { status: 404, error: 'No encontramos ese comprobante' }
  const vista = await comprobanteDeCuenta(cuenta.id)
  if (!vista || !['aceptado', 'simulado', 'pendiente'].includes(vista.estado)) {
    return { status: 409, error: 'Tu comprobante todavía no está listo' }
  }
  return { comprobante: await Comprobante.findByPk(vista.id) }
}

// GET /api/publico/comprobantes/:codigo/pdf
async function pdf(req, res) {
  const { comprobante, error, status } = await comprobanteDescargable(req.params.codigo)
  if (error) return res.status(status).json({ mensaje: error })
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="${comprobante.serie}-${comprobante.numero}.pdf"`,
    'Cache-Control': 'private, no-store',
  })
  res.send(await pdfDeComprobante(comprobante))
}

// POST /api/publico/comprobantes/:codigo/correo   Body: { email }
async function enviarCorreo(req, res) {
  const { email } = req.body || {}
  if (!esCorreo(email)) return res.status(400).json({ mensaje: 'Escribe un correo válido' })
  const { comprobante, error, status } = await comprobanteDescargable(req.params.codigo)
  if (error) return res.status(status).json({ mensaje: error })
  if (!correoConfigurado()) return res.status(503).json({ mensaje: 'El envío por correo no está disponible por ahora. Descarga el PDF.' })
  if (!permitido(`correo:${comprobante.id}`, 3, 3600000)) {
    return res.status(429).json({ mensaje: 'Ya enviamos varios correos de este comprobante. Inténtalo más tarde.' })
  }
  const resultado = await enviarPorCorreo(comprobante.id, email.trim().toLowerCase())
  if (!resultado.ok) return res.status(502).json({ mensaje: resultado.motivo })
  res.json({ enviado: true })
}

module.exports = { guardarDatos, borrarDatos, ver, pdf, enviarCorreo }
