/**
 * MODELO: Llamada → tabla "llamadas"
 * Cuando el cliente toca "Llamar al mozo" o "Pedir la cuenta" se crea una llamada.
 * El mozo del piso la ve en su panel, toca "Voy" (en_camino) y luego "Atendida".
 * Se guarda la hora de cada paso para medir cuánto tarda el personal en responder,
 * una de las causas de la mala atención que se quiere resolver.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const Llamada = sequelize.define(
  'Llamada',
  {
    // atencion → "Llamar al mozo"   ·   cuenta → "Pedir la cuenta"
    motivo: { type: DataTypes.ENUM('atencion', 'cuenta', 'otro'), allowNull: false },
    estado: {
      type: DataTypes.ENUM('pendiente', 'en_camino', 'atendida'),
      allowNull: false,
      defaultValue: 'pendiente',
    },
    enCaminoEn: { type: DataTypes.DATE }, // cuándo un mozo tocó "Voy"
    atendidaEn: { type: DataTypes.DATE }, // cuándo se marcó como atendida
  },
  { tableName: 'llamadas' },
)

module.exports = Llamada
