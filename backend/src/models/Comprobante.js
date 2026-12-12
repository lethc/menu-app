/**
 * MODELO: Comprobante → tabla "comprobantes"
 * Boleta (03) o factura (01) electrónica de una cuenta. Guarda lo que se envió a SUNAT (XML firmado),
 * lo que SUNAT respondió (CDR) y cómo se entregó al cliente.
 *
 * estado:
 *   pendiente → armado y firmado, aún no aceptado por SUNAT (se reintenta solo si fue un problema de red)
 *   aceptado  → SUNAT lo aceptó (tiene CDR): es válido
 *   rechazado → SUNAT lo rechazó: hay que corregir los datos y emitir de nuevo
 *   simulado  → modo de pruebas sin SUNAT: no tiene valor tributario
 *   anulado   → reservado para cuando se anule con una nota de crédito
 * modo: con qué configuración se emitió (así un comprobante de prueba nunca se confunde con uno real).
 */
const { DataTypes } = require('sequelize')
const sequelize = require('../config/database')

const Comprobante = sequelize.define(
  'Comprobante',
  {
    cuentaId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: 'cuentas', key: 'id' },
      onDelete: 'RESTRICT',
    },
    tipo: { type: DataTypes.STRING(2), allowNull: false }, // '01' factura, '03' boleta
    serie: { type: DataTypes.STRING(4), allowNull: false },
    numero: { type: DataTypes.INTEGER, allowNull: false },
    // Cliente: tipo de documento según SUNAT (1 DNI, 6 RUC, 4 carné, 7 pasaporte, 0 sin documento)
    docTipo: { type: DataTypes.STRING(1), allowNull: false },
    docNumero: { type: DataTypes.STRING(15), allowNull: false },
    clienteNombre: { type: DataTypes.STRING(150), allowNull: false },
    clienteDireccion: { type: DataTypes.STRING(200) },
    gravada: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    igv: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    total: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    emitidoEn: { type: DataTypes.DATE, allowNull: false },
    estado: {
      type: DataTypes.ENUM('pendiente', 'aceptado', 'rechazado', 'simulado', 'anulado'),
      allowNull: false,
      defaultValue: 'pendiente',
    },
    modo: { type: DataTypes.ENUM('simulado', 'beta', 'produccion'), allowNull: false },
    sunatCodigo: { type: DataTypes.STRING(12) },
    sunatMensaje: { type: DataTypes.STRING(600) },
    xml: { type: DataTypes.TEXT('medium') }, // XML firmado que se envió a SUNAT
    cdr: { type: DataTypes.TEXT('medium') }, // constancia de recepción (CDR) que devolvió SUNAT
    resumen: { type: DataTypes.STRING(80) }, // DigestValue de la firma (va en el código QR)
    // JSON con lo necesario para reimprimirlo igual: datos del emisor, líneas y tasa de IGV de ese momento.
    detalle: { type: DataTypes.TEXT('medium'), allowNull: false },
    intentos: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    proximoIntentoEn: { type: DataTypes.DATE },
    emitidoPorId: {
      type: DataTypes.INTEGER,
      references: { model: 'empleados', key: 'id' },
      onDelete: 'SET NULL',
    },
    // Entrega por correo: a dónde, cuándo lo pidió el cliente, cuándo se envió y el error si falló.
    correoDestino: { type: DataTypes.STRING(100) },
    correoPedidoEn: { type: DataTypes.DATE },
    correoEnviadoEn: { type: DataTypes.DATE },
    correoError: { type: DataTypes.STRING(255) },
  },
  {
    tableName: 'comprobantes',
    indexes: [{ unique: true, fields: ['modo', 'serie', 'numero'] }, { fields: ['estado'] }, { fields: ['cuenta_id'] }],
  },
)

module.exports = Comprobante
