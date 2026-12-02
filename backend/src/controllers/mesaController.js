/**
 * CONTROLADOR DE PISOS, MESAS Y CÓDIGOS QR
 * - Lista los pisos con sus mesas.
 * - Crea mesas con un token aleatorio.
 * - Genera la imagen del QR de cada mesa (para imprimir y pegar en la mesa).
 * - Permite cambiar el QR si alguien lo copió o fotografió para hacer bromas.
 * - Muestra al mozo las mesas de su piso (libres u ocupadas) y le permite "abrir" una mesa
 *   al sentar a los clientes: así sus pedidos van directo a la cocina sin confirmación.
 */
const crypto = require('crypto')
const QRCode = require('qrcode')
const { sequelize, Mesa, Piso, Cuenta } = require('../models')

// Genera 24 caracteres aleatorios, imposibles de adivinar.
const nuevoToken = () => crypto.randomBytes(12).toString('hex')
// URL que se guarda dentro del QR: abre la carta de esa mesa en el celular del cliente.
function urlDeMesa(mesa) {
  const base = process.env.PUBLIC_MENU_URL || process.env.FRONTEND_URL
  return `${base.replace(/\/+$/, '')}/mesa/${mesa.token}`
}

// GET /api/pisos  → los pisos con sus mesas
async function listarPisos(req, res) {
  const pisos = await Piso.findAll({
    include: Mesa,
    order: [
      ['numero', 'ASC'],
      [Mesa, 'numero', 'ASC'],
    ],
  })
  res.json(pisos)
}

// POST /api/mesas  { numero, capacidad, pisoId }
async function crear(req, res) {
  const { numero, capacidad, pisoId } = req.body
  const mesa = await Mesa.create({ numero, capacidad, pisoId, token: nuevoToken() })
  res.status(201).json(mesa)
}

// GET /api/mesas/:id/qr  → imagen del QR (data URL) lista para mostrar o imprimir
async function verQr(req, res) {
  const mesa = await Mesa.findByPk(req.params.id)
  if (!mesa) return res.status(404).json({ mensaje: 'Mesa no encontrada' })

  const url = urlDeMesa(mesa)
  const imagen = await QRCode.toDataURL(url, { width: 300, margin: 1 })
  res.json({ url, imagen })
}

// POST /api/mesas/:id/nuevo-qr  → invalida el QR anterior (por si alguien lo copió)
async function regenerarQr(req, res) {
  const mesa = await Mesa.findByPk(req.params.id)
  if (!mesa) return res.status(404).json({ mensaje: 'Mesa no encontrada' })

  await mesa.update({ token: nuevoToken() })
  res.json({ url: urlDeMesa(mesa) })
}

// GET /api/mesas/mi-piso → mesas del piso del mozo (el admin ve todas) con su cuenta abierta, si tiene
async function listarMiPiso(req, res) {
  const { rol, pisoId } = req.empleado
  const mesas = await Mesa.findAll({
    where: rol === 'mozo' ? { pisoId, activa: true } : { activa: true },
    attributes: ['id', 'numero', 'capacidad', 'pisoId'],
    include: [
      { model: Piso, attributes: ['nombre'] },
      // required: false = LEFT JOIN: también trae las mesas libres (sin cuenta abierta).
      { model: Cuenta, where: { estado: 'abierta' }, required: false, attributes: ['id', 'verificada', 'createdAt'] },
    ],
    order: [['numero', 'ASC']],
  })
  res.json(mesas)
}

// POST /api/mesas/:id/abrir → el mozo sienta a los clientes y deja la mesa verificada
async function abrirMesa(req, res) {
  const mesa = await Mesa.findByPk(req.params.id)
  if (!mesa) return res.status(404).json({ mensaje: 'Mesa no encontrada' })
  if (req.empleado.rol === 'mozo' && mesa.pisoId !== req.empleado.pisoId) {
    return res.status(403).json({ mensaje: 'Esta mesa es de otro piso' })
  }

  // Igual que al crear un pedido: se bloquea la mesa para no abrir dos cuentas a la vez.
  const cuenta = await sequelize.transaction(async (t) => {
    await Mesa.findByPk(mesa.id, { lock: t.LOCK.UPDATE, transaction: t })
    const abierta = await Cuenta.findOne({ where: { mesaId: mesa.id, estado: 'abierta' }, transaction: t })
    if (abierta) return abierta.update({ verificada: true }, { transaction: t })
    return Cuenta.create({ mesaId: mesa.id, verificada: true }, { transaction: t })
  })

  res.json(cuenta)
}

module.exports = { listarPisos, crear, verQr, regenerarQr, listarMiPiso, abrirMesa }
