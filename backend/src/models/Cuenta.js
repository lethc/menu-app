/**
 * MODELO: Cuenta → tabla "cuentas"
 * Representa la visita de un grupo de clientes a una mesa, desde que se sientan
 * hasta que pagan. Agrupa todos sus pedidos y pagos.
 * Es la pieza clave contra los clientes que se van sin pagar:
 * mientras la cuenta tenga saldo, la mesa no se puede cerrar.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const Cuenta = sequelize.define(
  'Cuenta',
  {
    // abierta → los clientes siguen en la mesa
    // cerrada → pagaron todo
    // fuga    → se fueron sin pagar (se registra para el reporte de pérdidas)
    estado: {
      type: DataTypes.ENUM('abierta', 'cerrada', 'fuga'),
      allowNull: false,
      defaultValue: 'abierta',
    },
    cerradaEn: { type: DataTypes.DATE },
  },
  {
    tableName: 'cuentas',
    // Sequelize aplica reglas del inglés y convertiría "Cuenta" en "Cuentum".
    // Aquí se fija el nombre para que en las respuestas aparezca como "Cuenta".
    name: { singular: 'Cuenta', plural: 'Cuentas' },
  },
)

module.exports = Cuenta
