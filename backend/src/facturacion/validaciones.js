/**
 * VALIDACIONES DE LOS DATOS DEL CLIENTE PARA EL COMPROBANTE
 * Tipos de documento (catálogo 06 de SUNAT): 1 = DNI, 6 = RUC, 4 = carné de extranjería, 7 = pasaporte,
 * 0 = sin documento (solo boletas hasta el límite).
 */
const TIPOS_DOC = { 0: 'Sin documento', 1: 'DNI', 4: 'Carné de extranjería', 6: 'RUC', 7: 'Pasaporte' }

const esDni = (n) => /^\d{8}$/.test(n)

// El RUC tiene 11 dígitos, empieza con 10, 15, 17 o 20 y su último dígito se calcula con los anteriores (módulo 11).
function esRuc(n) {
  if (!/^\d{11}$/.test(n) || !['10', '15', '17', '20'].includes(n.slice(0, 2))) return false
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const suma = pesos.reduce((s, p, i) => s + p * Number(n[i]), 0)
  const resto = 11 - (suma % 11)
  const digito = resto === 10 ? 0 : resto === 11 ? 1 : resto
  return digito === Number(n[10])
}

const esCorreo = (c) => typeof c === 'string' && c.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)

const limpiar = (texto, max) => (typeof texto === 'string' ? texto.replace(/\s+/g, ' ').trim().slice(0, max) : '')

/**
 * Revisa y ordena los datos del cliente. Devuelve { datos } o { error } (texto para mostrar).
 *   pedido: { tipo: 'boleta' | 'factura', docTipo, docNumero, nombre, direccion, email }
 *   total:  importe del comprobante (con IGV), para saber si la boleta exige documento
 *   limite: monto máximo de una boleta sin documento (700)
 */
function revisarCliente(pedido, total, limite = 700) {
  const tipo = pedido?.tipo === 'factura' ? 'factura' : 'boleta'
  const docTipo = String(pedido?.docTipo ?? (tipo === 'factura' ? '6' : '0'))
  const docNumero = limpiar(pedido?.docNumero, 15).toUpperCase()
  const nombre = limpiar(pedido?.nombre, 150).toUpperCase()
  const direccion = limpiar(pedido?.direccion, 200).toUpperCase()
  const email = limpiar(pedido?.email, 100).toLowerCase()

  if (!(docTipo in TIPOS_DOC)) return { error: 'Tipo de documento no válido' }
  if (email && !esCorreo(email)) return { error: 'El correo no es válido' }

  if (tipo === 'factura') {
    if (docTipo !== '6') return { error: 'La factura necesita el RUC del cliente' }
  }
  if (docTipo === '0') {
    if (tipo === 'factura') return { error: 'La factura necesita el RUC del cliente' }
    if (total > limite) return { error: `Una boleta de más de S/ ${limite} necesita el documento del cliente` }
    return { datos: { tipo, docTipo: '0', docNumero: '-', nombre: 'CLIENTES VARIOS', direccion: '', email } }
  }

  if (docTipo === '1' && !esDni(docNumero)) return { error: 'El DNI debe tener 8 dígitos' }
  if (docTipo === '6' && !esRuc(docNumero)) return { error: 'El RUC no es válido: revisa los 11 dígitos' }
  if (docTipo === '4' && !/^[A-Z0-9]{9,12}$/.test(docNumero)) return { error: 'El carné de extranjería no es válido' }
  if (docTipo === '7' && !/^[A-Z0-9]{6,12}$/.test(docNumero)) return { error: 'El pasaporte no es válido' }
  if (nombre.length < 3) return { error: tipo === 'factura' ? 'Escribe la razón social' : 'Escribe el nombre del cliente' }

  return { datos: { tipo, docTipo, docNumero, nombre, direccion, email } }
}

module.exports = { TIPOS_DOC, esDni, esRuc, esCorreo, revisarCliente, limpiar }
