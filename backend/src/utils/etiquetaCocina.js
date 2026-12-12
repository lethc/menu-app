/**
 * Nombre de una cocina. Función pura (sin base de datos) para poder usarla desde el modelo Empleado.
 *   por número (lo predeterminado) → "Cocina 2"
 *   por piso                       → "Cocina · Segundo piso"   (necesita el Piso cargado)
 * Sirve con un empleado de Sequelize o con un objeto plano.
 */
function etiquetaCocina(emp) {
  if (!emp) return null
  if (emp.rol === 'admin') return 'Administración'
  if (emp.cocinaEtiqueta === 'piso' && emp.Piso?.nombre) return `Cocina · ${emp.Piso.nombre}`
  return emp.cocinaNumero ? `Cocina ${emp.cocinaNumero}` : 'Cocina'
}

module.exports = etiquetaCocina
