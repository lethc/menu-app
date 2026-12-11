/**
 * FOTOS DE LOS PLATOS
 * Las fotos se guardan como archivos en backend/uploads/platos (fuera de git);
 * en la base de datos solo queda el nombre del archivo.
 */
const { mkdir, writeFile, unlink } = require('node:fs/promises')
const { randomUUID } = require('node:crypto')
const path = require('node:path')

const CARPETA = path.resolve(__dirname, '../../uploads/platos')

// El tipo se reconoce por los primeros bytes del archivo, no por lo que diga el navegador.
function extension(datos) {
  if (datos.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg'
  if (datos.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (datos.toString('latin1', 0, 4) === 'RIFF' && datos.toString('latin1', 8, 12) === 'WEBP') return 'webp'
  return null
}

// Guarda la foto con un nombre al azar y devuelve ese nombre (null si no es una imagen).
async function guardarImagen(datos) {
  const tipo = Buffer.isBuffer(datos) ? extension(datos) : null
  if (!tipo) return null
  await mkdir(CARPETA, { recursive: true })
  const nombre = `${randomUUID()}.${tipo}`
  await writeFile(path.join(CARPETA, nombre), datos)
  return nombre
}

// Borra una foto anterior. Si el archivo ya no existe, no pasa nada.
async function borrarImagen(nombre) {
  if (nombre) await unlink(path.join(CARPETA, nombre)).catch(() => {})
}

// Convierte el plato de la base en el que se envía al navegador: "imagen" pasa a ser una URL.
// Las fotos se sirven bajo /api/publico para que también funcionen en el menú público (túnel).
function conImagen(plato) {
  const datos = plato.toJSON()
  return { ...datos, imagen: datos.imagen ? `/api/publico/imagenes/${datos.imagen}` : null }
}

module.exports = { CARPETA, guardarImagen, borrarImagen, conImagen }
