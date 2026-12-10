/**
 * DATOS DE PRUEBA (SEED)
 * Uso: npm run db:seed   (¡solo en desarrollo!)
 * 1. Borra todas las tablas y las vuelve a crear a partir de los modelos.
 * 2. Carga datos de ejemplo: 3 pisos, 24 mesas, 11 empleados, la carta y el inventario.
 * Sirve para empezar a probar el sistema sin tener que cargar todo a mano.
 */
require('dotenv').config({ quiet: true })
const crypto = require('crypto')
const bcrypt = require('bcryptjs')
const { sequelize, Piso, Mesa, Empleado, Plato } = require('../models')
const cargarInventario = require('./inventario')

// Contraseña de prueba para todos los empleados (documentada en el README).
const PASSWORD_DEMO = 'demo1234'

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('El seed borra todos los datos: no se ejecuta en producción')
  }

  // force: true → DROP TABLE + CREATE TABLE según los modelos.
  await sequelize.sync({ force: true })

  // 3 pisos
  const pisos = await Piso.bulkCreate([
    { numero: 1, nombre: 'Primer piso' },
    { numero: 2, nombre: 'Segundo piso' },
    { numero: 3, nombre: 'Terraza (tercer piso)' },
  ])

  // 8 mesas por piso: 1–8 en el 1.er piso, 9–16 en el 2.º, 17–24 en el 3.º
  const mesas = []
  for (const piso of pisos) {
    for (let i = 1; i <= 8; i++) {
      mesas.push({
        numero: (piso.numero - 1) * 8 + i,
        capacidad: i <= 6 ? 4 : 6,
        pisoId: piso.id,
        token: crypto.randomBytes(12).toString('hex'),
      })
    }
  }
  await Mesa.bulkCreate(mesas)

  // 11 empleados: 1 admin, 1 caja, 3 cocina y 6 mozos (2 por piso)
  const password = await bcrypt.hash(PASSWORD_DEMO, 10)
  const [p1, p2, p3] = pisos
  await Empleado.bulkCreate(
    [
      { nombre: 'Rosa Quispe', email: 'admin@restaurante.test', rol: 'admin' },
      { nombre: 'Carmen Flores', email: 'caja@restaurante.test', rol: 'caja' },
      { nombre: 'Jorge Huamán', email: 'cocina1@restaurante.test', rol: 'cocina' },
      { nombre: 'Lucía Mendoza', email: 'cocina2@restaurante.test', rol: 'cocina' },
      { nombre: 'Pedro Rojas', email: 'cocina3@restaurante.test', rol: 'cocina' },
      { nombre: 'Luis Torres', email: 'mozo1@restaurante.test', rol: 'mozo', pisoId: p1.id },
      { nombre: 'Ana Vargas', email: 'mozo2@restaurante.test', rol: 'mozo', pisoId: p1.id },
      { nombre: 'Diego Castillo', email: 'mozo3@restaurante.test', rol: 'mozo', pisoId: p2.id },
      { nombre: 'Sofía Ramos', email: 'mozo4@restaurante.test', rol: 'mozo', pisoId: p2.id },
      { nombre: 'Miguel Chávez', email: 'mozo5@restaurante.test', rol: 'mozo', pisoId: p3.id },
      { nombre: 'Valeria Díaz', email: 'mozo6@restaurante.test', rol: 'mozo', pisoId: p3.id },
    ].map((e) => ({ ...e, password })),
  )

  // Carta
  await Plato.bulkCreate([
    { categoria: 'Entradas', nombre: 'Causa limeña', precio: 18, descripcion: 'Papa amarilla, pollo y palta' },
    { categoria: 'Entradas', nombre: 'Papa a la huancaína', precio: 15, descripcion: 'Con huevo y aceituna' },
    { categoria: 'Entradas', nombre: 'Leche de tigre', precio: 16, descripcion: 'Con chicharrón de calamar' },
    { categoria: 'Fondos', nombre: 'Ceviche clásico', precio: 35, descripcion: 'Pescado del día, camote y choclo' },
    { categoria: 'Fondos', nombre: 'Lomo saltado', precio: 38, descripcion: 'Con papas fritas y arroz' },
    { categoria: 'Fondos', nombre: 'Ají de gallina', precio: 28, descripcion: 'Con arroz y papa' },
    { categoria: 'Fondos', nombre: 'Arroz con mariscos', precio: 36 },
    { categoria: 'Fondos', nombre: 'Jalea mixta', precio: 42, descripcion: 'Para compartir' },
    { categoria: 'Bebidas', nombre: 'Chicha morada (jarra)', precio: 15 },
    { categoria: 'Bebidas', nombre: 'Limonada (jarra)', precio: 14 },
    { categoria: 'Bebidas', nombre: 'Inca Kola 500 ml', precio: 6 },
    { categoria: 'Postres', nombre: 'Suspiro a la limeña', precio: 12 },
    { categoria: 'Postres', nombre: 'Mazamorra morada', precio: 10, disponible: false },
  ])

  // Insumos y recetas (van después de la carta porque las recetas apuntan a los platos)
  await cargarInventario()

  console.log('✔ Datos de prueba cargados: 3 pisos, 24 mesas, 11 empleados, la carta y el inventario')
  console.log(`  Todos los empleados usan la contraseña: ${PASSWORD_DEMO}`)
}

seed()
  .catch((error) => {
    console.error('✘ Error en el seed:', error.message)
    process.exitCode = 1
  })
  .finally(() => sequelize.close())
