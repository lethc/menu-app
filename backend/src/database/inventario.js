/**
 * INSUMOS Y RECETAS DE PRUEBA
 * Uso: npm run db:inventario
 * Crea las tablas del inventario (si faltan) y carga insumos y recetas de ejemplo
 * SIN borrar nada de lo que ya existe. Si ya hay insumos, no hace nada.
 * El seed (db:seed) también lo usa para dejar el inventario listo.
 *
 * Palta y lomo de res empiezan con poco stock a propósito, para ver el aviso.
 */
require('dotenv').config({ quiet: true })
const { sequelize, Plato, Insumo, Ingrediente } = require('../models')

// [nombre, unidad, stock, stock mínimo]
const INSUMOS = [
  ['Pescado fresco', 'kg', 12, 3],
  ['Calamar', 'kg', 4, 1],
  ['Mariscos mixtos', 'kg', 8, 2],
  ['Pollo', 'kg', 10, 3],
  ['Lomo de res', 'kg', 1.8, 2],
  ['Papa amarilla', 'kg', 12, 3],
  ['Papa blanca', 'kg', 20, 5],
  ['Arroz', 'kg', 25, 5],
  ['Limón', 'kg', 15, 4],
  ['Cebolla roja', 'kg', 10, 2],
  ['Ají amarillo', 'kg', 3, 0.5],
  ['Camote', 'kg', 8, 2],
  ['Choclo', 'und', 40, 10],
  ['Palta', 'und', 6, 8],
  ['Huevo', 'und', 90, 24],
  ['Leche evaporada', 'l', 10, 2],
  ['Maíz morado', 'kg', 5, 1],
  ['Inca Kola 500 ml', 'und', 48, 12],
]

// Lo que usa UNA porción de cada plato, en la unidad del insumo.
const RECETAS = {
  'Causa limeña': { 'Papa amarilla': 0.25, Pollo: 0.1, Palta: 0.5, 'Ají amarillo': 0.02, Limón: 0.03 },
  'Papa a la huancaína': { 'Papa blanca': 0.25, Huevo: 1, 'Ají amarillo': 0.04, 'Leche evaporada': 0.08 },
  'Leche de tigre': { 'Pescado fresco': 0.12, Calamar: 0.08, Limón: 0.15, 'Cebolla roja': 0.03 },
  'Ceviche clásico': { 'Pescado fresco': 0.25, Limón: 0.15, 'Cebolla roja': 0.08, Camote: 0.15, Choclo: 0.5 },
  'Lomo saltado': { 'Lomo de res': 0.22, 'Papa blanca': 0.2, Arroz: 0.12, 'Cebolla roja': 0.08 },
  'Ají de gallina': { Pollo: 0.18, 'Ají amarillo': 0.05, Arroz: 0.12, 'Papa amarilla': 0.12, 'Leche evaporada': 0.1 },
  'Arroz con mariscos': { 'Mariscos mixtos': 0.2, Arroz: 0.15, 'Cebolla roja': 0.05, 'Ají amarillo': 0.02 },
  'Jalea mixta': { 'Pescado fresco': 0.2, 'Mariscos mixtos': 0.2, Limón: 0.08, 'Cebolla roja': 0.08 },
  'Chicha morada (jarra)': { 'Maíz morado': 0.2, Limón: 0.05 },
  'Limonada (jarra)': { Limón: 0.3 },
  'Inca Kola 500 ml': { 'Inca Kola 500 ml': 1 },
  'Suspiro a la limeña': { 'Leche evaporada': 0.15, Huevo: 1 },
  'Mazamorra morada': { 'Maíz morado': 0.1 },
}

// Devuelve cuántos insumos cargó (0 si ya había).
async function cargarInventario() {
  // sync() sin opciones solo crea la tabla si no existe: no toca las demás.
  await Insumo.sync()
  await Ingrediente.sync()
  if ((await Insumo.count()) > 0) return 0

  return sequelize.transaction(async (transaction) => {
    const insumos = await Insumo.bulkCreate(
      INSUMOS.map(([nombre, unidad, stock, stockMinimo]) => ({ nombre, unidad, stock, stockMinimo })),
      { transaction },
    )
    const platos = await Plato.findAll({ transaction })
    // Las recetas se unen por nombre; los platos que hayas agregado tú quedan sin receta.
    const lineas = platos.flatMap((plato) =>
      Object.entries(RECETAS[plato.nombre] || {}).map(([nombre, cantidad]) => ({
        platoId: plato.id,
        insumoId: insumos.find((i) => i.nombre === nombre).id,
        cantidad,
      })),
    )
    await Ingrediente.bulkCreate(lineas, { transaction })
    return insumos.length
  })
}

// Solo se ejecuta al llamarlo desde la terminal (no cuando el seed lo importa).
if (require.main === module) {
  cargarInventario()
    .then((total) =>
      console.log(total ? `✔ Inventario cargado: ${total} insumos y sus recetas` : 'Ya hay insumos: no se cambió nada'),
    )
    .catch((error) => {
      console.error('✘ Error al cargar el inventario:', error.message)
      process.exitCode = 1
    })
    .finally(() => sequelize.close())
}

module.exports = cargarInventario
