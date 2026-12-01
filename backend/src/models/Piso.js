/**
 * MODELO: Piso → tabla "pisos"
 * El restaurante tiene 3 pisos. Cada mesa y cada mozo pertenecen a un piso,
 * así cada mozo solo atiende las mesas de su piso.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const Piso = sequelize.define(
  'Piso',
  {
    numero: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    nombre: { type: DataTypes.STRING(50), allowNull: false },
  },
  { tableName: 'pisos' },
)

module.exports = Piso
