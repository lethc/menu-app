/**
 * COMPONENTE: RutaProtegida
 * "Guardia" de las páginas del personal:
 *   - Si no inició sesión → lo envía a /login
 *   - Si su rol no tiene permiso → lo envía a la página de su rol
 *   - Si todo está bien → muestra la página (<Outlet />)
 * Importante: esto solo mejora la experiencia. La seguridad real está en el backend
 * (verificarToken y permitirRoles), porque el código del navegador se puede modificar.
 */
import { Navigate, Outlet } from 'react-router-dom'
import { INICIO_POR_ROL, useAuth } from '../context/AuthContext'

export default function RutaProtegida({ roles }) {
  const { empleado } = useAuth()

  if (!empleado) return <Navigate to="/login" replace />
  if (!roles.includes(empleado.rol)) return <Navigate to={INICIO_POR_ROL[empleado.rol]} replace />

  return <Outlet />
}
