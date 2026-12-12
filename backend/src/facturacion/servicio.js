/**
 * SERVICIO DE FACTURACIÓN
 * Coordina todo el recorrido de un comprobante:
 *   cuenta cerrada → armar líneas y montos → número correlativo → XML → firma → SUNAT → CDR → entrega al cliente
 * Las funciones devuelven siempre un objeto { ok, ... } (no lanzan) para que los controladores respondan claro.
 */
const crypto = require('node:crypto')
const { Op, Transaction } = require('sequelize')
const { sequelize, Cuenta, Comprobante, SerieComprobante, Plato } = require('../models')
const { calcularCuenta } = require('../utils/cuentas')
const { leerConfig, errorDeConfiguracion } = require('./config')
const { revisarCliente } = require('./validaciones')
const { calcularMontos } = require('./montos')
const { construirXml, fechaHoraLima } = require('./ubl')
const { firmarXml } = require('./firma')
const { cargarCertificado } = require('./certificado')
const { enviarComprobante } = require('./sunat')

const ESTADOS_VIGENTES = ['pendiente', 'aceptado', 'simulado']
const enviando = new Set() // comprobantes que se están enviando ahora (evita enviar dos veces a la vez)

const CODIGO_TIPO = { boleta: '03', factura: '01' }
const NOMBRE_TIPO = { '03': 'Boleta de venta electrónica', '01': 'Factura electrónica' }

// Número completo tal como se imprime: B001-00000012
const numeroCompleto = (c) => `${c.serie}-${String(c.numero).padStart(8, '0')}`

// Datos que el cliente (o la caja) dejó guardados en la cuenta para su comprobante.
const datosPedidos = (cuenta) => ({
  tipo: cuenta.compTipo || 'boleta',
  docTipo: cuenta.compDocTipo ?? undefined,
  docNumero: cuenta.compDocNumero,
  nombre: cuenta.compNombre,
  direccion: cuenta.compDireccion,
  email: cuenta.compEmail,
})

// Lo consumido, agrupado por plato y precio: es lo que va en el detalle del comprobante.
async function lineasDeCuenta(totales, t) {
  const platos = await Plato.findAll({ attributes: ['id', 'nombre'], transaction: t })
  const lineas = {}
  for (const pedido of totales.pedidos.filter((p) => p.estado !== 'cancelado')) {
    for (const d of pedido.detalles) {
      const clave = `${d.platoId}-${d.precioUnitario}`
      lineas[clave] ??= {
        codigo: `P${d.platoId}`,
        nombre: platos.find((p) => p.id === d.platoId)?.nombre || 'Plato',
        cantidad: 0,
        precio: Number(d.precioUnitario),
      }
      lineas[clave].cantidad += d.cantidad
    }
  }
  return Object.values(lineas)
}

// Toma el siguiente número de la serie con la fila bloqueada: dos cierres a la vez nunca repiten número.
// En beta la numeración arranca en un punto al azar porque el RUC de prueba lo comparte todo el mundo
// y SUNAT rechaza números que ya se usaron.
async function tomarNumero(modo, tipo, serie, t) {
  const fila = await SerieComprobante.findOne({ where: { modo, tipo, serie }, transaction: t, lock: t.LOCK.UPDATE })
  const numero = fila.ultimoNumero + 1
  await fila.update({ ultimoNumero: numero }, { transaction: t })
  return numero
}

const emisorDe = (cfg) => ({
  ruc: cfg.ruc,
  razonSocial: cfg.razonSocial,
  nombreComercial: cfg.nombreComercial,
  direccion: cfg.direccion,
  ubigeo: cfg.ubigeo,
  distrito: cfg.distrito,
  provincia: cfg.provincia,
  departamento: cfg.departamento,
})

