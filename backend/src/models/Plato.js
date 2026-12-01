/**
 * MODELO: Plato → tabla "platos"
 * Cada plato o bebida de la carta. "disponible = false" lo oculta de la carta
 * del cliente (por ejemplo, cuando se agota) sin tener que borrarlo.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const Plato = sequelize.define(
  'Plato',
  {
    nombre: { type: DataTypes.STRING(100), allowNull: false },
    descripcion: { type: DataTypes.TEXT },
    categoria: { type: DataTypes.STRING(50), allowNull: false },
    precio: { type: DataTypes.DECIMAL(10, 2), allowNull: false, validate: { min: { args: [0.1], msg: 'El precio debe ser mayor que 0' } } },
    disponible: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { tableName: 'platos' },
)

module.exports = Plato
