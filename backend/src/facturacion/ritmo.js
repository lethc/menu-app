/**
 * Límite simple de usos por ventana de tiempo (en memoria): evita que alguien llene de correos
 * una dirección ajena o pruebe datos sin parar. Devuelve true si todavía puede hacerlo.
 */
const usos = new Map()

function permitido(clave, maximo, ventanaMs) {
  const ahora = Date.now()
  const recientes = (usos.get(clave) || []).filter((t) => ahora - t < ventanaMs)
  if (recientes.length >= maximo) {
    usos.set(clave, recientes)
    return false
  }
  recientes.push(ahora)
  usos.set(clave, recientes)
  // Limpieza ocasional para que el mapa no crezca sin fin.
  if (usos.size > 5000) for (const [k, v] of usos) if (!v.some((t) => ahora - t < ventanaMs)) usos.delete(k)
  return true
}

module.exports = { permitido }
