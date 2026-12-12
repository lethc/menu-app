/**
 * FIRMA DIGITAL DEL XML (XMLDSig)
 * SUNAT exige la firma "envuelta" dentro del propio XML, en <ext:ExtensionContent>, con una referencia
 * al documento completo. Devuelve el XML firmado y el resumen (DigestValue), que también va en el QR.
 */
const { SignedXml } = require('xml-crypto')

const ALGORITMOS = {
  firma: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
  resumen: 'http://www.w3.org/2001/04/xmlenc#sha256',
  canonizacion: 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315',
}

function firmarXml(xml, { clavePrivadaPem, certificadoPem }, algoritmos = ALGORITMOS) {
  const firma = new SignedXml({
    privateKey: clavePrivadaPem,
    publicCert: certificadoPem,
    signatureAlgorithm: algoritmos.firma,
    canonicalizationAlgorithm: algoritmos.canonizacion,
  })
  firma.addReference({
    xpath: '/*',
    isEmptyUri: true, // URI="": firma todo el documento sin agregarle atributos (el esquema de SUNAT no los admite)
    transforms: ['http://www.w3.org/2000/09/xmldsig#enveloped-signature'],
    digestAlgorithm: algoritmos.resumen,
  })
  firma.computeSignature(xml, {
    prefix: 'ds',
    attrs: { Id: 'SignatureSP' },
    location: { reference: "//*[local-name(.)='ExtensionContent']", action: 'append' },
  })
  const firmado = firma.getSignedXml()
  const resumen = /<ds:DigestValue>([^<]+)<\/ds:DigestValue>/.exec(firmado)?.[1] || ''
  return { xml: firmado, resumen }
}

module.exports = { firmarXml, ALGORITMOS }
