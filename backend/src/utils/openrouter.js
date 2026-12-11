/**
 * CONEXIÓN CON OPENROUTER (INTELIGENCIA ARTIFICIAL)
 * La usan el asistente de Reportes (administración) y el chat de la carta (clientes).
 * La clave vive solo en el backend (.env); el navegador nunca la recibe.
 */
const MODELO_PREDETERMINADO = 'openai/gpt-4.1-mini'

// Cadena vacía = el asistente no está configurado.
const claveOpenRouter = () => process.env.OPENROUTER_API_KEY?.trim() || ''

// Devuelve { texto } o, si algo falla, { estado, mensaje } listo para responder.
async function solicitarModelo(clave, signal, reglas, datos, maxTokens, opciones = {}) {
  try {
    const respuesta = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL?.trim() || MODELO_PREDETERMINADO,
        temperature: 0,
        max_completion_tokens: maxTokens,
        ...opciones,
        messages: [
          { role: 'system', content: reglas },
          { role: 'user', content: JSON.stringify(datos) },
        ],
      }),
      signal,
    })

    if (respuesta.status === 429) {
      return { estado: 429, mensaje: 'OpenRouter está limitando las consultas. Intenta en unos segundos.' }
    }
    if (respuesta.status === 402) {
      return { estado: 503, mensaje: 'OpenRouter indicó que la cuenta no tiene saldo suficiente.' }
    }
    if (respuesta.status === 401 || respuesta.status === 403) {
      return { estado: 502, mensaje: 'OpenRouter rechazó la solicitud. Revisa la clave y sus permisos.' }
    }
    if (!respuesta.ok) {
      return { estado: 502, mensaje: 'OpenRouter no pudo responder. Revisa el modelo configurado o inténtalo más tarde.' }
    }

    const resultado = await respuesta.json()
    const texto = resultado.choices?.[0]?.message?.content
    if (typeof texto !== 'string' || !texto.trim()) {
      return { estado: 502, mensaje: 'OpenRouter devolvió una respuesta vacía.' }
    }
    return { texto: texto.trim() }
  } catch (error) {
    if (error.name === 'TimeoutError') {
      return { estado: 504, mensaje: 'OpenRouter tardó demasiado. Vuelve a intentar la consulta.' }
    }
    return { estado: 502, mensaje: 'No se pudo obtener una respuesta de OpenRouter.' }
  }
}

module.exports = { claveOpenRouter, solicitarModelo }
