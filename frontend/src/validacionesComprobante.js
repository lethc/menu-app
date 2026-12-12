/**
 * VALIDACIONES DEL COMPROBANTE (en el navegador)
 * Son las mismas reglas que revisa el backend: aquí sirven para avisar al instante, allá para que nadie las salte.
 */
import * as Yup from 'yup'

// El RUC tiene 11 dígitos, empieza con 10, 15, 17 o 20 y su último dígito sale de una cuenta con los anteriores (módulo 11).
export function esRuc(numero) {
  if (!/^\d{11}$/.test(numero) || !['10', '15', '17', '20'].includes(numero.slice(0, 2))) return false
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const suma = pesos.reduce((s, p, i) => s + p * Number(numero[i]), 0)
  const resto = 11 - (suma % 11)
  const digito = resto === 10 ? 0 : resto === 11 ? 1 : resto
  return digito === Number(numero[10])
}

export const DOCUMENTOS_PERSONA = [
  ['1', 'DNI'],
  ['4', 'Carné de extranjería'],
  ['7', 'Pasaporte'],
]

// Lo que se pide en el formulario: "varios" (boleta sin datos), "dni" (boleta con documento) o "factura".
export function valoresIniciales(pedido) {
  if (!pedido) return { opcion: 'varios', docTipo: '1', docNumero: '', nombre: '', direccion: '', email: '' }
  const opcion = pedido.tipo === 'factura' ? 'factura' : pedido.docTipo !== '0' ? 'dni' : 'varios'
  return {
    opcion,
    docTipo: opcion === 'factura' ? '1' : pedido.docTipo !== '0' ? pedido.docTipo : '1',
    docNumero: pedido.docNumero || '',
    nombre: pedido.nombre || '',
    direccion: pedido.direccion || '',
    email: pedido.email || '',
  }
}

// Convierte lo escrito en el formulario en lo que espera la API.
export function aPeticion(v) {
  const email = v.email.trim()
  if (v.opcion === 'varios') return { tipo: 'boleta', docTipo: '0', email }
  if (v.opcion === 'dni') return { tipo: 'boleta', docTipo: v.docTipo, docNumero: v.docNumero.trim(), nombre: v.nombre, email }
  return { tipo: 'factura', docTipo: '6', docNumero: v.docNumero.trim(), nombre: v.nombre, direccion: v.direccion, email }
}

// "consumido" y "limite" sirven para pedir el DNI cuando la boleta pasa de S/ 700.
export function esquemaComprobante(consumido, limite) {
  return Yup.object({
    opcion: Yup.string()
      .oneOf(['varios', 'dni', 'factura'])
      .test('limite', `Con más de S/ ${limite} la boleta necesita el documento del cliente`, (v) => v !== 'varios' || consumido <= limite),
    docNumero: Yup.string().when(['opcion', 'docTipo'], ([opcion, docTipo], esquema) => {
      if (opcion === 'factura') return esquema.test('ruc', 'El RUC no es válido: revisa los 11 dígitos', (n) => esRuc((n || '').trim()))
      if (opcion !== 'dni') return esquema
      if (docTipo === '1') return esquema.matches(/^\d{8}$/, 'El DNI tiene 8 dígitos')
      return esquema.matches(/^[A-Za-z0-9]{6,12}$/, 'Documento no válido')
    }),
    nombre: Yup.string().when('opcion', ([opcion], esquema) =>
      opcion === 'varios' ? esquema : esquema.trim().min(3, opcion === 'factura' ? 'Escribe la razón social' : 'Escribe tu nombre').required('Obligatorio'),
    ),
    direccion: Yup.string().max(200, 'Muy largo'),
    email: Yup.string().trim().max(100, 'Muy largo').email('El correo no es válido'),
  })
}
