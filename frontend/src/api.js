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

// Formatea un monto en soles: 35 → "S/ 35.00"
export const soles = (monto) => `S/ ${Number(monto).toFixed(2)}`

export default api
