/**
 * MODELO: Llamada → tabla "llamadas"
 * Cuando el cliente toca "Llamar al mozo" se crea una llamada.
 * El mozo del piso la ve en su panel, toca "Voy" (en_camino) y luego "Atendida".
 * Guardar las horas permite medir cuánto tarda el personal en responder.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const Llamada = sequelize.define(
  'Llamada',
  {
    motivo: { type: DataTypes.ENUM('atencion', 'cuenta', 'otro'), allowNull: false },
    estado: {
      type: DataTypes.ENUM('pendiente', 'en_camino', 'atendida'),
      allowNull: false,
      defaultValue: 'pendiente',
    },
  },
  { tableName: 'llamadas' },
)

module.exports = Llamada
