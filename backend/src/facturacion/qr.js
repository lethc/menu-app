/**
 * TEXTO DEL CÓDIGO QR DEL COMPROBANTE (formato que pide SUNAT):
 *   RUC | tipo | serie | número | IGV | total | fecha | tipo de documento del cliente | número de documento |
 */
function textoQr({ ruc, tipo, serie, numero, igv, total, fecha, docTipo, docNumero }) {
  return [ruc, tipo, serie, String(numero).padStart(8, '0'), Number(igv).toFixed(2), Number(total).toFixed(2), fecha, docTipo, docNumero, ''].join('|')
}

module.exports = { textoQr }
