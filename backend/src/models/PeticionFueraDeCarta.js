/**
 * MODELO: PeticionFueraDeCarta → tabla "peticiones_fuera_de_carta"
 * Cada vez que un cliente le pide al asistente un plato que no está en la carta
 * (por ejemplo "arroz con pollo"), se guarda una fila. El administrador las ve agrupadas
 * en Carta → "Lo que piden y no está en la carta" y decide si agrega el plato.
 *
 * Solo se guarda el nombre del plato pedido, nunca el mensaje completo del cliente.
 *   termino    → el nombre normalizado (sin tildes, minúsculas): agrupa "Arroz con pollo" y "arroz con pollo"
 *   texto      → cómo se escribió, para mostrarlo
 *   descartada → el administrador la descartó: ya no se muestra ni se vuelve a guardar
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const PeticionFueraDeCarta = sequelize.define(
  'PeticionFueraDeCarta',
  {
    termino: { type: DataTypes.STRING(60), allowNull: false },
    texto: { type: DataTypes.STRING(60), allowNull: false },
    descartada: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    tableName: 'peticiones_fuera_de_carta',
    updatedAt: false,
    indexes: [{ name: 'peticiones_termino', fields: ['termino'] }],
  },
)

module.exports = PeticionFueraDeCarta
