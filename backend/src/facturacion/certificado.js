/**
 * CERTIFICADO DIGITAL
 * SUNAT exige que cada comprobante vaya firmado con el certificado digital del emisor (archivo .pfx / .p12).
 *   - Producción: el restaurante usa su certificado (SUNAT entrega uno gratis, el "Certificado Digital
 *     Tributario", o se compra a una entidad certificadora). Se guarda en backend/certs/ (carpeta ignorada por git).
 *   - Pruebas (beta): SUNAT acepta cualquier certificado, así que se genera uno propio con
 *     `npm run facturacion:certificado-prueba`.
 * La clave privada NUNCA se sube al repositorio ni se muestra en pantalla.
 */
const fs = require('node:fs')
const path = require('node:path')
const forge = require('node-forge')

// Lee un .pfx y devuelve lo necesario para firmar. Lanza un Error con un mensaje claro si algo falla.
function cargarCertificado(ruta, clave) {
  let archivo
  try {
    archivo = fs.readFileSync(ruta)
  } catch {
    throw new Error(`No se encontró el certificado digital (${path.basename(ruta)}). Revisa CERTIFICADO_RUTA.`)
  }
  let p12
  try {
    p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(archivo.toString('binary')), clave)
  } catch {
    throw new Error('No se pudo abrir el certificado digital: la clave es incorrecta o el archivo no es válido.')
  }
  const llaves = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag]
    || p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag]
  const certificados = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag]
  if (!llaves?.length || !certificados?.length) throw new Error('El certificado digital no contiene la clave privada o el certificado.')

  const certificado = certificados[0].cert
  const vence = certificado.validity.notAfter
  if (vence < new Date()) throw new Error(`El certificado digital venció el ${vence.toISOString().slice(0, 10)}. Hay que renovarlo.`)
  return {
    clavePrivadaPem: forge.pki.privateKeyToPem(llaves[0].key),
    certificadoPem: forge.pki.certificateToPem(certificado),
    vence,
    sujeto: certificado.subject.getField('CN')?.value || '',
  }
}

// Genera un certificado de PRUEBA (autofirmado) y lo guarda como .pfx. Solo sirve para el ambiente beta de SUNAT.
function generarCertificadoPrueba(ruta, clave, nombre = 'RESTAURANTE DE PRUEBA S.A.C.') {
  const llaves = forge.pki.rsa.generateKeyPair({ bits: 2048 })
  const cert = forge.pki.createCertificate()
  cert.publicKey = llaves.publicKey
  cert.serialNumber = '01' + forge.util.bytesToHex(forge.random.getBytesSync(8))
  cert.validity.notBefore = new Date(Date.now() - 86400000)
  cert.validity.notAfter = new Date(Date.now() + 2 * 365 * 86400000)
  const atributos = [
    { name: 'commonName', value: nombre },
    { name: 'countryName', value: 'PE' },
    { name: 'organizationName', value: nombre },
  ]
  cert.setSubject(atributos)
  cert.setIssuer(atributos)
  cert.setExtensions([
    { name: 'basicConstraints', cA: false },
    { name: 'keyUsage', digitalSignature: true, nonRepudiation: true },
  ])
  cert.sign(llaves.privateKey, forge.md.sha256.create())
  const p12 = forge.pkcs12.toPkcs12Asn1(llaves.privateKey, [cert], clave, { algorithm: '3des' })
  fs.mkdirSync(path.dirname(ruta), { recursive: true })
  fs.writeFileSync(ruta, Buffer.from(forge.asn1.toDer(p12).getBytes(), 'binary'), { mode: 0o600 })
  return ruta
}

module.exports = { cargarCertificado, generarCertificadoPrueba }
