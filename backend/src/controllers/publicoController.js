/**
 * CONTROLADOR PÚBLICO (CLIENTES)
 * Rutas que usa el cliente desde su celular. No requieren login:
 * la mesa se identifica con el token que viene en el QR.
 * Solo se devuelven los datos necesarios (attributes) para no exponer información interna.
 */
const { sequelize, Mesa, Piso, Plato, Cuenta, Pedido, DetallePedido } = require('../models')

// Límites para evitar abusos (por ejemplo, alguien que envía pedidos sin parar).
const MAX_PLATOS_DISTINTOS = 20
const MAX_CANTIDAD_POR_PLATO = 20
const MAX_PEDIDOS_PENDIENTES = 3

// Busca la mesa activa que corresponde al token del QR (o null si no existe).
// Se reutiliza en las tres rutas públicas para no repetir la misma consulta.
function buscarMesa(token) {
  return Mesa.findOne({
    where: { token, activa: true },
    attributes: ['id', 'numero'],
    include: { model: Piso, attributes: ['numero', 'nombre'] },
  })
}

// GET /api/publico/mesas/:token
// Lo que ve el cliente al escanear el QR: su mesa y la carta disponible.
async function verCarta(req, res) {
  const mesa = await buscarMesa(req.params.token)
  if (!mesa) return res.status(404).json({ mensaje: 'Este código QR no es válido' })

  // Solo los platos disponibles: los agotados no aparecen en la carta del cliente.
  const platos = await Plato.findAll({
    where: { disponible: true },
    attributes: ['id', 'nombre', 'descripcion', 'categoria', 'precio'],
    order: [
      ['categoria', 'ASC'],
      ['nombre', 'ASC'],
    ],
  })

  res.json({ mesa, platos })
}

