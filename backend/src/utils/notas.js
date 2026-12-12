/**
 * FILTRO DE NOTAS ABSURDAS PARA LA COCINA
 * Rechaza notas que quitan lo que define al plato ("arroz chaufa sin arroz", "salchipapa sin papa"):
 * la cocina no puede cumplirlas y solo generan reclamos.
 *
 * Qué es "esencial" en un plato (sin tocar la base de datos, con lo que ya existe):
 *   1. Las palabras de su nombre (arroz, chaufa, pollo…). También cuenta como parte del nombre una
 *      palabra que termina el nombre de una palabra compuesta: "papa" en "salchipapa".
 *   2. El ingrediente principal de su receta: el de mayor cantidad (kg o l), con sus empates.
 *      Así "ceviche sin pescado" o "lomo saltado sin lomo" también se detectan.
 * Lo demás (cebolla, ají, sal, salsa, papas de acompañamiento…) sí se puede quitar.
 *
 * Es una regla fija y no una consulta a la IA: da siempre la misma respuesta, no cuesta nada
 * y funciona aunque no haya clave de OpenRouter.
 */
const { Ingrediente, Insumo } = require('../models')

// Palabras sin significado propio: se ignoran al comparar nombres y notas.
const RELLENO = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'a', 'al', 'con', 'para', 'por', 'en',
  'nada', 'ningun', 'ninguna', 'todo', 'toda', 'poco', 'poca', 'mucho', 'mucha', 'ni', 'y', 'o', 'e', 'que', 'mi', 'su',
])
// Palabras que describen pero no definen un plato o un insumo.
const DESCRIPTORES = new Set([
  'clasico', 'clasica', 'limena', 'limeno', 'mixta', 'mixto', 'mixtos', 'mixtas', 'fresco', 'fresca', 'amarillo',
  'amarilla', 'blanco', 'blanca', 'rojo', 'roja', 'morado', 'morada', 'chino', 'china', 'canarios', 'guiso', 'jarra',
  'natural', 'especial', 'casero', 'casera', 'grande', 'chico', 'chica',
])

const sinTildes = (texto) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const palabras = (texto) => sinTildes(texto).match(/[a-z]+/g) ?? []
// Palabra del cliente tal como la escribió (con tildes), para mostrarla en el mensaje.
const original = (texto, palabra) =>
  ((texto.match(/\p{L}+/gu) ?? []).find((p) => sinTildes(p) === palabra) ?? palabra).toLowerCase()
// "papa" y "papas", "limón" y "limones" cuentan como la misma palabra.
const iguales = (a, b) => a === b || a + 's' === b || a === b + 's' || a + 'es' === b || a === b + 'es'
const significativas = (texto, minimo = 3) =>
  palabras(texto).filter((p) => p.length >= minimo && !RELLENO.has(p) && !DESCRIPTORES.has(p))

// Receta de cada plato, en una sola consulta: Map(platoId → [{ nombre, unidad, cantidad }]).
async function recetas(ids) {
  if (ids.length === 0) return new Map()
  const lineas = await Ingrediente.findAll({
    where: { platoId: ids },
    attributes: ['platoId', 'cantidad'],
    include: [{ model: Insumo, attributes: ['nombre', 'unidad'] }],
  })
  const mapa = new Map()
  for (const l of lineas) {
    if (!mapa.has(l.platoId)) mapa.set(l.platoId, [])
    mapa.get(l.platoId).push({ nombre: l.Insumo.nombre, unidad: l.Insumo.unidad, cantidad: Number(l.cantidad) })
  }
  return mapa
}

// Lo que no se le puede quitar a un plato: sus palabras esenciales.
function esenciales(plato, receta = []) {
  const palabrasNombre = significativas(plato.nombre, 4)
  // Ingrediente principal: el de mayor cantidad entre los que se miden en kg o l (si no hay, entre todos).
  const medibles = receta.filter((i) => ['kg', 'l'].includes(i.unidad))
  const candidatos = medibles.length ? medibles : receta
  const maximo = Math.max(0, ...candidatos.map((i) => i.cantidad))
  const principales = candidatos.filter((i) => i.cantidad >= maximo * 0.95)
  const deReceta = principales.flatMap((i) => significativas(i.nombre, 3))
  return { palabrasNombre, palabrasReceta: [...new Set(deReceta)] }
}

function esEsencial(palabra, { palabrasNombre, palabrasReceta }) {
  if (palabra.length < 3) return false
  if ([...palabrasNombre, ...palabrasReceta].some((p) => iguales(p, palabra))) return true
  // Palabra compuesta del nombre: "papa" dentro de "salchipapa".
  const formas = [palabra, palabra.replace(/(es|s)$/, '')].filter((f) => f.length >= 4)
  return formas.some((f) => palabrasNombre.some((p) => p.length > f.length && p.endsWith(f)))
}

