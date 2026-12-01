/**
 * MODELO: Pedido → tabla "pedidos"
 * Cada vez que el cliente envía su carrito se crea un pedido.
 * El "estado" avanza así: pendiente → en_preparacion → listo → entregado.
 * Los platos del pedido se guardan en DetallePedido.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const Pedido = sequelize.define(
  'Pedido',
  {
    estado: {
      type: DataTypes.ENUM('pendiente', 'en_preparacion', 'listo', 'entregado', 'cancelado'),
      allowNull: false,
      defaultValue: 'pendiente',
    },
    nota: { type: DataTypes.STRING(255) }, // por ejemplo: "sin cebolla"
  },
  { tableName: 'pedidos' },
)

module.exports = Pedido
