/**
 * MODELO: Pedido → tabla "pedidos"
 * Cada vez que el cliente envía su carrito se crea un pedido.
 * El "estado" avanza así: por_confirmar → pendiente → en_preparacion → listo → entregado.
 * "por_confirmar" solo ocurre en el primer pedido de una mesa no verificada (ver Cuenta.js).
 * Los platos del pedido se guardan en DetallePedido.
 *
 * Además de la hora de creación (createdAt), se guarda la hora de cada cambio
 * de estado. Con eso se puede medir la calidad de la atención:
 *   - cuánto tarda la cocina:          listoEn - createdAt
 *   - cuánto tarda el mozo en llevarlo: entregadoEn - listoEn
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const Pedido = sequelize.define(
  'Pedido',
  {
    estado: {
      type: DataTypes.ENUM('por_confirmar', 'pendiente', 'en_preparacion', 'listo', 'entregado', 'cancelado'),
      allowNull: false,
      defaultValue: 'pendiente',
    },
    nota: { type: DataTypes.STRING(255) }, // por ejemplo: "sin cebolla"
    preparandoEn: { type: DataTypes.DATE }, // cuándo la cocina lo empezó
    listoEn: { type: DataTypes.DATE }, // cuándo la cocina lo terminó
    entregadoEn: { type: DataTypes.DATE }, // cuándo el mozo lo llevó a la mesa
    cocineroDesde: { type: DataTypes.DATE }, // desde cuándo lo tiene el cocinero actual (si otro lo toma, se renueva)
    // Quién lo prepara: se guarda en models/index.js como la relación "cocinero" (columna cocinero_id).
  },
  { tableName: 'pedidos' },
)

module.exports = Pedido
