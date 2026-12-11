/**
 * MODELO: Plato → tabla "platos"
 * Cada plato o bebida de la carta. "disponible = false" lo oculta de la carta
 * del cliente (por ejemplo, cuando se agota) sin tener que borrarlo.
 * "retirado = true" es un plato eliminado de la carta: ya no aparece en ninguna parte,
 * salvo en las cuentas y reportes de cuando se vendió.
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
    // Nombre del archivo de la foto en backend/uploads/platos (null si el plato no tiene foto).
    imagen: { type: DataTypes.STRING(80) },
    disponible: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    // "Eliminar" un plato solo lo retira: la fila se queda porque los pedidos antiguos apuntan a ella.
    retirado: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: 'platos' },
)

module.exports = Plato
