/**
 * CONTROLADOR DE CUENTAS Y PAGOS (PERSONAL)
 * Es el corazón de la solución contra los clientes que se van sin pagar:
 *   - La caja ve TODAS las cuentas abiertas con su saldo; el mozo, las de su piso.
 *   - Se confirman o rechazan los pagos que avisa el cliente (Yape, Plin, efectivo, tarjeta).
 *   - El personal registra cobros directos (por ejemplo, efectivo en caja).
 *   - Una mesa solo se cierra cuando no debe nada.
 *   - Si los clientes se van sin pagar, la caja o el admin lo registran como "fuga"
 *     con el monto perdido y quién lo registró (para el reporte de pérdidas).
 */
const { sequelize, Cuenta, Mesa, Piso, Pago, Llamada } = require('../models')
const { pedidoDeCuenta } = require('../facturacion/datosCliente')
const { calcularCuenta, motivoParaNoCerrar, cerrarSiCorresponde, avisarCierre, redondear } = require('../utils/cuentas')

// Busca una cuenta abierta con su mesa y revisa que el empleado pueda tocarla.
// Devuelve { cuenta } o { error, status } para responder con el código adecuado.
// Si se pasa una transacción "t", la fila de la cuenta se bloquea (FOR UPDATE) hasta terminar,
// para que dos personas no cobren ni cierren la misma cuenta al mismo tiempo.
async function buscarCuentaPermitida(id, empleado, t) {
  const cuenta = await Cuenta.findByPk(id, { include: Mesa, transaction: t, lock: t ? t.LOCK.UPDATE : undefined })
  if (!cuenta) return { status: 404, error: 'Cuenta no encontrada' }
  if (cuenta.estado !== 'abierta') return { status: 409, error: 'Esta cuenta ya está cerrada' }
  if (empleado.rol === 'mozo' && cuenta.Mesa.pisoId !== empleado.pisoId) {
    return { status: 403, error: 'Esta mesa es de otro piso' }
  }
  return { cuenta }
}

// GET /api/cuentas → cuentas abiertas con sus totales (el mozo solo ve su piso)
async function listarAbiertas(req, res) {
  const { rol, pisoId } = req.empleado
  const cuentas = await Cuenta.findAll({
    where: { estado: 'abierta' },
    include: {
      model: Mesa,
      attributes: ['id', 'numero', 'pisoId'],
      where: rol === 'mozo' ? { pisoId } : undefined,
      include: { model: Piso, attributes: ['nombre'] },
    },
    order: [[Mesa, 'numero', 'ASC']],
  })

  // Mesas que pidieron la cuenta y nadie las atendió todavía.
  const llamadasCuenta = await Llamada.findAll({
    where: { motivo: 'cuenta', estado: ['pendiente', 'en_camino'] },
    attributes: ['mesaId'],
  })
  const pidieronCuenta = new Set(llamadasCuenta.map((l) => l.mesaId))

  // Por cada cuenta se calculan sus totales. Promise.all ejecuta los cálculos en paralelo.
  const resultado = await Promise.all(
    cuentas.map(async (cuenta) => {
      const totales = await calcularCuenta(cuenta.id)
      return {
        id: cuenta.id,
        verificada: cuenta.verificada,
        abiertaEn: cuenta.createdAt,
        mesa: { id: cuenta.Mesa.id, numero: cuenta.Mesa.numero, piso: cuenta.Mesa.Piso.nombre },
        consumido: totales.consumido,
        pagado: totales.pagado,
        porConfirmar: totales.porConfirmar,
        saldo: totales.saldo,
        pedidosEnCurso: totales.pedidosEnCurso,
        ultimaEntrega: totales.ultimaEntrega,
        pidioCuenta: pidieronCuenta.has(cuenta.Mesa.id),
        // Lo que el cliente pidió para su comprobante. El mozo solo ve si pidió factura: el DNI o RUC es de la caja.
        comprobante: cuenta.compTipo
          ? rol === 'mozo'
            ? { tipo: cuenta.compTipo }
            : pedidoDeCuenta(cuenta)
          : null,
        pagosPorConfirmar: totales.pagos
          .filter((p) => p.estado === 'pendiente')
          .map((p) => ({ id: p.id, monto: p.monto, metodo: p.metodo, createdAt: p.createdAt })),
      }
    }),
  )
  res.json(resultado)
}

