/**
 * MODELO: Pago → tabla "pagos"
 * Una cuenta puede pagarse en partes (cada amigo paga lo suyo).
 * La cuenta queda saldada cuando la suma de pagos "confirmado" llega al total.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const Pago = sequelize.define(
  'Pago',
  {
    monto: { type: DataTypes.DECIMAL(10, 2), allowNull: false, validate: { min: { args: [0.1], msg: 'El monto debe ser mayor que 0' } } },
    metodo: { type: DataTypes.ENUM('efectivo', 'tarjeta', 'yape', 'plin'), allowNull: false },
    // Los pagos por Yape o Plin quedan "pendiente" hasta que el mozo o la caja
    // ven la notificación en el celular del negocio. Nunca se acepta una captura de pantalla.
    estado: {
      type: DataTypes.ENUM('pendiente', 'confirmado', 'rechazado'),
      allowNull: false,
      defaultValue: 'pendiente',
    },
  },
  { tableName: 'pagos' },
)

module.exports = Pago
