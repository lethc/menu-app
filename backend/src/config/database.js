/**
 * CONEXIÓN A LA BASE DE DATOS
 * Crea una única instancia de Sequelize que usan todos los modelos.
 * Los datos de conexión (host, usuario, contraseña) se leen del archivo .env
 * para no escribir contraseñas dentro del código.
 */
require('dotenv').config({ quiet: true })
const { Sequelize } = require('sequelize')

// Conexión a MySQL / MariaDB. El driver mysql2 funciona con los dos.
const sequelize = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD, {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  dialect: 'mysql',
  timezone: '-05:00', // hora de Lima
  logging: false, // pon console.log para ver las consultas SQL
  dialectOptions: {
    decimalNumbers: true, // devuelve los DECIMAL como número y no como texto
  },
  define: {
    underscored: true, // columnas en snake_case: piso_id, created_at...
  },
})

module.exports = sequelize
