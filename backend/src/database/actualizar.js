/**
 * ACTUALIZAR UNA BASE DE DATOS QUE YA EXISTE
 * Uso: npm run db:actualizar
 * Aplica los cambios recientes SIN borrar datos. Se puede ejecutar las veces que quieras.
 *   1. platos: agrega la columna "retirado" (eliminar un plato ya no lo borra de la base).
 *   2. detalle_pedidos → platos: la base ahora impide borrar un plato que tiene pedidos
 *      (antes, borrarlo se llevaba también esos platos de las cuentas y los reportes).
 *   3. inventario: crea las tablas y carga los datos de ejemplo si no hay insumos.
 *   4. platos: agrega la columna "imagen" (foto de cada plato).
 */
require('dotenv').config({ quiet: true })
const { DataTypes } = require('sequelize')
const { sequelize } = require('../models')
const cargarInventario = require('./inventario')

async function protegerPlatos() {
  const tablas = sequelize.getQueryInterface()

  const columnas = await tablas.describeTable('platos')
  if (!columnas.retirado) {
    await tablas.addColumn('platos', 'retirado', { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false })
    console.log('✔ Columna platos.retirado agregada')
  }

  // La regla de la llave foránea no se puede cambiar: se quita y se vuelve a crear.
  const [llaves] = await sequelize.query(
    `SELECT CONSTRAINT_NAME AS nombre, DELETE_RULE AS regla FROM information_schema.REFERENTIAL_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'detalle_pedidos' AND REFERENCED_TABLE_NAME = 'platos'`,
  )
  if (llaves.length === 1 && llaves[0].regla === 'RESTRICT') return
  for (const llave of llaves) await tablas.removeConstraint('detalle_pedidos', llave.nombre)
  await tablas.addConstraint('detalle_pedidos', {
    type: 'foreign key',
    name: 'detalle_pedidos_plato',
    fields: ['plato_id'],
    references: { table: 'platos', field: 'id' },
    onDelete: 'RESTRICT',
    onUpdate: 'CASCADE',
  })
  console.log('✔ Los pedidos antiguos quedan protegidos contra el borrado de platos')
}

async function agregarFotos() {
  const tablas = sequelize.getQueryInterface()
  const columnas = await tablas.describeTable('platos')
  if (columnas.imagen) return
  await tablas.addColumn('platos', 'imagen', { type: DataTypes.STRING(80) })
  console.log('✔ Columna platos.imagen agregada')
}

async function actualizar() {
  await protegerPlatos()
  await agregarFotos() // antes del inventario, que ya consulta los platos con su foto
  const insumos = await cargarInventario()
  if (insumos) console.log(`✔ Inventario cargado: ${insumos} insumos y sus recetas`)
  console.log('✔ Base de datos al día')
}

actualizar()
  .catch((error) => {
    console.error('✘ Error al actualizar la base de datos:', error.message)
    process.exitCode = 1
  })
  .finally(() => sequelize.close())