// PATCH /api/cuentas/pagos/:pagoId   Body: { estado: "confirmado" | "rechazado" }
// El personal revisa la notificación de Yape/Plin EN EL CELULAR DEL NEGOCIO (nunca una captura
// de pantalla del cliente) o recibe el efectivo, y confirma. "Rechazado" = el dinero no llegó.
async function revisarPago(req, res) {
  const { estado } = req.body
  if (!['confirmado', 'rechazado'].includes(estado)) {
    return res.status(400).json({ mensaje: 'Estado no válido' })
  }

  const respuesta = await sequelize.transaction(async (t) => {
    const pago = await Pago.findByPk(req.params.pagoId, { transaction: t })
    if (!pago) return { status: 404, error: 'Pago no encontrado' }

    const { cuenta, error, status } = await buscarCuentaPermitida(pago.cuentaId, req.empleado, t)
    if (error) return { status, error }
    if (pago.estado !== 'pendiente') return { status: 409, error: 'Este pago ya fue revisado' }

    await pago.update({ estado, confirmadoPorId: req.empleado.id, confirmadoEn: new Date() }, { transaction: t })
    // Si con este pago la mesa quedó saldada y ya recibió todo, la cuenta se cierra sola.
    const cerrada = estado === 'confirmado' && (await cerrarSiCorresponde(cuenta, req.empleado.id, t))
    return { body: { id: pago.id, estado, cuentaCerrada: cerrada } }
  })

  // La transacción devuelve un objeto con "error" o con "body". Se responde fuera de ella
  // para que el COMMIT ya se haya hecho antes de contestar al navegador.
  if (respuesta.error) return res.status(respuesta.status).json({ mensaje: respuesta.error })
  res.json(respuesta.body)
}

// POST /api/cuentas/:id/pagos   Body: { monto, metodo }
// El personal cobra directamente (por ejemplo, efectivo en caja): queda confirmado al instante.
async function registrarPago(req, res) {
  const monto = redondear(Number(req.body.monto))
  const { metodo } = req.body
  if (!['yape', 'plin', 'efectivo', 'tarjeta'].includes(metodo)) {
    return res.status(400).json({ mensaje: 'Medio de pago no válido' })
  }
  if (!(monto > 0)) return res.status(400).json({ mensaje: 'El monto debe ser mayor que 0' })

  const respuesta = await sequelize.transaction(async (t) => {
    const { cuenta, error, status } = await buscarCuentaPermitida(req.params.id, req.empleado, t)
    if (error) return { status, error }

    const totales = await calcularCuenta(cuenta.id, t)
    const disponible = redondear(totales.saldo - totales.porConfirmar)
    if (monto > disponible) {
      return { status: 409, error: `El monto máximo a cobrar es S/ ${disponible.toFixed(2)}` }
    }

    const pago = await Pago.create(
      {
        cuentaId: cuenta.id,
        monto,
        metodo,
        origen: 'personal',
        estado: 'confirmado',
        confirmadoPorId: req.empleado.id,
        confirmadoEn: new Date(),
      },
      { transaction: t },
    )
    const cerrada = await cerrarSiCorresponde(cuenta, req.empleado.id, t)
    return { body: { id: pago.id, cuentaCerrada: cerrada } }
  })

  if (respuesta.error) return res.status(respuesta.status).json({ mensaje: respuesta.error })
  res.status(201).json(respuesta.body)
}

// POST /api/cuentas/:id/cerrar → libera la mesa. Solo si no debe nada y no hay nada pendiente.
// También sirve para cerrar cuentas sin consumo (por ejemplo, después de rechazar una broma).
async function cerrar(req, res) {
  const respuesta = await sequelize.transaction(async (t) => {
    const { cuenta, error, status } = await buscarCuentaPermitida(req.params.id, req.empleado, t)
    if (error) return { status, error }

    const motivo = motivoParaNoCerrar(await calcularCuenta(cuenta.id, t))
    if (motivo) return { status: 409, error: motivo }

    await cuenta.update({ estado: 'cerrada', cerradaEn: new Date(), cerradaPorId: req.empleado.id }, { transaction: t })
    avisarCierre(cuenta.id, t)
    return { body: { id: cuenta.id, estado: 'cerrada' } }
  })

  if (respuesta.error) return res.status(respuesta.status).json({ mensaje: respuesta.error })
  res.json(respuesta.body)
}

// POST /api/cuentas/:id/fuga → los clientes se fueron sin pagar.
// Solo la caja o el admin: así un mozo no puede quedarse con el efectivo y decir que se fueron.
async function registrarFuga(req, res) {
  const respuesta = await sequelize.transaction(async (t) => {
    const { cuenta, error, status } = await buscarCuentaPermitida(req.params.id, req.empleado, t)
    if (error) return { status, error }

    const totales = await calcularCuenta(cuenta.id, t)
    if (totales.saldo <= 0) return { status: 409, error: 'Esta mesa no debe nada: ciérrala normalmente' }
    if (totales.porConfirmar > 0) return { status: 409, error: 'Primero revisa los pagos por confirmar' }

    await cuenta.update(
      { estado: 'fuga', cerradaEn: new Date(), cerradaPorId: req.empleado.id, montoPerdido: totales.saldo },
      { transaction: t },
    )
    return { body: { id: cuenta.id, estado: 'fuga', montoPerdido: totales.saldo } }
  })

  if (respuesta.error) return res.status(respuesta.status).json({ mensaje: respuesta.error })
  res.json(respuesta.body)
}

module.exports = { listarAbiertas, revisarPago, registrarPago, cerrar, registrarFuga }
