/**
 * MODELO: Mesa → tabla "mesas"
 * Cada mesa tiene un QR pegado. El QR contiene una URL con el "token" de la mesa:
 *   http://.../mesa/<token>
 * Se usa un token aleatorio (y no el número de mesa) para que nadie pueda
 * adivinar la URL de otra mesa y hacer pedidos falsos.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const Mesa = sequelize.define(
  'Mesa',
  {
    numero: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    capacidad: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 4 },
    token: { type: DataTypes.STRING(32), allowNull: false, unique: true },
    activa: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { tableName: 'mesas' },
)

module.exports = Mesa