// Qué le pide quitar el cliente en un fragmento: "sin cebolla ni ají" → ["cebolla", "aji"].
const NEGACIONES = [
  /\bsin\s+([^,;.:?!]+)/g,
  /\bno\s+(?:le\s+)?(?:pongas?|pongan|echar?|echen|lleve|lleves|agregues?|quiero)\s+([^,;.:?!]+)/g,
  /\bquit(?:a|ar|en|ale)\s+([^,;.:?!]+)/g,
]
function quitados(fragmento) {
  const texto = sinTildes(fragmento)
  const terminos = []
  let resto = texto
  for (const regex of NEGACIONES) {
    for (const [coincidencia, cola] of texto.matchAll(regex)) {
      resto = resto.replace(coincidencia, ' ')
      // "sin arroz con pollo" → solo "arroz"; "sin cebolla ni aji" → dos cosas distintas.
      const hasta = cola.split(/\s+(?:pero|con|bien|y bien|de|del|a|al|en|para|por)\s/)[0]
      for (const parte of hasta.split(/\s+(?:ni|y|o|e)\s+/)) terminos.push(parte)
    }
  }
  return { terminos, resto }
}

// ¿Nombra el fragmento a este plato? Basta con la mayoría de las palabras de su nombre
// ("arroz chaufa" nombra a "Arroz chaufa de pollo", pero "arroz" solo no nombra a "Arroz con mariscos").
function coincidencia(texto, plato) {
  const suyas = significativas(plato.nombre, 4)
  const dichas = palabras(texto)
  const presentes = suyas.filter((p) => dichas.some((d) => iguales(d, p)))
  const nombrado = suyas.length > 0 && presentes.length >= Math.ceil(suyas.length * 0.6)
  return { nombrado, presentes, proporcion: suyas.length ? presentes.length / suyas.length : 0 }
}
const nombra = (texto, plato) => coincidencia(texto, plato).nombrado

// Los platos que el texto nombra. Si dos platos comparten las palabras dichas ("arroz con pollo" también
// parece "Arroz chaufa de pollo"), se queda el que coincide mejor.
function platosNombrados(texto, platos) {
  const candidatos = platos.map((plato) => ({ plato, ...coincidencia(texto, plato) })).filter((c) => c.nombrado)
  return candidatos
    .filter((a) => !candidatos.some((b) => (b.proporcion > a.proporcion || b.presentes.length > a.presentes.length) && a.presentes.every((p) => b.presentes.includes(p))))
    .map((c) => c.plato)
}

/**
 * Revisa un texto (la nota del pedido, o lo que escribe el cliente en el chat).
 *   pedido: platos del pedido. Si el fragmento no nombra ningún plato, se aplica a todos ellos.
 *   carta:  platos de la carta. Si el fragmento nombra uno, se revisa contra ese plato.
 *   soloNombrados: no usar el pedido como respaldo (para preguntas sueltas como "¿algo sin arroz?").
 * Devuelve null si está bien, o { plato, termino, mensaje } con lo primero absurdo que encuentre.
 */
async function revisarNota(texto, { pedido = [], carta = [], soloNombrados = false } = {}) {
  if (typeof texto !== 'string' || !texto.trim()) return null
  const todos = [...new Map([...carta, ...pedido].map((p) => [p.id, p])).values()]
  const porPlato = await recetas(todos.map((p) => p.id))

  for (const fragmento of texto.split(/[;.\n]+/)) {
    const { terminos, resto } = quitados(fragmento)
    if (terminos.length === 0) continue
    const nombrados = platosNombrados(resto, todos)
    const aplicables = nombrados.length ? nombrados : soloNombrados ? [] : pedido
    for (const plato of aplicables) {
      const reglas = esenciales(plato, porPlato.get(plato.id))
      for (const termino of terminos) {
        const quitada = significativas(termino).find((p) => esEsencial(p, reglas))
        if (!quitada) continue
        const palabra = original(fragmento, quitada)
        const ayuda = nombrados.length ? '' : ` Si te referías a otro plato, escribe su nombre en la nota (por ejemplo «Lomo saltado: sin ${palabra}»).`
        return {
          plato,
          termino: palabra,
          mensaje: `«${plato.nombre}» no se puede preparar sin ${palabra}: es parte esencial del plato. Pídelo completo o elige otro plato.${ayuda}`,
        }
      }
    }
  }
  return null
}

// Palabras de lo que el texto pide quitar o evitar: "otro plato sin arroz" → ["arroz"].
function ingredientesEvitados(texto) {
  if (typeof texto !== 'string') return []
  const { terminos } = quitados(texto)
  return [...new Set(terminos.flatMap((termino) => significativas(termino)))]
}

// ¿La receta (lista de nombres de insumos) lleva alguna de esas palabras?
function llevaAlguno(ingredientes, palabrasEvitadas) {
  const suyas = ingredientes.flatMap((nombre) => significativas(nombre))
  return palabrasEvitadas.some((p) => suyas.some((s) => iguales(s, p)))
}

module.exports = { revisarNota, ingredientesEvitados, llevaAlguno, nombra, palabras, iguales, significativas, quitados }
