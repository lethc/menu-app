/**
 * CLIENTE HTTP (AXIOS) Y FUNCIONES DE AYUDA
 * Todas las páginas usan este archivo para hablar con el backend.
 * Así la URL base y el token se configuran en un solo lugar.
 */
import axios from 'axios'

// Cliente HTTP para hablar con el backend. Vite redirige /api al puerto 3001.
const api = axios.create({ baseURL: '/api' })

// Agrega el token JWT a cada petición si el empleado inició sesión.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Devuelve el mensaje de error que envía el backend, o uno genérico.
export function mensajeDeError(error) {
  return error.response?.data?.mensaje || 'No se pudo conectar con el servidor'
}

// Abre en otra pestaña un archivo que exige sesión (por ejemplo, el PDF de un comprobante).
// La pestaña se abre antes de pedir el archivo para que el navegador no la bloquee como ventana emergente.
export async function abrirArchivo(ruta) {
  const ventana = window.open('', '_blank')
  try {
    const { data } = await api.get(ruta, { responseType: 'blob' })
    const url = URL.createObjectURL(data)
    if (ventana) {
      ventana.location.href = url
    } else {
      // El navegador bloqueó la ventana nueva: se descarga el archivo en su lugar.
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = 'comprobante.pdf'
      enlace.click()
    }
    setTimeout(() => URL.revokeObjectURL(url), 120000)
  } catch (e) {
    ventana?.close()
    throw e
  }
}

// Descarga un archivo que exige sesión (XML o CDR para el contador).
export async function descargarArchivo(ruta, nombre) {
  const { data } = await api.get(ruta, { responseType: 'blob' })
  const url = URL.createObjectURL(data)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

// Formatea un monto en soles: 35 → "S/ 35.00"
export const soles = (monto) => `S/ ${Number(monto).toFixed(2)}`

export default api
