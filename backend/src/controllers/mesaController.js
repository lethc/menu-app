/**
 * CONTROLADOR DE PISOS, MESAS Y CÓDIGOS QR
 * - Lista los pisos con sus mesas.
 * - Crea mesas con un token aleatorio.
 * - Genera la imagen del QR de cada mesa (para imprimir y pegar en la mesa).
 * - Permite cambiar el QR si alguien lo copió o fotografió para hacer bromas.
 */
const crypto = require('crypto')
const QRCode = require('qrcode')
const { Mesa, Piso } = require('../models')

// Genera 24 caracteres aleatorios, imposibles de adivinar.
const nuevoToken = () => crypto.randomBytes(12).toString('hex')
// URL que se guarda dentro del QR: abre la carta de esa mesa en el celular del cliente.
const urlDeMesa = (mesa) => `${process.env.FRONTEND_URL}/mesa/${mesa.token}`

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

module.exports = { listarPisos, crear, verQr, regenerarQr }
