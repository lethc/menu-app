/**
 * LO QUE LOS CLIENTES PIDEN Y NO ESTÁ EN LA CARTA
 * El asistente detecta cuando el cliente pide un plato que no existe y lo anota aquí.
 * Registrar es un extra: si falla (por ejemplo, la tabla aún no existe) nunca debe romper el chat.
 */
const { Op } = require('sequelize')
const { Mesa, Plato, PeticionFueraDeCarta } = require('../models')
const { palabras, iguales, significativas } = require('./notas')

const MAX_POR_MESA_AL_DIA = 10
const HORAS_SIN_REPETIR = 12

// Limpia lo que propone el modelo: solo letras, números y espacios, entre 3 y 40 caracteres, hasta 6 palabras.
function limpiarTexto(texto) {
  if (typeof texto !== 'string') return null
  const limpio = texto.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
  if (limpio.length < 3 || limpio.length > 40 || limpio.split(' ').length > 6) return null
  return limpio
}

// "Arroz con Pollos" y "arroz con pollo" son la misma petición.
const claveDe = (texto) =>
  palabras(texto)
    .map((p) => (p.length > 3 && p.endsWith('s') ? p.slice(0, -1) : p))
    .join(' ')

// ¿El texto es el nombre de un plato que sí está en la carta? (mismas palabras, sin importar el orden)
function esUnPlato(texto, platos) {
  const dichas = significativas(texto)
  return platos.some((plato) => {
    const suyas = significativas(plato.nombre)
    return (
      suyas.length === dichas.length &&
      dichas.every((d) => suyas.some((s) => iguales(s, d))) &&
      suyas.every((s) => dichas.some((d) => iguales(s, d)))
    )
  })
}

// Guarda la petición. No lanza errores: devuelve true si se guardó.
async function registrarFaltante(mesaId, texto) {
  try {
    const limpio = limpiarTexto(texto)
    if (!limpio) return false
    const termino = claveDe(limpio).slice(0, 60)
    if (!termino) return false

    const platos = await Plato.findAll({ where: { retirado: false }, attributes: ['nombre'] })
    if (esUnPlato(limpio, platos)) return false // el modelo se equivocó: ese plato sí existe

    if (await PeticionFueraDeCarta.findOne({ where: { termino, descartada: true } })) return false
    const hoy = new Date(Date.now() - 24 * 3600000)
    if ((await PeticionFueraDeCarta.count({ where: { mesaId, createdAt: { [Op.gte]: hoy } } })) >= MAX_POR_MESA_AL_DIA) return false
    const reciente = new Date(Date.now() - HORAS_SIN_REPETIR * 3600000)
    if (await PeticionFueraDeCarta.findOne({ where: { mesaId, termino, createdAt: { [Op.gte]: reciente } } })) return false

    await PeticionFueraDeCarta.create({ mesaId, termino, texto: limpio.slice(0, 60) })
    return true
  } catch (error) {
    console.error('No se pudo guardar la petición fuera de carta:', error.message)
    return false
  }
}

// Lista para el administrador: agrupada por plato pedido, la más pedida primero.
// Lo que ya se agregó a la carta desaparece solo.
async function listarFaltantes() {
  const [filas, platos] = await Promise.all([
    PeticionFueraDeCarta.findAll({ where: { descartada: false }, order: [['createdAt', 'DESC']], limit: 5000, raw: true }),
    Plato.findAll({ where: { retirado: false }, attributes: ['nombre'] }),
  ])
  const grupos = new Map()
  for (const fila of filas) {
    const g = grupos.get(fila.termino) ?? { termino: fila.termino, texto: fila.texto, veces: 0, mesas: new Set(), ultimaVez: fila.createdAt }
    g.veces += 1
    g.mesas.add(fila.mesaId)
    grupos.set(fila.termino, g) // las filas llegan de la más reciente a la más antigua: texto y fecha son los últimos
  }
  return [...grupos.values()]
    .filter((g) => !esUnPlato(g.texto, platos))
    .map((g) => ({ termino: g.termino, texto: g.texto, veces: g.veces, mesas: g.mesas.size, ultimaVez: g.ultimaVez }))
    .sort((a, b) => b.mesas - a.mesas || b.veces - a.veces || b.ultimaVez - a.ultimaVez)
}

async function descartarFaltante(termino) {
  const [cantidad] = await PeticionFueraDeCarta.update({ descartada: true }, { where: { termino } })
  return cantidad
}

module.exports = { registrarFaltante, listarFaltantes, descartarFaltante, limpiarTexto, claveDe }
