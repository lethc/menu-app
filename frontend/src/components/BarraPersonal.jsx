import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import Marca from './Marca'
import { useAuth } from '../context/AuthContext'

const NOMBRE_ROL = { admin: 'Administración', mozo: 'Mozo', cocina: 'Cocina', caja: 'Caja' }
const SECCIONES_ADMIN = [
  { ruta: '/admin/platos', nombre: 'Carta', icono: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14' },
  { ruta: '/admin/inventario', nombre: 'Inventario', icono: 'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10' },
  { ruta: '/admin/mesas', nombre: 'Mesas y QR', icono: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h3v4h4v3h-7z M21 14v1' },
  { ruta: '/admin/cocinas', nombre: 'Equipo de cocina', icono: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0 M17 3l2 2 M7 3 5 5' },
  { ruta: '/cocina', nombre: 'Cocina', icono: 'M6 14a5 5 0 0 1-1-10q2-1 4 0a4 4 0 0 1 7 0 5 5 0 1 1 2 10v7H6z M6 17h12' },
  { ruta: '/mozo', nombre: 'Mozos', icono: 'M3 17h18 M5 15a7 7 0 0 1 14 0z M12 6V4 M4 21h8l6-4' },
  { ruta: '/caja', nombre: 'Caja', icono: 'M3 14h18v7H3z M6 14V8h11l2 6 M7 3h9v5H7z M14 17h4' },
  { ruta: '/admin/comprobantes', nombre: 'Comprobantes', icono: 'M6 3h9l4 4v14H6z M14 3v5h5 M9 13h7 M9 17h5' },
  { ruta: '/admin/reportes', nombre: 'Reportes', icono: 'M3 3v18h18 M7 17v-5 M12 17V7 M17 17V4' },
]

export default function BarraPersonal() {
  const { empleado, logout } = useAuth()
  const navigate = useNavigate()

  if (!empleado) return <Navigate to="/login" replace />

  function salir() {
    logout()
    navigate('/login')
  }

  const esAdmin = empleado.rol === 'admin'
  // Iniciales para el avatar: "Rosa Quispe" → "RQ"
  const iniciales = empleado.nombre.split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase()
  const fecha = new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })
  const usuario = (
    <div className="sesion-personal">
      <div className="usuario-personal">
        <span className="avatar" aria-hidden="true">{iniciales}</span>
        <span className="usuario-datos">
          <span className="nombre-personal">{empleado.nombre}</span>
          {/* La cocina se muestra con su nombre ("Cocina 2" o la de su piso); el resto, con su rol y piso */}
          <span className="rol-personal">
            {empleado.etiquetaCocina || `${NOMBRE_ROL[empleado.rol]}${empleado.Piso ? ` · ${empleado.Piso.nombre}` : ''}`}
          </span>
        </span>
      </div>
      <button type="button" className="boton-salir" onClick={salir} aria-label="Cerrar sesión" title="Cerrar sesión">
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3 M10 17l5-5-5-5 M15 12H4" />
        </svg>
      </button>
    </div>
  )

  return (
    <div className={esAdmin ? 'personal con-menu' : 'personal'}>
      {esAdmin && (
        <aside className="lateral">
          <Marca />
          <nav className="menu-personal" aria-label="Secciones de administración">
            {SECCIONES_ADMIN.map(({ ruta, nombre, icono }) => (
              <NavLink key={ruta} className="enlace-personal" to={ruta}>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d={icono} />
                </svg>
                {nombre}
              </NavLink>
            ))}
          </nav>
        </aside>
      )}

      <div className="principal">
        <header className="cabecera-personal">
          {esAdmin ? (
            <div className="saludo">
              <strong>Hola, {empleado.nombre.split(' ')[0]}</strong>
              <span>{fecha}</span>
            </div>
          ) : (
            <Marca />
          )}
          {usuario}
        </header>
        <main className="contenido-personal"><Outlet /></main>
      </div>
    </div>
  )
}
