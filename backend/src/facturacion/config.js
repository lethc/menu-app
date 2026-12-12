/**
 * CONFIGURACIÓN DE LA FACTURACIÓN ELECTRÓNICA
 * Se lee del .env en cada uso (no al arrancar) para que un cambio se note sin reiniciar nada más.
 *
 * Modos (FACTURACION_MODO):
 *   simulado   → (predeterminado) arma el comprobante pero NO lo envía a SUNAT. Los PDF dicen
 *                "sin valor tributario". Sirve para probar el flujo sin RUC ni certificado.
 *   beta       → firma y envía al ambiente de PRUEBAS de SUNAT con el RUC de prueba 20000000001.
 *                Los comprobantes son válidos para SUNAT beta, pero no tienen valor real.
 *   produccion → firma y envía a SUNAT de verdad. Necesita el RUC del restaurante, su usuario SOL
 *                secundario y un certificado digital propio.
 */
const path = require('node:path')
const restaurante = require('../config/restaurante')

const BACKEND = path.resolve(__dirname, '..', '..')

const URL_SUNAT = {
  beta: 'https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService',
  produccion: 'https://e-factura.sunat.gob.pe/ol-ti-itcpfegem/billService',
}

function leerConfig() {
  const e = process.env
  const modo = ['simulado', 'beta', 'produccion'].includes(e.FACTURACION_MODO) ? e.FACTURACION_MODO : 'simulado'
  const esPrueba = modo !== 'produccion'

  return {
    modo,
    // Datos del emisor (el restaurante). En pruebas se usa el RUC de prueba que SUNAT publica.
    ruc: e.EMISOR_RUC?.trim() || (esPrueba ? '20000000001' : ''),
    razonSocial: e.EMISOR_RAZON_SOCIAL?.trim() || (esPrueba ? 'RESTAURANTE DE PRUEBA S.A.C.' : ''),
    nombreComercial: e.EMISOR_NOMBRE_COMERCIAL?.trim() || restaurante.nombre,
    direccion: e.EMISOR_DIRECCION?.trim() || (esPrueba ? 'AV. DE PRUEBA 123' : ''),
    ubigeo: e.EMISOR_UBIGEO?.trim() || '150101', // 150101 = Lima, Lima, Lima
    distrito: e.EMISOR_DISTRITO?.trim() || 'LIMA',
    provincia: e.EMISOR_PROVINCIA?.trim() || 'LIMA',
    departamento: e.EMISOR_DEPARTAMENTO?.trim() || 'LIMA',
    serieBoleta: e.SERIE_BOLETA?.trim() || 'B001',
    serieFactura: e.SERIE_FACTURA?.trim() || 'F001',
    // Los precios de la carta ya incluyen IGV. Confirma la tasa con tu contador (algunos restaurantes
    // MYPE tienen tasa reducida): se cambia aquí sin tocar el código.
    igvPorcentaje: Number(e.IGV_PORCENTAJE) > 0 ? Number(e.IGV_PORCENTAJE) : 18,
    certificado: {
      ruta: path.resolve(BACKEND, e.CERTIFICADO_RUTA?.trim() || 'certs/prueba.pfx'),
      clave: e.CERTIFICADO_CLAVE ?? (esPrueba ? 'prueba1234' : ''),
    },
    // Usuario SOL secundario. En beta SUNAT publica uno de prueba; en producción es el del restaurante.
    sol: {
      usuario: e.SUNAT_USUARIO_SOL?.trim() || (esPrueba ? 'MODDATOS' : ''),
      clave: e.SUNAT_CLAVE_SOL ?? (esPrueba ? 'moddatos' : ''),
    },
    urlSunat: e.SUNAT_URL?.trim() || URL_SUNAT[esPrueba ? 'beta' : 'produccion'],
    // Un comprobante que falla por red se reintenta hasta este número de veces.
    maxIntentos: Number(e.FACTURACION_MAX_INTENTOS) > 0 ? Number(e.FACTURACION_MAX_INTENTOS) : 20,
    // Boleta a "Clientes varios" hasta este monto (con IGV). Por encima SUNAT exige DNI del cliente.
    limiteSinDocumento: 700,
    // Después de cerrar la mesa se espera este tiempo antes de emitir solo, por si el cliente quiere
    // pedir factura o dar su DNI (una boleta ya aceptada por SUNAT no se puede cambiar sin una nota de crédito).
    esperaMinutos: e.FACTURACION_ESPERA_MINUTOS !== undefined && e.FACTURACION_ESPERA_MINUTOS !== '' && Number(e.FACTURACION_ESPERA_MINUTOS) >= 0
      ? Number(e.FACTURACION_ESPERA_MINUTOS)
      : 5,
  }
}

// Devuelve el problema de configuración (texto) o null si todo está listo para emitir en ese modo.
function errorDeConfiguracion(cfg) {
  if (cfg.modo === 'simulado') return null
  if (!/^\d{11}$/.test(cfg.ruc)) return 'Falta el RUC del emisor (EMISOR_RUC)'
  if (cfg.modo === 'produccion') {
    if (!cfg.razonSocial || !cfg.direccion) return 'Faltan la razón social y la dirección del emisor'
    if (!cfg.sol.usuario || !cfg.sol.clave) return 'Faltan el usuario y la clave SOL secundarios (SUNAT_USUARIO_SOL, SUNAT_CLAVE_SOL)'
  }
  return null
}

module.exports = { leerConfig, errorDeConfiguracion, BACKEND }