// Crea (una sola vez) las filas de las series, fuera de cualquier transacción: así dos cierres simultáneos
// no chocan al crearlas y, dentro de la transacción, solo se bloquea y se incrementa.
const seriesListas = new Set()
async function asegurarSeries(cfg) {
  for (const [tipo, serie] of [['03', cfg.serieBoleta], ['01', cfg.serieFactura]]) {
    const clave = `${cfg.modo}|${tipo}|${serie}`
    if (seriesListas.has(clave)) continue
    await SerieComprobante.findOrCreate({
      where: { modo: cfg.modo, tipo, serie },
      defaults: { ultimoNumero: cfg.modo === 'beta' ? Math.floor(Math.random() * 80000000) + 1000000 : 0 },
    }).catch(() => {}) // si otro proceso la creó al mismo tiempo, ya existe y basta
    seriesListas.add(clave)
  }
}

/**
 * Emite el comprobante de una cuenta cerrada (si ya tiene uno vigente, lo devuelve).
 * Resultado: { ok: true, comprobante, nuevo } o { ok: false, status, motivo, faltaDatos? }
 */
async function emitir(cuentaId, { empleadoId = null } = {}) {
  const cfg = leerConfig()
  const problema = errorDeConfiguracion(cfg)
  if (problema) return { ok: false, status: 503, motivo: problema }
  let certificado = null
  if (cfg.modo !== 'simulado') {
    try {
      certificado = cargarCertificado(cfg.certificado.ruta, cfg.certificado.clave)
    } catch (error) {
      return { ok: false, status: 503, motivo: error.message }
    }
  }

  await asegurarSeries(cfg)
  // READ COMMITTED: si dos cierres piden el número a la vez, el segundo espera su turno y lee el último valor
  // (con el nivel normal, MariaDB lo rechaza con "Record has changed since last read").
  const salida = await sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED }, async (t) => {
    const cuenta = await Cuenta.findByPk(cuentaId, { transaction: t, lock: t.LOCK.UPDATE })
    if (!cuenta) return { ok: false, status: 404, motivo: 'Cuenta no encontrada' }
    if (cuenta.estado !== 'cerrada') return { ok: false, status: 409, motivo: 'La cuenta debe estar cerrada para emitir su comprobante' }

    const vigente = await Comprobante.findOne({ where: { cuentaId, modo: cfg.modo, estado: ESTADOS_VIGENTES }, transaction: t })
    if (vigente) return { ok: true, comprobante: vigente, nuevo: false }

    const totales = await calcularCuenta(cuentaId, t)
    const lineas = await lineasDeCuenta(totales, t)
    if (!lineas.length || totales.consumido <= 0) return { ok: false, status: 409, motivo: 'La cuenta no tuvo consumo: no lleva comprobante' }
    const montos = calcularMontos(lineas, cfg.igvPorcentaje)

    const revision = revisarCliente(datosPedidos(cuenta), montos.total, cfg.limiteSinDocumento)
    if (revision.error) return { ok: false, status: 422, motivo: revision.error, faltaDatos: true }
    const cliente = revision.datos

    const tipo = CODIGO_TIPO[cliente.tipo]
    const serie = tipo === '01' ? cfg.serieFactura : cfg.serieBoleta
    // SUNAT no guarda los comprobantes que rechaza: si la cuenta tenía uno rechazado del mismo tipo,
    // se corrige y se envía con el MISMO número (así la numeración no queda con saltos).
    const rechazado = await Comprobante.findOne({
      where: { cuentaId, modo: cfg.modo, estado: 'rechazado' },
      order: [['id', 'DESC']],
      transaction: t,
    })
    let fila = null
    if (rechazado && rechazado.tipo === tipo && rechazado.serie === serie) fila = rechazado
    else if (rechazado) await rechazado.update({ estado: 'anulado' }, { transaction: t })
    const numero = fila ? fila.numero : await tomarNumero(cfg.modo, tipo, serie, t)

    const emitidoEn = new Date()
    const emisor = emisorDe(cfg)
    let xml = construirXml(emisor, { tipo, serie, numero: String(numero).padStart(8, '0'), emitidoEn, cliente, montos, igvPorcentaje: cfg.igvPorcentaje })
    let resumen
    if (certificado) ({ xml, resumen } = firmarXml(xml, certificado))
    else resumen = crypto.createHash('sha256').update(xml).digest('base64') // simulado: sin firma, solo una huella

    const datos = {
      cuentaId,
      tipo,
      serie,
      numero,
      docTipo: cliente.docTipo,
      docNumero: cliente.docNumero,
      clienteNombre: cliente.nombre,
      clienteDireccion: cliente.direccion || null,
      gravada: montos.gravada,
      igv: montos.igv,
      total: montos.total,
      emitidoEn,
      estado: cfg.modo === 'simulado' ? 'simulado' : 'pendiente',
      modo: cfg.modo,
      sunatCodigo: null,
      sunatMensaje: null,
      xml,
      cdr: null,
      resumen,
      detalle: JSON.stringify({ emisor, cliente, montos, igvPorcentaje: cfg.igvPorcentaje }),
      intentos: 0,
      proximoIntentoEn: null,
      emitidoPorId: empleadoId,
      correoDestino: cliente.email || null,
      correoPedidoEn: cliente.email ? emitidoEn : null,
      correoEnviadoEn: null,
      correoError: null,
    }
    const comprobante = fila ? await fila.update(datos, { transaction: t }) : await Comprobante.create(datos, { transaction: t })
    return { ok: true, comprobante, nuevo: true }
  })

  if (!salida.ok || !salida.nuevo) return salida
  // Ya con el comprobante guardado (COMMIT hecho) se envía a SUNAT; si falla, queda pendiente y se reintenta solo.
  if (salida.comprobante.estado === 'pendiente') await enviar(salida.comprobante.id)
  const comprobante = await Comprobante.findByPk(salida.comprobante.id)
  await despuesDeEmitir(comprobante)
  return { ok: true, comprobante, nuevo: true }
}

