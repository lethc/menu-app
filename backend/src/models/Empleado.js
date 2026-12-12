/**
 * MODELO: Empleado → tabla "empleados"
 * Personal que inicia sesión en el sistema. El "rol" decide qué puede hacer:
 *   admin  → administra carta, mesas y personal
 *   mozo   → atiende las mesas de su piso
 *   cocina → prepara los pedidos. Cada cuenta de cocina es una cocina con nombre propio:
 *            "Cocina 1" (por número, lo predeterminado) o la de su piso (ver utils/cocinas.js)
 *   caja   → confirma pagos y cierra cuentas
 * La contraseña nunca se guarda tal cual: se guarda su hash con bcrypt.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')
const etiquetaCocina = require('../utils/etiquetaCocina')

const ROLES = ['admin', 'mozo', 'cocina', 'caja']

const Empleado = sequelize.define(
  'Empleado',
  {
    nombre: { type: DataTypes.STRING(100), allowNull: false },
    email: { type: DataTypes.STRING(100), allowNull: false, unique: true, validate: { isEmail: { msg: 'Correo no válido' } } },
    password: { type: DataTypes.STRING(100), allowNull: false }, // guardada con bcrypt
    rol: { type: DataTypes.ENUM(...ROLES), allowNull: false },
    activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    // Solo para cocina: cómo se llama su cocina. 'numero' → "Cocina 2"; 'piso' → "Cocina · Segundo piso" (usa pisoId).
    cocinaEtiqueta: { type: DataTypes.ENUM('numero', 'piso'), allowNull: false, defaultValue: 'numero' },
    cocinaNumero: { type: DataTypes.INTEGER },
  },
  { tableName: 'empleados' },
)

// Nunca enviar la contraseña al frontend.
Empleado.prototype.toJSON = function () {
  const datos = { ...this.get() }
  delete datos.password
  // El nombre de su cocina ("Cocina 2"…): lo usan las pantallas de cocina, mozo y administración.
  if (datos.rol === 'cocina') datos.etiquetaCocina = etiquetaCocina(datos)
  return datos
}

Empleado.ROLES = ROLES
module.exports = Empleado
