/**
 * PDF DEL COMPROBANTE (ticket de 80 mm)
 * "Representación impresa" de la boleta o factura: lo que el cliente descarga, abre en su celular
 * o imprime la caja. Se dibuja dos veces: la primera mide cuánto mide el ticket y la segunda lo genera
 * con el alto exacto (así no sobra papel en blanco).
 */
const PDFDocument = require('pdfkit')
const QRCode = require('qrcode')
const { textoQr } = require('./qr')
const numeroALetras = require('./numeroALetras')
const { fechaHoraLima } = require('./ubl')
const { TIPOS_DOC } = require('./validaciones')

const ANCHO = 226.77 // 80 mm en puntos
const MARGEN = 10
const UTIL = ANCHO - MARGEN * 2

const NOMBRE_TIPO = { '03': 'BOLETA DE VENTA ELECTRÓNICA', '01': 'FACTURA ELECTRÓNICA' }
const AVISO_MODO = {
  simulado: 'SIN VALOR TRIBUTARIO · MODO DE PRUEBA',
  beta: 'COMPROBANTE DE PRUEBA · SUNAT BETA · SIN VALOR REAL',
}
const soles = (n) => `S/ ${Number(n).toFixed(2)}`
const formatoFecha = (instante) => {
  const { fecha, hora } = fechaHoraLima(instante)
  return `${fecha.slice(8)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)} ${hora.slice(0, 5)}`
}

function dibujar(doc, c, d, qr) {
  const { emisor, cliente, montos, igvPorcentaje } = d
  const centrado = (texto, tamano = 8, negrita = false) => {
    doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(tamano).text(texto, MARGEN, doc.y, { width: UTIL, align: 'center' })
  }
  const linea = () => {
    doc.moveDown(0.3)
    doc.moveTo(MARGEN, doc.y).lineTo(ANCHO - MARGEN, doc.y).dash(1, { space: 2 }).strokeColor('#666').stroke().undash()
    doc.moveDown(0.4)
  }
  const fila = (izq, der, negrita = false) => {
    const y = doc.y
    doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(8)
    doc.text(izq, MARGEN, y, { width: UTIL - 60, align: 'left' })
    const finIzquierda = doc.y // el nombre puede ocupar varias líneas
    doc.text(der, MARGEN + UTIL - 60, y, { width: 60, align: 'right' })
    doc.y = Math.max(finIzquierda, y + 10)
  }

  doc.fillColor('#000')
  doc.y = MARGEN
  const aviso = AVISO_MODO[c.modo]
  if (aviso) {
    const arriba = doc.y
    doc.rect(MARGEN, arriba, UTIL, 24).fillAndStroke('#fff3cd', '#c9a227')
    doc.fillColor('#664d03').font('Helvetica-Bold').fontSize(7).text(aviso, MARGEN + 4, arriba + 4, { width: UTIL - 8, align: 'center' })
    doc.fillColor('#000')
    doc.y = arriba + 24 + 8
  }
  centrado(emisor.nombreComercial || emisor.razonSocial, 11, true)
  if (emisor.nombreComercial && emisor.nombreComercial !== emisor.razonSocial) centrado(emisor.razonSocial, 7)
  centrado(`RUC ${emisor.ruc}`, 8, true)
  centrado(emisor.direccion, 7)
  doc.moveDown(0.5)
  centrado(NOMBRE_TIPO[c.tipo], 9, true)
  centrado(`${c.serie}-${String(c.numero).padStart(8, '0')}`, 10, true)
  if (c.estado === 'pendiente') centrado('Pendiente de validación en SUNAT', 7)
  linea()

  const etiqueta = (nombre, valor) => {
    doc.font('Helvetica-Bold').fontSize(8).text(`${nombre}: `, MARGEN, doc.y, { continued: true, width: UTIL })
    doc.font('Helvetica').text(valor || '-', { width: UTIL })
  }
  etiqueta('Fecha', formatoFecha(c.emitidoEn))
  etiqueta('Cliente', cliente.nombre)
  if (cliente.docTipo !== '0') etiqueta(TIPOS_DOC[cliente.docTipo] || 'Documento', cliente.docNumero)
  if (cliente.direccion) etiqueta('Dirección', cliente.direccion)
  etiqueta('Pago', 'Contado')
  linea()

  doc.font('Helvetica-Bold').fontSize(7.5)
  doc.text('CANT. DESCRIPCIÓN', MARGEN, doc.y, { width: UTIL - 60, continued: false })
  doc.text('IMPORTE', MARGEN + UTIL - 60, doc.y - 9, { width: 60, align: 'right' })
  doc.moveDown(0.2)
  for (const l of montos.lineas) {
    fila(`${l.cantidad} × ${l.nombre}`, soles(l.importe))
    if (l.cantidad > 1) {
      doc.font('Helvetica').fontSize(7).fillColor('#555').text(`    ${soles(l.precio)} c/u`, MARGEN, doc.y, { width: UTIL })
      doc.fillColor('#000')
    }
  }
  linea()
  fila('Op. gravada', soles(montos.gravada))
  fila(`IGV (${igvPorcentaje}%)`, soles(montos.igv))
  fila('TOTAL', soles(montos.total), true)
  doc.moveDown(0.3)
  doc.font('Helvetica').fontSize(7).text(numeroALetras(montos.total), MARGEN, doc.y, { width: UTIL })
  linea()

  if (qr) {
    const lado = 80
    doc.image(qr, (ANCHO - lado) / 2, doc.y, { width: lado, height: lado })
    doc.y += lado + 4
  }
  const tipoTexto = c.tipo === '01' ? 'factura' : 'boleta de venta'
  centrado(`Representación impresa de la ${tipoTexto} electrónica.`, 6.5)
  centrado('Consulta su validez en sunat.gob.pe', 6.5)
  if (c.resumen) centrado(`Resumen: ${c.resumen.slice(0, 28)}`, 6)
  centrado('¡Gracias por tu visita!', 7.5, true)
}

function generarPdf(c, d, qr, alto) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: [ANCHO, alto], margin: 0, info: { Title: `${c.serie}-${c.numero}` } })
    const trozos = []
    doc.on('data', (t) => trozos.push(t))
    doc.on('end', () => resolve({ buffer: Buffer.concat(trozos), alto: doc.y }))
    doc.on('error', reject)
    dibujar(doc, c, d, qr)
    doc.end()
  })
}

/** Devuelve el PDF (Buffer) de un comprobante guardado. */
async function pdfDeComprobante(c) {
  const d = JSON.parse(c.detalle)
  const { fecha } = fechaHoraLima(c.emitidoEn)
  const qr = await QRCode.toBuffer(
    textoQr({
      ruc: d.emisor.ruc,
      tipo: c.tipo,
      serie: c.serie,
      numero: c.numero,
      igv: c.igv,
      total: c.total,
      fecha,
      docTipo: c.docTipo,
      docNumero: c.docNumero,
    }),
    { margin: 0, width: 240, errorCorrectionLevel: 'M' },
  )
  const medida = await generarPdf(c, d, qr, 4000) // primera pasada: solo para medir
  const { buffer } = await generarPdf(c, d, qr, Math.ceil(medida.alto + MARGEN))
  return buffer
}

module.exports = { pdfDeComprobante }
