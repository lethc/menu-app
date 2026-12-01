/**
 * MODELO: DetallePedido → tabla "detalle_pedidos"
 * Une un pedido con los platos que contiene (relación muchos a muchos entre
 * Pedido y Plato) y guarda la cantidad de cada uno.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const DetallePedido = sequelize.define(
  'DetallePedido',
  {
    cantidad: { type: DataTypes.INTEGER, allowNull: false, validate: { min: { args: [1], msg: 'La cantidad mínima es 1' } } },
    precioUnitario: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  },
  { tableName: 'detalle_pedidos' },
)

module.exports = DetallePedido
