/**
 * CONEXIÓN CON SUNAT (servicio web billService)
 * Envía el comprobante firmado (dentro de un .zip) y lee la respuesta de SUNAT:
 *   - aceptado   → llega un CDR (Constancia de Recepción) con código 0.
 *   - rechazado  → SUNAT devuelve un error con un código de 2000 a 3999: el comprobante tiene un problema
 *                  y hay que corregirlo (no sirve reintentar igual).
 *   - reintentar → no se pudo hablar con SUNAT (red, servicio caído, error 0100…): se intenta de nuevo luego.
 */
const AdmZip = require('adm-zip')

const NS_SOAP = 'http://schemas.xmlsoap.org/soap/envelope/'

// Errores de SUNAT que significan "inténtalo más tarde", no "el comprobante está mal".
const CODIGOS_TEMPORALES = new Set(['0100', '0109', '0130', '0131', '0132', '0133', '0134', '0135', '0136', '0137', '0138', '0139', '0140'])

const nombreBase = (ruc, tipo, serie, numero) => `${ruc}-${tipo}-${serie}-${numero}`

function empaquetar(nombre, xml) {
  const zip = new AdmZip()
  zip.addFile(`${nombre}.xml`, Buffer.from(xml, 'utf8'))
  return zip.toBuffer()
}

const escXml = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function sobreSoap({ usuario, clave, nombreZip, zipBase64 }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="${NS_SOAP}" xmlns:ser="http://service.sunat.gob.pe" xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">
  <soapenv:Header>
    <wsse:Security>
      <wsse:UsernameToken>
        <wsse:Username>${escXml(usuario)}</wsse:Username>
        <wsse:Password>${escXml(clave)}</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  </soapenv:Header>
  <soapenv:Body>
    <ser:sendBill>
      <fileName>${escXml(nombreZip)}</fileName>
      <contentFile>${zipBase64}</contentFile>
    </ser:sendBill>
  </soapenv:Body>
</soapenv:Envelope>`
}

// Lee el CDR (un .zip con un XML) y devuelve su código, descripción y observaciones.
function leerCdr(base64) {
  const zip = new AdmZip(Buffer.from(base64, 'base64'))
  const entrada = zip.getEntries().find((e) => e.entryName.toLowerCase().endsWith('.xml') && !e.isDirectory)
  if (!entrada) return null
  const xml = entrada.getData().toString('utf8')
  const tomar = (etiqueta) => new RegExp(`<cbc:${etiqueta}[^>]*>([^<]*)</cbc:${etiqueta}>`).exec(xml)?.[1]?.trim()
  const notas = [...xml.matchAll(/<cbc:Note[^>]*>([^<]*)<\/cbc:Note>/g)].map((n) => n[1].trim()).filter(Boolean)
  return { xml, codigo: tomar('ResponseCode') ?? '', descripcion: tomar('Description') ?? '', observaciones: notas }
}

/**
 * Envía un comprobante. Devuelve siempre un objeto, nunca lanza:
 *   { resultado: 'aceptado' | 'rechazado' | 'reintentar', codigo, mensaje, cdrXml?, observaciones? }
 */
async function enviarComprobante({ ruc, tipo, serie, numero, xmlFirmado, url, usuario, clave }) {
  const nombre = nombreBase(ruc, tipo, serie, numero)
  const sobre = sobreSoap({
    usuario: `${ruc}${usuario}`,
    clave,
    nombreZip: `${nombre}.zip`,
    zipBase64: empaquetar(nombre, xmlFirmado).toString('base64'),
  })

  let respuesta
  let texto
  try {
    respuesta = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=UTF-8', SOAPAction: '' },
      body: sobre,
      signal: AbortSignal.timeout(30000),
    })
    texto = await respuesta.text()
  } catch (error) {
    const motivo = error.name === 'TimeoutError' ? 'SUNAT tardó demasiado en responder' : 'No hay conexión con SUNAT'
    return { resultado: 'reintentar', codigo: 'RED', mensaje: motivo }
  }

  const contenido = /<applicationResponse>([^<]+)<\/applicationResponse>/.exec(texto)?.[1]
  if (contenido) {
    const cdr = leerCdr(contenido)
    if (!cdr) return { resultado: 'reintentar', codigo: 'CDR', mensaje: 'SUNAT respondió, pero no se pudo leer la constancia (CDR)' }
    const codigo = cdr.codigo
    // Código 0 = aceptado (puede traer observaciones, que no impiden la validez). Otros códigos de CDR = rechazado.
    return codigo === '0'
      ? { resultado: 'aceptado', codigo, mensaje: cdr.descripcion, cdrXml: cdr.xml, observaciones: cdr.observaciones }
      : { resultado: 'rechazado', codigo, mensaje: cdr.descripcion, cdrXml: cdr.xml }
  }

  // Sin CDR: SUNAT respondió con un error (SOAP Fault). Su código viene en el faultcode, ej. "soap-env:Client.2335".
  const faultcode = /<faultcode>([^<]*)<\/faultcode>/.exec(texto)?.[1] ?? ''
  const mensaje = (/<faultstring>([^<]*)<\/faultstring>/.exec(texto)?.[1] ?? '').trim()
  const codigo = /(\d{4})\s*$/.exec(faultcode)?.[1] ?? ''
  if (faultcode || mensaje) {
    const temporal = CODIGOS_TEMPORALES.has(codigo) || faultcode.includes('Server')
    return { resultado: temporal ? 'reintentar' : 'rechazado', codigo: codigo || faultcode, mensaje: mensaje || 'SUNAT rechazó el comprobante' }
  }
  // 401: SUNAT no aceptó el usuario SOL o limitó las conexiones seguidas (pasa si se envían muchos juntos).
  if (respuesta.status === 401) return { resultado: 'reintentar', codigo: '401', mensaje: 'SUNAT no aceptó el usuario SOL o limitó las conexiones; se reintentará' }
  if (respuesta.status >= 500) return { resultado: 'reintentar', codigo: String(respuesta.status), mensaje: 'SUNAT no está disponible por ahora' }
  return { resultado: 'reintentar', codigo: String(respuesta.status), mensaje: 'Respuesta inesperada de SUNAT' }
}

module.exports = { enviarComprobante, nombreBase, empaquetar, leerCdr }
