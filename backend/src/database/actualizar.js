/**
 * ACTUALIZAR UNA BASE DE DATOS QUE YA EXISTE
 * Uso: npm run db:actualizar
 * Aplica los cambios recientes SIN borrar datos. Se puede ejecutar las veces que quieras.
 *   1. platos: agrega la columna "retirado" (eliminar un plato ya no lo borra de la base).
 *   2. detalle_pedidos → platos: la base ahora impide borrar un plato que tiene pedidos
 *      (antes, borrarlo se llevaba también esos platos de las cuentas y los reportes).
 *   3. inventario: crea las tablas y carga los datos de ejemplo si no hay insumos.
 *   4. platos: agrega la columna "imagen" (foto de cada plato).
 *   6. peticiones_fuera_de_carta: crea la tabla donde se guarda lo que los clientes piden y no está en la carta.
 *   7. cocinas: cada pedido guarda qué cocinero lo preparó y cada cocina recibe su etiqueta
 *      ("Cocina 1", "Cocina 2"… o la de su piso). Las cocinas existentes se numeran por orden de registro.
 *   8. comprobantes: tablas de boletas/facturas electrónicas y series, y los datos del cliente en la cuenta.
 *   5. carta: agrega los platos de la carta inicial que falten (con sus insumos y recetas).
 *      No toca los platos que ya existen, ni los que eliminaste, ni tu inventario.
 */
require('dotenv').config({ quiet: true })
const { DataTypes } = require('sequelize')
const { sequelize, Plato, PeticionFueraDeCarta } = require('../models')
const Comprobante = require('../models/Comprobante')
const SerieComprobante = require('../models/SerieComprobante')
const cargarInventario = require('./inventario')
const cartaBase = require('./cartaBase')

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

// Agrega a la carta los platos de la carta inicial que no estén (por nombre y categoría).
// Un plato que eliminaste (retirado) cuenta como existente: no se vuelve a crear.
async function ampliarCarta() {
  const nuevos = []
  for (const plato of cartaBase) {
    const existe = await Plato.findOne({ where: { nombre: plato.nombre, categoria: plato.categoria } })
    if (!existe) nuevos.push(plato)
  }
  if (nuevos.length === 0) return
  await Plato.bulkCreate(nuevos)
  console.log(`✔ ${nuevos.length} platos nuevos en la carta`)
}

// Cocinas: quién prepara cada pedido y cómo se llama cada cocina. Idempotente.
async function prepararCocinas() {
  const tablas = sequelize.getQueryInterface()

  const empleados = await tablas.describeTable('empleados')
  if (!empleados.cocina_etiqueta) {
    await tablas.addColumn('empleados', 'cocina_etiqueta', {
      type: DataTypes.ENUM('numero', 'piso'),
      allowNull: false,
      defaultValue: 'numero',
    })
    console.log('✔ Columna empleados.cocina_etiqueta agregada (por defecto: números)')
  }
  if (!empleados.cocina_numero) {
    await tablas.addColumn('empleados', 'cocina_numero', { type: DataTypes.INTEGER })
    console.log('✔ Columna empleados.cocina_numero agregada')
  }

  const pedidos = await tablas.describeTable('pedidos')
  if (!pedidos.cocinero_id) {
    await tablas.addColumn('pedidos', 'cocinero_id', {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: 'empleados', key: 'id' },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    })
    console.log('✔ Columna pedidos.cocinero_id agregada')
  }

  if (!pedidos.cocinero_desde) {
    // Desde cuándo el cocinero actual tiene el pedido (empieza al tocar "Empezar" y se renueva si otro lo toma).
    await tablas.addColumn('pedidos', 'cocinero_desde', { type: DataTypes.DATE })
    console.log('✔ Columna pedidos.cocinero_desde agregada')
  }

  // Las cocinas que todavía no tienen número lo reciben por orden de registro (siguiendo al mayor ya usado).
  const [cocinas] = await sequelize.query(
    "SELECT id, cocina_numero AS numero FROM empleados WHERE rol = 'cocina' ORDER BY id",
  )
  let siguiente = Math.max(0, ...cocinas.map((c) => c.numero || 0)) + 1
  for (const cocina of cocinas.filter((c) => !c.numero)) {
    await sequelize.query('UPDATE empleados SET cocina_numero = ? WHERE id = ?', { replacements: [siguiente++, cocina.id] })
    console.log(`✔ Cocina ${siguiente - 1} asignada al empleado ${cocina.id}`)
  }
}

// Facturación electrónica: tablas nuevas y columnas de la cuenta (datos que pide el cliente). Idempotente.
async function prepararFacturacion() {
  await SerieComprobante.sync()
  await Comprobante.sync()

  const tablas = sequelize.getQueryInterface()
  const cuentas = await tablas.describeTable('cuentas')
  const nuevas = {
    codigo: { type: DataTypes.STRING(32), unique: true }, // enlace privado del comprobante para el cliente
    comp_tipo: { type: DataTypes.ENUM('boleta', 'factura') },
    comp_doc_tipo: { type: DataTypes.STRING(1) },
    comp_doc_numero: { type: DataTypes.STRING(15) },
    comp_nombre: { type: DataTypes.STRING(150) },
    comp_direccion: { type: DataTypes.STRING(200) },
    comp_email: { type: DataTypes.STRING(100) },
  }
  for (const [columna, definicion] of Object.entries(nuevas)) {
    if (cuentas[columna]) continue
    await tablas.addColumn('cuentas', columna, definicion)
    console.log(`✔ Columna cuentas.${columna} agregada`)
  }
}

async function crearPeticiones() {
  // sync() sin opciones solo crea la tabla si falta: no toca nada más.
  await PeticionFueraDeCarta.sync()
}

async function actualizar() {
  await protegerPlatos()
  await crearPeticiones()
  await prepararCocinas()
  await prepararFacturacion()
  await agregarFotos() // antes del inventario, que ya consulta los platos con su foto
  await ampliarCarta()
  const insumos = await cargarInventario()
  if (insumos) console.log(`✔ Inventario cargado: ${insumos} insumos y sus recetas`)
  const recetas = await cargarInventario.completarInventario()
  if (recetas) console.log(`✔ Recetas agregadas a ${recetas} platos`)
  console.log('✔ Base de datos al día')
}

actualizar()
  .catch((error) => {
    console.error('✘ Error al actualizar la base de datos:', error.message)
    process.exitCode = 1
  })
  .finally(() => sequelize.close())
