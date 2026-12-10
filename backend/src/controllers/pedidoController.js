/**
 * CONTROLADOR DE PEDIDOS (PERSONAL)
 * - Cocina: ve los pedidos por preparar y los marca "en preparación" y "listo".
 * - Mozo:   ve los pedidos de SU piso, confirma los primeros pedidos de cada mesa
 *           (contra pedidos falsos), lleva los que están listos y los marca "entregado".
 * Cada cambio de estado guarda la hora, para medir después los tiempos de atención.
 * Inventario: al aceptar se comprueba que alcancen los insumos y al empezar se descuentan.
 */
const { Cuenta, Mesa, Piso, Pedido, DetallePedido, Plato } = require('../models')
const { cerrarSiCorresponde } = require('../utils/cuentas')
const { transaccionStock, buscarFaltantes, descontarStock } = require('../utils/inventario')

// Datos que se incluyen con cada pedido: sus platos y la mesa/piso de donde viene.
// "where" permite filtrar por piso (se usa en el panel del mozo).
function incluirDetalle(filtroMesa) {
  return [
    {
      model: DetallePedido,
      as: 'detalles',
      attributes: ['id', 'cantidad'],
      include: { model: Plato, attributes: ['nombre'] },
    },
    {
      model: Cuenta,
      attributes: ['id'],
      required: true, // INNER JOIN: si la mesa no cumple el filtro, el pedido no aparece
      include: {
        model: Mesa,
        attributes: ['id', 'numero', 'pisoId'],
        where: filtroMesa,
        include: { model: Piso, attributes: ['numero', 'nombre'] },
      },
    },
  ]
}

// GET /api/pedidos/cocina → por preparar, del más antiguo al más nuevo (el primero que llegó se atiende primero)
async function listarCocina(req, res) {
  const pedidos = await Pedido.findAll({
    where: { estado: ['pendiente', 'en_preparacion'] },
    include: incluirDetalle(),
    order: [['createdAt', 'ASC']],
  })
  res.json(pedidos)
}

// GET /api/pedidos/mozo → pedidos activos del piso del mozo (el admin ve los 3 pisos)
async function listarMozo(req, res) {
  const { rol, pisoId } = req.empleado
  // Operador ternario: si es mozo, filtra por su piso; si es admin, no filtra (undefined).
  const filtroMesa = rol === 'mozo' ? { pisoId } : undefined

  const pedidos = await Pedido.findAll({
    where: { estado: ['por_confirmar', 'pendiente', 'en_preparacion', 'listo'] }, // los entregados y cancelados ya no se muestran
    include: incluirDetalle(filtroMesa),
    order: [['createdAt', 'ASC']],
  })
  res.json(pedidos)
}

// Qué cambios de estado están permitidos, desde qué estado y para qué roles.
// Así un mozo no puede marcar "listo" un plato que la cocina no terminó, por ejemplo.
const TRANSICIONES = {
  // El mozo acepta el primer pedido de una mesa: pasa a la cocina y la mesa queda verificada.
  pendiente: { desde: ['por_confirmar'], roles: ['mozo', 'admin'] },
  en_preparacion: { desde: ['pendiente'], roles: ['cocina', 'admin'], hora: 'preparandoEn' },
  listo: { desde: ['en_preparacion'], roles: ['cocina', 'admin'], hora: 'listoEn' },
  entregado: { desde: ['listo'], roles: ['mozo', 'admin'], hora: 'entregadoEn' },
  // Rechazar un pedido falso, o cancelar uno que la cocina aún no empezó.
  cancelado: { desde: ['por_confirmar', 'pendiente'], roles: ['mozo', 'admin'] },
}

// PATCH /api/pedidos/:id/estado   Body: { estado: "listo" }
async function cambiarEstado(req, res) {
  const { estado } = req.body
  const regla = TRANSICIONES[estado] // undefined si envían un estado que no existe
  if (!regla) return res.status(400).json({ mensaje: 'Estado no válido' })
  if (!regla.roles.includes(req.empleado.rol)) {
    return res.status(403).json({ mensaje: 'No tienes permiso para este cambio' })
  }

  // El cambio va en una transacción que bloquea el pedido: si dos cocineros tocan "Empezar"
  // a la vez, el segundo espera, ve que ya cambió y el stock no se descuenta dos veces.
  const resultado = await transaccionStock(async (t) => {
    const pedido = await Pedido.findByPk(req.params.id, { lock: t.LOCK.UPDATE, transaction: t })
    if (!pedido) return { status: 404, error: 'Pedido no encontrado' }
    const cuenta = await pedido.getCuenta({ include: Mesa, transaction: t })

    // Un mozo solo puede tocar los pedidos de las mesas de su piso.
    if (req.empleado.rol === 'mozo' && cuenta.Mesa.pisoId !== req.empleado.pisoId) {
      return { status: 403, error: 'Este pedido es de otro piso' }
    }
    // Evita saltos de estado y clics dobles: por ejemplo, marcar "listo" un pedido que nunca se empezó,
    // o que dos cocineros toquen el mismo botón a la vez. 409 = conflicto con el estado actual.
    if (!regla.desde.includes(pedido.estado)) {
      return { status: 409, error: 'El pedido ya cambió de estado. Actualiza la pantalla.' }
    }

    // Al aceptarlo, el pedido pasa a reservar insumos: se comprueba que todavía alcancen.
    if (estado === 'pendiente') {
      const faltantes = await buscarFaltantes(await pedido.getDetalles({ transaction: t }), t)
      if (faltantes.length > 0) {
        const nombres = faltantes.map((f) => f.nombre).join(', ')
        return { status: 409, error: `Ya no alcanza: ${nombres}. Avisa a la mesa y rechaza el pedido.` }
      }
    }
    // Al empezar a cocinar, los insumos salen del almacén.
    const descuadres = estado === 'en_preparacion' ? await descontarStock(pedido.id, t) : []

    const cambios = { estado }
    // Guarda la hora del cambio en su columna. Ejemplo: estado "listo" → listoEn = ahora.
    if (regla.hora) cambios[regla.hora] = new Date()
    await pedido.update(cambios, { transaction: t })

    // Al aceptar el primer pedido, el mozo confirmó que la mesa está ocupada de verdad:
    // los siguientes pedidos de esta cuenta irán directo a la cocina.
    if (estado === 'pendiente') await cuenta.update({ verificada: true }, { transaction: t })

    return { pedido, cuenta, descuadres }
  })
  if (resultado.error) return res.status(resultado.status).json({ mensaje: resultado.error })
  const { pedido, cuenta, descuadres } = resultado

  // Si la mesa ya había pagado todo y este era el último plato por entregar, la cuenta se cierra sola.
  if (estado === 'entregado') await cerrarSiCorresponde(cuenta, req.empleado.id)

  const aviso = descuadres.length
    ? `Según el inventario no alcanzaba: ${descuadres.join(', ')}. Revisa el stock.`
    : undefined
  res.json({ id: pedido.id, estado: pedido.estado, aviso })
}

module.exports = { listarCocina, listarMozo, cambiarEstado }
