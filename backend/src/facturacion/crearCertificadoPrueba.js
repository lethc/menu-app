/**
 * Genera un certificado digital de PRUEBA para el ambiente beta de SUNAT.
 *   npm run facturacion:certificado-prueba            (crea backend/certs/prueba.pfx)
 *   npm run facturacion:certificado-prueba -- --forzar (reemplaza el que exista)
 * No sirve para producción: allí hace falta el certificado real del restaurante.
 */
require('dotenv').config({ quiet: true })
const fs = require('node:fs')
const path = require('node:path')
const { leerConfig } = require('./config')
const { generarCertificadoPrueba } = require('./certificado')

const cfg = leerConfig()
if (cfg.modo === 'produccion') {
  console.error('✘ Estás en modo producción: aquí se usa el certificado real del restaurante, no uno de prueba.')
  process.exit(1)
}
const { ruta, clave } = cfg.certificado
if (fs.existsSync(ruta) && !process.argv.includes('--forzar')) {
  console.log(`✔ Ya existe ${path.relative(process.cwd(), ruta)} (usa --forzar para crear uno nuevo)`)
  process.exit(0)
}
generarCertificadoPrueba(ruta, clave)
console.log(`✔ Certificado de prueba creado en ${path.relative(process.cwd(), ruta)} (vale 2 años; solo para SUNAT beta)`)
