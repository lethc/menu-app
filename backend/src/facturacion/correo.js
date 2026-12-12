/**
 * ENVÍO DEL COMPROBANTE POR CORREO
 * SUNAT permite entregar el comprobante en PDF por correo si el cliente lo pide o lo acepta.
 * Se configura con SMTP_HOST, SMTP_PORT, SMTP_USUARIO, SMTP_CLAVE, SMTP_REMITENTE (y SMTP_SEGURO=true
 * para el puerto 465). Sin SMTP_HOST el envío por correo no está disponible (el cliente puede descargar el PDF).
 * Se adjuntan el PDF y el XML; si SUNAT ya lo aceptó, también el CDR.
 */
const nodemailer = require('nodemailer')
const { Comprobante } = require('../models')
const restaurante = require('../config/restaurante')
const { pdfDeComprobante } = require('./pdf')
const { esCorreo } = require('./validaciones')

const NOMBRE = { '03': 'boleta de venta electrónica', '01': 'factura electrónica' }

const correoConfigurado = () => Boolean(process.env.SMTP_HOST?.trim())

function crearTransporte() {
  const e = process.env
  return nodemailer.createTransport({
    host: e.SMTP_HOST.trim(),
    port: Number(e.SMTP_PORT) || 587,
    secure: e.SMTP_SEGURO === 'true',
    auth: e.SMTP_USUARIO ? { user: e.SMTP_USUARIO, pass: e.SMTP_CLAVE } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
    tls: { rejectUnauthorized: e.SMTP_RECHAZAR_CERTIFICADO_INVALIDO !== 'false' },
  })
}

/**
 * Envía el comprobante al correo indicado y deja constancia en la base de datos.
 * Devuelve { ok } o { ok: false, motivo }. Nunca lanza.
 */
async function enviarPorCorreo(comprobanteId, destino) {
  const c = await Comprobante.findByPk(comprobanteId)
  if (!c) return { ok: false, motivo: 'Comprobante no encontrado' }
  if (!esCorreo(destino)) return { ok: false, motivo: 'El correo no es válido' }
  if (!['aceptado', 'simulado', 'pendiente'].includes(c.estado)) return { ok: false, motivo: 'Este comprobante no se puede enviar' }
  // Guarda a dónde se pidió, aunque el envío falle: la caja puede reintentarlo.
  await c.update({ correoDestino: destino, correoPedidoEn: c.correoPedidoEn || new Date() })
  if (!correoConfigurado()) {
    await c.update({ correoError: 'El envío por correo no está configurado' })
    return { ok: false, motivo: 'El envío por correo no está disponible por ahora. Descarga el PDF.' }
  }

  const numero = `${c.serie}-${String(c.numero).padStart(8, '0')}`
  try {
    const adjuntos = [
      { filename: `${numero}.pdf`, content: await pdfDeComprobante(c), contentType: 'application/pdf' },
      { filename: `${numero}.xml`, content: c.xml || '', contentType: 'application/xml' },
    ]
    if (c.cdr) adjuntos.push({ filename: `R-${numero}.xml`, content: c.cdr, contentType: 'application/xml' })
    const prueba = c.modo !== 'produccion' ? ' (comprobante de prueba, sin valor tributario)' : ''
    await crearTransporte().sendMail({
      from: process.env.SMTP_REMITENTE?.trim() || `"${restaurante.nombre}" <${process.env.SMTP_USUARIO || 'no-responder@localhost'}>`,
      to: destino,
      subject: `Tu ${NOMBRE[c.tipo]} ${numero} · ${restaurante.nombre}`,
      text: `Hola,\n\nAdjuntamos tu ${NOMBRE[c.tipo]} ${numero} por S/ ${Number(c.total).toFixed(2)}${prueba}.\n\nGracias por visitarnos.\n${restaurante.nombre}`,
      attachments: adjuntos,
    })
    await c.update({ correoEnviadoEn: new Date(), correoError: null })
    return { ok: true }
  } catch (error) {
    console.error('Correo del comprobante:', error.message)
    await c.update({ correoError: 'No se pudo enviar el correo' })
    return { ok: false, motivo: 'No se pudo enviar el correo. Revisa la dirección o inténtalo más tarde.' }
  }
}

module.exports = { correoConfigurado, enviarPorCorreo }
