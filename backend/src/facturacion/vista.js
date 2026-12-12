/**
 * LO QUE SE MUESTRA DEL COMPROBANTE
 * Funciones que arman las respuestas de la API (cliente y personal) sin exponer el XML ni datos internos.
 */
const { Comprobante } = require('../models')
const { leerConfig } = require('./config')
const { correoConfigurado } = require('./correo')
const { numeroCompleto, NOMBRE_TIPO } = require('./servicio')

// El comprobante más reciente de la cuenta (el vigente, o el rechazado si no hay otro).
async function comprobanteDeCuenta(cuentaId) {
  const todos = await Comprobante.findAll({
    where: { cuentaId },
    attributes: { exclude: ['xml', 'cdr', 'detalle'] },
    order: [['id', 'DESC']],
  })
  return todos.find((c) => c.estado !== 'anulado' && c.estado !== 'rechazado') || todos.find((c) => c.estado === 'rechazado') || null
}

// Datos del comprobante para el cliente (nada técnico).
function paraCliente(c) {
  if (!c) return null
  return {
    estado: c.estado === 'rechazado' ? 'en_revision' : c.estado, // el cliente no necesita ver errores de SUNAT
    tipo: c.tipo === '01' ? 'Factura electrónica' : 'Boleta de venta electrónica',
    tipoCodigo: c.tipo,
    numero: numeroCompleto(c),
    total: Number(c.total),
    emitidoEn: c.emitidoEn,
    cliente: c.clienteNombre,
    esPrueba: c.modo !== 'produccion',
    correoDestino: c.correoDestino || null,
    correoEnviado: Boolean(c.correoEnviadoEn),
  }
}

// Datos del comprobante para la caja y el admin.
function paraPersonal(c) {
  return {
    id: c.id,
    cuentaId: c.cuentaId,
    tipo: c.tipo,
    tipoNombre: NOMBRE_TIPO[c.tipo],
    numero: numeroCompleto(c),
    estado: c.estado,
    modo: c.modo,
    docTipo: c.docTipo,
    docNumero: c.docNumero,
    cliente: c.clienteNombre,
    total: Number(c.total),
    igv: Number(c.igv),
    emitidoEn: c.emitidoEn,
    sunatCodigo: c.sunatCodigo,
    sunatMensaje: c.sunatMensaje,
    intentos: c.intentos,
    proximoIntentoEn: c.proximoIntentoEn,
    correoDestino: c.correoDestino,
    correoEnviadoEn: c.correoEnviadoEn,
    correoError: c.correoError,
  }
}

// Reglas que el cliente necesita conocer para llenar sus datos.
const reglasParaCliente = () => ({
  limiteSinDocumento: leerConfig().limiteSinDocumento,
  esPrueba: leerConfig().modo !== 'produccion',
  puedeCorreo: correoConfigurado(),
})

module.exports = { comprobanteDeCuenta, paraCliente, paraPersonal, reglasParaCliente }
