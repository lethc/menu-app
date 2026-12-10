/**
 * MODELO: Ingrediente → tabla "ingredientes"
 * Una línea de la receta de un plato: cuánto de un insumo se usa en UNA porción.
 * Ejemplo: Ceviche clásico → 0.25 kg de pescado.  La receta completa son todas sus líneas.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const Ingrediente = sequelize.define(
  'Ingrediente',
  {
    cantidad: {
      type: DataTypes.DECIMAL(10, 3),
      allowNull: false,
      validate: {
        notNull: { msg: 'Falta la cantidad del ingrediente' },
        isFloat: { msg: 'La cantidad debe ser un número' },
        min: { args: [0.001], msg: 'La cantidad debe ser mayor que 0' },
      },
    },
  },
  {
    tableName: 'ingredientes',
    // Un insumo aparece una sola vez en la receta de cada plato.
    indexes: [{ name: 'ingredientes_plato_insumo', unique: true, fields: ['plato_id', 'insumo_id'] }],
  },
)

module.exports = Ingrediente