// POST /api/publico/mesas/:token/pedidos
// Body: { items: [{ platoId: 4, cantidad: 2 }, ...], nota: "sin cebolla" }
// Crea un pedido en la cuenta abierta de la mesa (si no hay cuenta, la abre).
async function crearPedido(req, res) {
  // "Desestructuración": saca items y nota del cuerpo de la petición (JSON enviado por el frontend).
  const { items, nota } = req.body

  // 1. Validar lo que envía el cliente. Nunca confiar en los datos del navegador.
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ mensaje: 'El pedido está vacío' })
  }
  if (items.length > MAX_PLATOS_DISTINTOS) {
    return res.status(400).json({ mensaje: 'El pedido tiene demasiados platos' })
  }
  for (const item of items) {
    // Number.isInteger evita cantidades como 1.5, "2" (texto) o -3.
    const cantidadValida =
      Number.isInteger(item.cantidad) && item.cantidad >= 1 && item.cantidad <= MAX_CANTIDAD_POR_PLATO
    if (!Number.isInteger(item.platoId) || !cantidadValida) {
      return res.status(400).json({ mensaje: `La cantidad de cada plato debe estar entre 1 y ${MAX_CANTIDAD_POR_PLATO}` })
    }
  }
  if (nota && String(nota).length > 255) {
    return res.status(400).json({ mensaje: 'La nota es demasiado larga' })
  }

  const mesa = await buscarMesa(req.params.token)
  if (!mesa) return res.status(404).json({ mensaje: 'Este código QR no es válido' })

  // 2. Leer los precios desde la base de datos (no desde el navegador, donde se podrían cambiar).
  const ids = items.map((i) => i.platoId)
  // where: { id: [4, 9] } genera en SQL: WHERE id IN (4, 9)
  const platos = await Plato.findAll({ where: { id: ids, disponible: true } })
  // new Set(ids) quita los ids repetidos. Si la base devolvió menos platos que los pedidos,
  // es porque alguno no existe o se marcó como agotado mientras el cliente elegía.
  if (platos.length !== new Set(ids).size) {
    return res.status(409).json({ mensaje: 'Algún plato se agotó. Actualiza la carta e inténtalo de nuevo.' })
  }

  // 3. Guardar todo dentro de una TRANSACCIÓN: o se guarda el pedido completo, o no se guarda nada.
  // Todas las consultas dentro reciben { transaction: t }. Si algo falla, Sequelize
  // deshace todo (ROLLBACK); si todo sale bien, lo confirma (COMMIT).
  const pedido = await sequelize.transaction(async (t) => {
    // Bloquea la fila de la mesa hasta terminar. Si dos personas de la misma mesa piden a la vez,
    // la segunda espera a la primera y así no se abren dos cuentas para la misma mesa.
    await Mesa.findByPk(mesa.id, { lock: t.LOCK.UPDATE, transaction: t })

    // La primera vez que la mesa pide se abre su cuenta; los siguientes pedidos se suman a la misma.
    let cuenta = await Cuenta.findOne({ where: { mesaId: mesa.id, estado: 'abierta' }, transaction: t })
    if (!cuenta) {
      cuenta = await Cuenta.create({ mesaId: mesa.id }, { transaction: t })
    }

    const pendientes = await Pedido.count({
      where: { cuentaId: cuenta.id, estado: 'pendiente' },
      transaction: t,
    })
    // Si la mesa ya tiene varios pedidos que la cocina ni siquiera ha empezado, no se acepta otro.
    // Se devuelve null y fuera de la transacción se responde con el error 429 (demasiadas peticiones).
    if (pendientes >= MAX_PEDIDOS_PENDIENTES) return null

    const nuevo = await Pedido.create({ cuentaId: cuenta.id, nota: nota || null }, { transaction: t })
    // bulkCreate inserta varias filas en una sola consulta: una por cada plato del pedido.
    // Se guarda el precio actual del plato (precioUnitario) por si mañana cambia en la carta.
    await DetallePedido.bulkCreate(
      items.map((item) => ({
        pedidoId: nuevo.id,
        platoId: item.platoId,
        cantidad: item.cantidad,
        precioUnitario: platos.find((p) => p.id === item.platoId).precio,
      })),
      { transaction: t },
    )
    return nuevo
  })

  if (!pedido) {
    return res.status(429).json({ mensaje: 'Espera a que la cocina reciba tus pedidos anteriores' })
  }
  res.status(201).json({ id: pedido.id }) // 201 = Created (se creó un recurso nuevo)
}

// GET /api/publico/mesas/:token/pedidos
// Los pedidos de la cuenta abierta de la mesa, para que el cliente vea su estado y el total.
async function verPedidos(req, res) {
  const mesa = await buscarMesa(req.params.token)
  if (!mesa) return res.status(404).json({ mensaje: 'Este código QR no es válido' })

  const cuenta = await Cuenta.findOne({ where: { mesaId: mesa.id, estado: 'abierta' } })
  if (!cuenta) return res.json({ pedidos: [], total: 0 }) // la mesa todavía no ha pedido nada

  const pedidos = await Pedido.findAll({
    where: { cuentaId: cuenta.id },
    attributes: ['id', 'estado', 'nota', 'createdAt'],
    include: {
      model: DetallePedido,
      as: 'detalles',
      attributes: ['id', 'cantidad', 'precioUnitario'],
      include: { model: Plato, attributes: ['nombre'] },
    },
    order: [['createdAt', 'DESC']],
  })

  // Total consumido: suma de cantidad × precio de los pedidos que no se cancelaron.
  const total = pedidos
    .filter((p) => p.estado !== 'cancelado')
    .flatMap((p) => p.detalles)
    .reduce((suma, d) => suma + d.cantidad * d.precioUnitario, 0)

  // Se redondea a 2 decimales porque las sumas con decimales en JavaScript pueden dar 84.99999…
  res.json({ pedidos, total: Math.round(total * 100) / 100 })
}

module.exports = { verCarta, crearPedido, verPedidos }
