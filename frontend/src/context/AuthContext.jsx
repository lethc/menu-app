/**
 * CONTEXTO DE AUTENTICACIÓN (SESIÓN DEL EMPLEADO)
 * Un "contexto" de React permite compartir datos con cualquier componente
 * sin pasarlos de padre a hijo por props.
 * Aquí se guarda quién inició sesión y se exponen las funciones login() y logout().
 * El token y los datos del empleado se guardan en localStorage para que la sesión
 * siga activa aunque se recargue la página.
 */
import { createContext, useContext, useState } from 'react'
import api from '../api'

const AuthContext = createContext(null)

function leerEmpleadoGuardado() {
  const guardado = localStorage.getItem('empleado')
  return guardado ? JSON.parse(guardado) : null
}

export function AuthProvider({ children }) {
  // Al iniciar, se recupera la sesión guardada (si la hay) para no pedir login otra vez.
  const [empleado, setEmpleado] = useState(leerEmpleadoGuardado)

  // Pide el token al backend y lo guarda; desde entonces api.js lo envía en cada petición.
  async function login(email, password) {
    const { data } = await api.post('/auth/login', { email, password })
    localStorage.setItem('token', data.token)
    localStorage.setItem('empleado', JSON.stringify(data.empleado))
    setEmpleado(data.empleado)
    return data.empleado
  }

  function logout() {
    localStorage.removeItem('token')
    localStorage.removeItem('empleado')
    setEmpleado(null)
  }

  return <AuthContext.Provider value={{ empleado, login, logout }}>{children}</AuthContext.Provider>
}

// Hook para leer la sesión desde cualquier componente: const { empleado, logout } = useAuth()
export const useAuth = () => useContext(AuthContext)

// Página de inicio de cada rol después de ingresar.
export const INICIO_POR_ROL = {
  admin: '/admin/platos',
  mozo: '/mozo',
  cocina: '/cocina',
  caja: '/caja',
}