// Segundos de espera antes de volver a intentar, según los intentos fallidos (1 min, 2, 4… hasta 1 hora).
const esperaDeReintento = (intentos) => Math.min(60, 2 ** Math.max(0, intentos - 1)) * 60000

/**
 * Envía a SUNAT un comprobante pendiente y guarda la respuesta.
 * Resultado: { ok, estado, mensaje }
 */
async function enviar(comprobanteId) {
  if (enviando.has(comprobanteId)) return { ok: false, estado: 'pendiente', mensaje: 'Ya se está enviando' }
  enviando.add(comprobanteId)
  try {
    const c = await Comprobante.findByPk(comprobanteId)
    if (!c) return { ok: false, mensaje: 'Comprobante no encontrado' }
    if (c.estado !== 'pendiente') return { ok: c.estado === 'aceptado' || c.estado === 'simulado', estado: c.estado, mensaje: c.sunatMensaje }

    const cfg = leerConfig()
    // Un comprobante de prueba nunca se manda con la configuración de producción (ni al revés).
    if (c.modo !== cfg.modo) return { ok: false, estado: c.estado, mensaje: `Se emitió en modo ${c.modo} y ahora el sistema está en modo ${cfg.modo}` }
    const emisor = JSON.parse(c.detalle).emisor
    const r = await enviarComprobante({
      ruc: emisor.ruc,
      tipo: c.tipo,
      serie: c.serie,
      numero: String(c.numero).padStart(8, '0'),
      xmlFirmado: c.xml,
      url: cfg.urlSunat,
      usuario: cfg.sol.usuario,
      clave: cfg.sol.clave,
    })
    const intentos = c.intentos + 1
    const mensaje = [r.mensaje, ...(r.observaciones || [])].filter(Boolean).join(' · ').slice(0, 600)
    if (r.resultado === 'aceptado') {
      await c.update({ estado: 'aceptado', sunatCodigo: r.codigo, sunatMensaje: mensaje, cdr: r.cdrXml, intentos, proximoIntentoEn: null })
    } else if (r.resultado === 'rechazado') {
      await c.update({ estado: 'rechazado', sunatCodigo: r.codigo, sunatMensaje: mensaje, cdr: r.cdrXml || null, intentos, proximoIntentoEn: null })
    } else {
      await c.update({
        sunatCodigo: r.codigo,
        sunatMensaje: mensaje,
        intentos,
        proximoIntentoEn: intentos >= cfg.maxIntentos ? null : new Date(Date.now() + esperaDeReintento(intentos)),
      })
    }
    return { ok: r.resultado === 'aceptado', estado: c.estado, mensaje }
  } finally {
    enviando.delete(comprobanteId)
  }
}

