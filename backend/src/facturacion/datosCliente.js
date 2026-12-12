/**
 * DATOS DEL CLIENTE PARA SU COMPROBANTE (guardados en la cuenta)
 * El cliente los escribe desde su celular o la caja los escribe por él. Se guardan en la cuenta mientras
 * está abierta (y un rato después de cerrar, si aún no se emitió el comprobante).
 */
const { revisarCliente } = require('./validaciones')

const pedidoDeCuenta = (cuenta) =>
  cuenta.compTipo
    ? {
        tipo: cuenta.compTipo,
        docTipo: cuenta.compDocTipo || '0',
        docNumero: cuenta.compDocNumero || '',
        nombre: cuenta.compNombre || '',
        direccion: cuenta.compDireccion || '',
        email: cuenta.compEmail || '',
      }
    : null

// Revisa y guarda lo que pidió el cliente. Devuelve { datos } o { error }.
async function guardarPedido(cuenta, entrada, totalActual, limite) {
  const revision = revisarCliente(entrada, totalActual, limite)
  if (revision.error) return revision
  const d = revision.datos
  const sinDatos = d.tipo === 'boleta' && d.docTipo === '0' // boleta a "Clientes varios"
  await cuenta.update({
    compTipo: d.tipo,
    compDocTipo: sinDatos ? null : d.docTipo,
    compDocNumero: sinDatos ? null : d.docNumero,
    compNombre: sinDatos ? null : d.nombre,
    compDireccion: d.direccion || null,
    compEmail: d.email || null,
  })
  return revision
}

const borrarPedido = (cuenta) =>
  cuenta.update({ compTipo: null, compDocTipo: null, compDocNumero: null, compNombre: null, compDireccion: null, compEmail: null })

module.exports = { pedidoDeCuenta, guardarPedido, borrarPedido }
