/**
 * COMPROBANTES (PERSONAL) → /api/comprobantes   (caja y admin)
 *   - Ver la lista, el estado de la facturación y las cuentas que aún no tienen comprobante.
 *   - Descargar el PDF, el XML y el CDR (constancia de SUNAT).
 *   - Corregir los datos del cliente y emitir (o volver a emitir uno rechazado), reintentar el envío
 *     a SUNAT y reenviar el comprobante por correo.
 */
const fs = require('node:fs')
const { Op } = require('sequelize')
const { Cuenta, Mesa, Comprobante, Piso } = require('../models')
const { calcularCuenta } = require('../utils/cuentas')
const servicio = require('../facturacion/servicio')
const { leerConfig, errorDeConfiguracion } = require('../facturacion/config')
const { cargarCertificado } = require('../facturacion/certificado')
const { pdfDeComprobante } = require('../facturacion/pdf')
const { correoConfigurado, enviarPorCorreo } = require('../facturacion/correo')
const { guardarPedido } = require('../facturacion/datosCliente')
const { paraPersonal } = require('../facturacion/vista')
const { esCorreo, revisarCliente } = require('../facturacion/validaciones')
const { calcularMontos } = require('../facturacion/montos')

const SIN_ARCHIVOS = { exclude: ['xml', 'cdr', 'detalle'] }

// Convierte "2026-12-11" en el inicio y el fin de ese día en hora de Lima (UTC-5).
const finDelDia = (fecha) => new Date(`${fecha}T23:59:59.999-05:00`)
const inicioDelDia = (fecha) => new Date(`${fecha}T00:00:00.000-05:00`)
const esFecha = (f) => typeof f === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f)

// GET /api/comprobantes?estado=&tipo=&desde=&hasta=&texto=
// Sin fechas muestra los de hoy. También devuelve las cuentas cerradas que aún no tienen comprobante.
async function listar(req, res) {
  const cfg = leerConfig()
  const { estado, tipo, desde, hasta, texto } = req.query
  const hoy = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10)
  const donde = {}
  if (esFecha(desde) || esFecha(hasta) || !texto) {
    donde.emitidoEn = { [Op.between]: [inicioDelDia(esFecha(desde) ? desde : hoy), finDelDia(esFecha(hasta) ? hasta : hoy)] }
  }
  if (['pendiente', 'aceptado', 'rechazado', 'simulado', 'anulado'].includes(estado)) donde.estado = estado
  if (['01', '03'].includes(tipo)) donde.tipo = tipo
  if (typeof texto === 'string' && texto.trim()) {
    const t = `%${texto.trim().slice(0, 40)}%`
    donde[Op.or] = [{ clienteNombre: { [Op.like]: t } }, { docNumero: { [Op.like]: t } }, { serie: { [Op.like]: t } }]
  }

  const filas = await Comprobante.findAll({
    where: donde,
    attributes: SIN_ARCHIVOS,
    include: { model: Cuenta, attributes: ['id'], include: { model: Mesa, attributes: ['numero'], include: { model: Piso, attributes: ['nombre'] } } },
    order: [['emitidoEn', 'DESC']],
    limit: 200,
  })
  const items = filas.map((c) => ({ ...paraPersonal(c), mesa: c.Cuenta?.Mesa ? { numero: c.Cuenta.Mesa.numero, piso: c.Cuenta.Mesa.Piso?.nombre } : null }))

  // Cuentas cerradas en las últimas 24 h que todavía no tienen comprobante, con el motivo si hay algo que corregir.
  const cerradas = await Cuenta.findAll({
    where: { estado: 'cerrada', cerradaEn: { [Op.gte]: new Date(Date.now() - 24 * 3600000) } },
    include: [
      { model: Comprobante, required: false, where: { modo: cfg.modo, estado: [...servicio.ESTADOS_VIGENTES, 'rechazado'] }, attributes: ['id'] },
      { model: Mesa, attributes: ['numero'], include: { model: Piso, attributes: ['nombre'] } },
    ],
    order: [['cerradaEn', 'DESC']],
    limit: 100,
  })
  const porEmitir = []
  for (const cuenta of cerradas.filter((c) => !c.Comprobantes.length)) {
    const totales = await calcularCuenta(cuenta.id)
    if (totales.consumido <= 0) continue
    const total = calcularMontos(await servicio.lineasDeCuenta(totales), cfg.igvPorcentaje).total
    const revision = revisarCliente(servicio.datosPedidos(cuenta), total, cfg.limiteSinDocumento)
    porEmitir.push({
      cuentaId: cuenta.id,
      mesa: { numero: cuenta.Mesa.numero, piso: cuenta.Mesa.Piso?.nombre },
      cerradaEn: cuenta.cerradaEn,
      total,
      tipoPedido: cuenta.compTipo || 'boleta',
      motivo: revision.error || null,
    })
  }

  const suma = (valor) => items.filter((c) => c.estado === valor).length
  res.json({
    modo: cfg.modo,
    items,
    porEmitir,
    resumen: { total: items.length, pendientes: suma('pendiente'), rechazados: suma('rechazado'), aceptados: suma('aceptado') + suma('simulado') },
  })
}