// Cuando el comprobante ya es válido y el cliente dejó un correo, se le envía solo.
async function despuesDeEmitir(c) {
  if (!['aceptado', 'simulado'].includes(c.estado) || !c.correoDestino || c.correoEnviadoEn) return
  const { correoConfigurado, enviarPorCorreo } = require('./correo')
  if (correoConfigurado()) await enviarPorCorreo(c.id, c.correoDestino)
}

/**
 * Tareas periódicas (cada minuto, ver iniciarTareas):
 *   1. reintenta los comprobantes pendientes cuya espera ya pasó;
 *   2. emite los de las cuentas que cerraron hace más de "esperaMinutos" y aún no tienen comprobante.
 */
async function procesarPendientes() {
  const cfg = leerConfig()
  if (errorDeConfiguracion(cfg)) return { reintentados: 0, emitidos: 0 }
  const ahora = new Date()

  const pendientes = await Comprobante.findAll({
    where: {
      modo: cfg.modo,
      estado: 'pendiente',
      intentos: { [Op.lt]: cfg.maxIntentos },
      [Op.or]: [{ proximoIntentoEn: { [Op.lte]: ahora } }, { proximoIntentoEn: null, createdAt: { [Op.lte]: new Date(ahora - 120000) } }],
    },
    attributes: ['id'],
    limit: 20,
  })
  for (const p of pendientes) {
    const r = await enviar(p.id)
    if (r.estado === 'aceptado') await despuesDeEmitir(await Comprobante.findByPk(p.id))
  }

  // Cuentas cerradas que aún no tienen comprobante (el cierre no pudo emitir o se está esperando al cliente).
  const hasta = new Date(ahora - cfg.esperaMinutos * 60000)
  const desde = new Date(ahora - 6 * 3600000)
  const cerradas = await Cuenta.findAll({
    where: { estado: 'cerrada', cerradaEn: { [Op.between]: [desde, hasta] } },
    include: { model: Comprobante, required: false, where: { modo: cfg.modo, estado: [...ESTADOS_VIGENTES, 'rechazado'] }, attributes: ['id'] },
    attributes: ['id'],
    limit: 50,
  })
  let emitidos = 0
  for (const cuenta of cerradas.filter((c) => !c.Comprobantes.length).slice(0, 10)) {
    const r = await emitir(cuenta.id)
    if (r.ok && r.nuevo) emitidos++
  }
  return { reintentados: pendientes.length, emitidos }
}

let temporizador = null
function iniciarTareas() {
  if (temporizador) return
  temporizador = setInterval(() => {
    procesarPendientes().catch((e) => console.error('Facturación (tareas):', e.message))
  }, 60000)
  temporizador.unref()
}

// Se llama cuando una cuenta se cierra. Sin espera configurada se emite al instante; con espera,
// lo hace la tarea periódica pasado ese tiempo (así el cliente alcanza a pedir factura).
function avisarCierre(cuentaId, t) {
  const emitirSiCorresponde = () => {
    if (leerConfig().esperaMinutos > 0) return
    emitir(cuentaId).catch((e) => console.error('Facturación (cierre):', e.message))
  }
  if (t) t.afterCommit(emitirSiCorresponde)
  else emitirSiCorresponde()
}

// Nuevo código privado de la cuenta para que el cliente recupere su comprobante.
const nuevoCodigo = () => crypto.randomBytes(12).toString('hex')

async function asegurarCodigo(cuenta) {
  if (!cuenta.codigo) await cuenta.update({ codigo: nuevoCodigo() })
  return cuenta.codigo
}

module.exports = {
  emitir,
  enviar,
  procesarPendientes,
  iniciarTareas,
  avisarCierre,
  asegurarCodigo,
  numeroCompleto,
  datosPedidos,
  lineasDeCuenta,
  NOMBRE_TIPO,
  CODIGO_TIPO,
  ESTADOS_VIGENTES,
  fechaHoraLima,
}
