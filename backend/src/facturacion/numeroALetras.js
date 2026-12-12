/**
 * Importe en letras para la leyenda obligatoria del comprobante:
 *   118 → "SON: CIENTO DIECIOCHO CON 00/100 SOLES"
 */
const UNIDADES = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE',
  'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIUNO', 'VEINTIDÓS', 'VEINTITRÉS',
  'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE']
const DECENAS = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA']
const CENTENAS = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS']

function menorQueMil(n) {
  if (n === 100) return 'CIEN'
  const c = Math.floor(n / 100)
  const r = n % 100
  const partes = []
  if (c) partes.push(CENTENAS[c])
  if (r < 30) {
    if (r) partes.push(UNIDADES[r])
  } else {
    const d = Math.floor(r / 10)
    const u = r % 10
    partes.push(u ? `${DECENAS[d]} Y ${UNIDADES[u]}` : DECENAS[d])
  }
  return partes.join(' ')
}

// "uno" antes de "mil" se dice "un" (veintiún mil, treinta y un mil).
const aApocopada = (texto) => texto.replace(/VEINTIUNO$/, 'VEINTIÚN').replace(/UNO$/, 'UN')

function entero(n) {
  if (n === 0) return 'CERO'
  const millones = Math.floor(n / 1000000)
  const miles = Math.floor((n % 1000000) / 1000)
  const resto = n % 1000
  const partes = []
  if (millones) partes.push(millones === 1 ? 'UN MILLÓN' : `${entero(millones)} MILLONES`)
  if (miles) partes.push(miles === 1 ? 'MIL' : `${aApocopada(menorQueMil(miles))} MIL`)
  if (resto) partes.push(menorQueMil(resto))
  return partes.join(' ')
}

function numeroALetras(importe) {
  const centimos = Math.round(Number(importe) * 100)
  const soles = Math.floor(centimos / 100)
  const resto = String(centimos % 100).padStart(2, '0')
  return `SON: ${entero(soles)} CON ${resto}/100 SOLES`
}

module.exports = numeroALetras
