/**
 * MODELO: SerieComprobante → tabla "series_comprobante"
 * Lleva el último número emitido de cada serie (B001, F001…). SUNAT exige numeración correlativa
 * sin saltos: el número se toma con la fila bloqueada para que dos cierres a la vez no repitan número.
 * Cada modo (simulado, beta, producción) lleva su propia numeración: así las pruebas nunca gastan
 * números de la serie real.
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const SerieComprobante = sequelize.define(
  'SerieComprobante',
  {
    tipo: { type: DataTypes.STRING(2), allowNull: false },
    serie: { type: DataTypes.STRING(4), allowNull: false },
    modo: { type: DataTypes.ENUM('simulado', 'beta', 'produccion'), allowNull: false },
    ultimoNumero: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: 'series_comprobante', indexes: [{ unique: true, fields: ['modo', 'tipo', 'serie'] }] },
)

module.exports = SerieComprobante
