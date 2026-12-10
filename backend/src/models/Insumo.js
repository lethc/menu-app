/**
 * MODELO: Insumo → tabla "insumos"
 * Cada producto que la cocina necesita para preparar los platos (pescado, limón, arroz…)
 * o que se vende tal cual (una gaseosa).
 *   stock       → cuánto hay en el local ahora, en la unidad indicada
 *   stockMinimo → cuando lo libre baja hasta aquí, el sistema avisa que hay que comprar
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const UNIDADES = ['kg', 'l', 'und'] // kilos, litros y unidades

// Reglas comunes de las dos columnas con cantidades (3 decimales = gramos y mililitros).
const cantidad = () => ({
  type: DataTypes.DECIMAL(10, 3),
  allowNull: false,
  defaultValue: 0,
  validate: {
    notNull: { msg: 'Falta la cantidad' },
    isFloat: { msg: 'La cantidad debe ser un número' },
    min: { args: [0], msg: 'La cantidad no puede ser negativa' },
  },
})

const Insumo = sequelize.define(
  'Insumo',
  {
    nombre: {
      type: DataTypes.STRING(80),
      allowNull: false,
      validate: { notNull: { msg: 'Escribe el nombre' }, notEmpty: { msg: 'Escribe el nombre' } },
    },
    unidad: {
      type: DataTypes.ENUM(...UNIDADES),
      allowNull: false,
      validate: { notNull: { msg: 'Elige la unidad' }, isIn: { args: [UNIDADES], msg: 'Unidad no válida' } },
    },
    stock: cantidad(),
    stockMinimo: cantidad(),
  },
  {
    tableName: 'insumos',
    // El índice único se declara aquí (con nombre) para que "db:sync" no lo duplique.
    indexes: [{ name: 'insumos_nombre', unique: true, fields: ['nombre'] }],
  },
)

module.exports = Insumo