// GET /api/comprobantes/estado → ¿está lista la facturación? (modo, certificado, correo, pendientes)
async function estado(req, res) {
  const cfg = leerConfig()
  const problemas = []
  const configuracion = errorDeConfiguracion(cfg)
  if (configuracion) problemas.push(configuracion)

  let certificado = null
  if (cfg.modo !== 'simulado') {
    try {
      const c = cargarCertificado(cfg.certificado.ruta, cfg.certificado.clave)
      const dias = Math.floor((c.vence - new Date()) / 86400000)
      certificado = { sujeto: c.sujeto, vence: c.vence, dias }
      if (dias <= 30) problemas.push(`El certificado digital vence en ${dias} días: hay que renovarlo`)
    } catch (error) {
      problemas.push(error.message)
    }
  }
  if (cfg.modo === 'produccion' && !fs.existsSync(cfg.certificado.ruta)) problemas.push('Falta el certificado digital')

  const contar = (estadoComprobante) => Comprobante.count({ where: { modo: cfg.modo, estado: estadoComprobante } })
  res.json({
    modo: cfg.modo,
    emisor: { ruc: cfg.ruc, razonSocial: cfg.razonSocial, direccion: cfg.direccion },
    series: { boleta: cfg.serieBoleta, factura: cfg.serieFactura },
    igvPorcentaje: cfg.igvPorcentaje,
    esperaMinutos: cfg.esperaMinutos,
    certificado,
    correoConfigurado: correoConfigurado(),
    pendientes: await contar('pendiente'),
    rechazados: await contar('rechazado'),
    problemas,
    listo: problemas.length === 0,
  })
}

// Busca un comprobante completo (con XML) o responde 404.
async function buscar(req, res) {
  const c = await Comprobante.findByPk(req.params.id)
  if (!c) res.status(404).json({ mensaje: 'Comprobante no encontrado' })
  return c
}

// GET /api/comprobantes/:id/pdf
async function pdf(req, res) {
  const c = await buscar(req, res)
  if (!c) return
  if (!['aceptado', 'simulado', 'pendiente'].includes(c.estado)) return res.status(409).json({ mensaje: 'Este comprobante no tiene PDF' })
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${c.serie}-${c.numero}.pdf"` })
  res.send(await pdfDeComprobante(c))
}

// GET /api/comprobantes/:id/xml y /cdr → archivos para el contador
async function xml(req, res) {
  const c = await buscar(req, res)
  if (!c) return
  res.set({ 'Content-Type': 'application/xml', 'Content-Disposition': `attachment; filename="${c.serie}-${c.numero}.xml"` })
  res.send(c.xml || '')
}
async function cdr(req, res) {
  const c = await buscar(req, res)
  if (!c) return
  if (!c.cdr) return res.status(404).json({ mensaje: 'SUNAT todavía no devolvió la constancia (CDR)' })
  res.set({ 'Content-Type': 'application/xml', 'Content-Disposition': `attachment; filename="R-${c.serie}-${c.numero}.xml"` })
  res.send(c.cdr)
}

