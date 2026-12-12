/**
 * MODELO: Cuenta → tabla "cuentas"
 * Representa la visita de un grupo de clientes a una mesa, desde que se sientan
 * hasta que pagan. Agrupa todos sus pedidos y pagos.
 * Es la pieza clave contra los clientes que se van sin pagar:
 * mientras la cuenta tenga saldo, la mesa no se puede cerrar.
 *
 * "verificada" protege contra pedidos falsos: cualquiera puede fotografiar un QR y
 * pedir desde su casa. Por eso, mientras un mozo no confirme que la mesa está ocupada,
 * los pedidos quedan "por_confirmar" y no llegan a la cocina.
 * La cuenta se verifica cuando el mozo acepta el primer pedido o abre la mesa al sentar
 * a los clientes. Desde ese momento, los pedidos van directo a la cocina.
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
    verificada: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    cerradaEn: { type: DataTypes.DATE },
    // Si los clientes se fueron sin pagar, cuánto dinero se perdió (para el reporte de pérdidas).
    montoPerdido: { type: DataTypes.DECIMAL(10, 2) },
    // Enlace privado del comprobante: el celular del cliente lo guarda mientras la cuenta está abierta y,
    // cuando la mesa se cierra, lo usa para recuperar su boleta o factura (otro cliente en la mesa no puede verla).
    codigo: { type: DataTypes.STRING(32), unique: true },
    // Lo que el cliente pidió para su comprobante (se llena desde su celular o lo escribe la caja).
    // Sin datos: boleta a "Clientes varios" (hasta S/ 700).
    compTipo: { type: DataTypes.ENUM('boleta', 'factura') },
    compDocTipo: { type: DataTypes.STRING(1) }, // 1 DNI · 6 RUC · 4 carné de extranjería · 7 pasaporte
    compDocNumero: { type: DataTypes.STRING(15) },
    compNombre: { type: DataTypes.STRING(150) }, // nombre o razón social
    compDireccion: { type: DataTypes.STRING(200) },
    compEmail: { type: DataTypes.STRING(100) }, // si lo escribió, se le envía el comprobante a este correo
  },
  {
    tableName: 'cuentas',
    // Sequelize aplica reglas del inglés y convertiría "Cuenta" en "Cuentum".
    // Aquí se fija el nombre para que en las respuestas aparezca como "Cuenta".
    name: { singular: 'Cuenta', plural: 'Cuentas' },
  },
)

module.exports = Cuenta
