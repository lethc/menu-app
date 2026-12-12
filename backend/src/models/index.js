/**
 * REGISTRO DE MODELOS Y RELACIONES
 * Importa todos los modelos y define cómo se relacionan entre sí:
 *   - hasMany   → "uno a muchos" (un piso TIENE muchas mesas)
 *   - belongsTo → el lado "muchos" guarda la llave foránea (la mesa PERTENECE a un piso)
 * El resto del código importa los modelos desde aquí: require('../models')
 */
const sequelize = require('../config/database')
const Piso = require('./Piso')
const Mesa = require('./Mesa')
const Empleado = require('./Empleado')
const Comprobante = require('./Comprobante')
const SerieComprobante = require('./SerieComprobante')
const Plato = require('./Plato')
const Cuenta = require('./Cuenta')
const Pedido = require('./Pedido')
const DetallePedido = require('./DetallePedido')
const Pago = require('./Pago')
const Llamada = require('./Llamada')
const PeticionFueraDeCarta = require('./PeticionFueraDeCarta')
const Insumo = require('./Insumo')
const Ingrediente = require('./Ingrediente')

// ---- Relaciones ----

// Un piso tiene muchas mesas y muchos mozos asignados.
Piso.hasMany(Mesa, { foreignKey: { name: 'pisoId', allowNull: false } })
Mesa.belongsTo(Piso, { foreignKey: { name: 'pisoId', allowNull: false } })

Piso.hasMany(Empleado, { foreignKey: 'pisoId' })
Empleado.belongsTo(Piso, { foreignKey: 'pisoId' })

// Una mesa tiene muchas cuentas a lo largo del día (una abierta a la vez).
Mesa.hasMany(Cuenta, { foreignKey: { name: 'mesaId', allowNull: false } })
Cuenta.belongsTo(Mesa, { foreignKey: { name: 'mesaId', allowNull: false } })

// Una cuenta tiene pedidos y pagos.
Cuenta.hasMany(Pedido, { foreignKey: { name: 'cuentaId', allowNull: false } })
Pedido.belongsTo(Cuenta, { foreignKey: { name: 'cuentaId', allowNull: false } })

Cuenta.hasMany(Pago, { foreignKey: { name: 'cuentaId', allowNull: false } })
Pago.belongsTo(Cuenta, { foreignKey: { name: 'cuentaId', allowNull: false } })

// Un pedido tiene varios platos (detalle).
Pedido.hasMany(DetallePedido, { as: 'detalles', foreignKey: { name: 'pedidoId', allowNull: false } })
DetallePedido.belongsTo(Pedido, { foreignKey: { name: 'pedidoId', allowNull: false } })

// RESTRICT: la base no deja borrar un plato que ya se pidió (se perdería el historial de las cuentas).
Plato.hasMany(DetallePedido, { foreignKey: { name: 'platoId', allowNull: false }, onDelete: 'RESTRICT' })
DetallePedido.belongsTo(Plato, { foreignKey: { name: 'platoId', allowNull: false }, onDelete: 'RESTRICT' })

// La receta de un plato son varios ingredientes, y cada ingrediente apunta a un insumo del almacén.
// Si se borra un plato, su receta se borra con él; un insumo usado en una receta no se puede borrar.
Plato.hasMany(Ingrediente, { as: 'ingredientes', foreignKey: { name: 'platoId', allowNull: false }, onDelete: 'CASCADE' })
Ingrediente.belongsTo(Plato, { foreignKey: { name: 'platoId', allowNull: false }, onDelete: 'CASCADE' })
Insumo.hasMany(Ingrediente, { foreignKey: { name: 'insumoId', allowNull: false }, onDelete: 'RESTRICT' })
Ingrediente.belongsTo(Insumo, { foreignKey: { name: 'insumoId', allowNull: false }, onDelete: 'RESTRICT' })

// Quién confirmó el pago, quién cerró la cuenta (o registró la fuga) y quién atendió la llamada.
// Guardar "quién" permite revisar después cualquier pago o pérdida (auditoría).
Cuenta.belongsTo(Empleado, { as: 'cerradaPor', foreignKey: 'cerradaPorId' })
Pago.belongsTo(Empleado, { as: 'confirmadoPor', foreignKey: 'confirmadoPorId' })
Mesa.hasMany(Llamada, { foreignKey: { name: 'mesaId', allowNull: false } })
Llamada.belongsTo(Mesa, { foreignKey: { name: 'mesaId', allowNull: false } })
Llamada.belongsTo(Empleado, { as: 'atendidaPor', foreignKey: 'atendidaPorId' })
// El cocinero que empezó el pedido: solo él (o el admin) lo marca listo, y el mozo sabe a quién retirárselo.
Pedido.belongsTo(Empleado, { as: 'cocinero', foreignKey: 'cocineroId' })
// Lo que piden los clientes y no está en la carta: se guarda de qué mesa vino (para contar mesas distintas).
Mesa.hasMany(PeticionFueraDeCarta, { foreignKey: { name: 'mesaId', allowNull: false }, onDelete: 'CASCADE' })
PeticionFueraDeCarta.belongsTo(Mesa, { foreignKey: { name: 'mesaId', allowNull: false }, onDelete: 'CASCADE' })

// Comprobantes electrónicos: una cuenta tiene su boleta o factura; guarda quién la emitió.
Cuenta.hasMany(Comprobante, { foreignKey: { name: 'cuentaId', allowNull: false }, onDelete: 'RESTRICT' })
Comprobante.belongsTo(Cuenta, { foreignKey: { name: 'cuentaId', allowNull: false }, onDelete: 'RESTRICT' })
Comprobante.belongsTo(Empleado, { as: 'emitidoPor', foreignKey: 'emitidoPorId' })

module.exports = {
  sequelize,
  Comprobante,
  SerieComprobante,
  Piso,
  Mesa,
  Empleado,
  Plato,
  Cuenta,
  Pedido,
  DetallePedido,
  Pago,
  Llamada,
  PeticionFueraDeCarta,
  Insumo,
  Ingrediente,
}