// POST /api/comprobantes/:id/reintentar → vuelve a enviar a SUNAT (pendiente) o a emitir (rechazado)
async function reintentar(req, res) {
  const c = await buscar(req, res)
  if (!c) return
  if (c.estado === 'rechazado') {
    const r = await servicio.emitir(c.cuentaId, { empleadoId: req.empleado.id })
    if (!r.ok) return res.status(r.status || 500).json({ mensaje: r.motivo })
    return res.json(paraPersonal(r.comprobante))
  }
  if (c.estado !== 'pendiente') return res.status(409).json({ mensaje: 'Este comprobante no necesita reintento' })
  await c.update({ intentos: 0 }) // un reintento manual vuelve a darle todas las oportunidades
  await servicio.enviar(c.id)
  const actualizado = await Comprobante.findByPk(c.id, { attributes: SIN_ARCHIVOS })
  if (actualizado.estado === 'aceptado') await servicio.emitir(actualizado.cuentaId) // entrega por correo si corresponde
  res.json(paraPersonal(actualizado))
}

// POST /api/comprobantes/:id/correo   Body: { email }
async function correo(req, res) {
  const c = await buscar(req, res)
  if (!c) return
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : c.correoDestino
  if (!esCorreo(email)) return res.status(400).json({ mensaje: 'Escribe un correo válido' })
  const r = await enviarPorCorreo(c.id, email)
  if (!r.ok) return res.status(502).json({ mensaje: r.motivo })
  res.json({ enviado: true })
}

// POST /api/comprobantes/cuenta/:cuentaId   Body: { tipo, docTipo, docNumero, nombre, direccion, email, emitir? }
// La caja escribe o corrige los datos del cliente. Si la cuenta ya cerró, emite (o vuelve a emitir un rechazado).
async function datosYEmision(req, res) {
  const cuenta = await Cuenta.findByPk(req.params.cuentaId)
  if (!cuenta) return res.status(404).json({ mensaje: 'Cuenta no encontrada' })
  if (cuenta.estado === 'fuga') return res.status(409).json({ mensaje: 'Una cuenta registrada como fuga no lleva comprobante' })

  const cfg = leerConfig()
  if (cuenta.estado === 'cerrada') {
    const vigente = await Comprobante.findOne({ where: { cuentaId: cuenta.id, modo: cfg.modo, estado: servicio.ESTADOS_VIGENTES } })
    if (vigente) {
      return res.status(409).json({
        mensaje: 'Esta cuenta ya tiene su comprobante emitido. Para cambiarlo hace falta una nota de crédito (consulta con tu contador).',
      })
    }
  }
  const { consumido } = await calcularCuenta(cuenta.id)
  const resultado = await guardarPedido(cuenta, req.body, consumido, cfg.limiteSinDocumento)
  if (resultado.error) return res.status(400).json({ mensaje: resultado.error })

  if (cuenta.estado !== 'cerrada' || req.body.emitir === false) return res.json({ guardado: true })
  const emision = await servicio.emitir(cuenta.id, { empleadoId: req.empleado.id })
  if (!emision.ok) return res.status(emision.status || 500).json({ mensaje: emision.motivo })
  res.status(emision.nuevo ? 201 : 200).json({ guardado: true, comprobante: paraPersonal(emision.comprobante) })
}

// POST /api/comprobantes/cuenta/:cuentaId/emitir → emite ahora (sin esperar los minutos de gracia)
async function emitirAhora(req, res) {
  const r = await servicio.emitir(Number(req.params.cuentaId), { empleadoId: req.empleado.id })
  if (!r.ok) return res.status(r.status || 500).json({ mensaje: r.motivo, faltaDatos: r.faltaDatos })
  res.status(r.nuevo ? 201 : 200).json(paraPersonal(r.comprobante))
}

module.exports = { listar, estado, pdf, xml, cdr, reintentar, correo, datosYEmision, emitirAhora }
