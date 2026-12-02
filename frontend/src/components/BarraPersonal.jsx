/**
 * COMPONENTE: BarraPersonal
 * Barra superior común a todas las pantallas del personal:
 * muestra el rol, el piso (si es mozo), el nombre y el botón "Salir".
 * Debajo dibuja la página actual con <Outlet /> (patrón "layout" de React Router).
 */
import { Link, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const NOMBRE_ROL = { admin: 'Administración', mozo: 'Mozo', cocina: 'Cocina', caja: 'Caja' }

export default function BarraPersonal() {
  const { empleado, logout } = useAuth()
  const navigate = useNavigate()

  if (!empleado) return <Navigate to="/login" replace />

  function salir() {
    logout()
    navigate('/login')
  }

  return (
    <>
      <nav className="navbar navbar-dark bg-dark mb-4">
        <div className="container">
          <span className="navbar-brand">
            {NOMBRE_ROL[empleado.rol]}
            {empleado.Piso && <small className="text-secondary ms-2">· {empleado.Piso.nombre}</small>}
          </span>

          {empleado.rol === 'admin' && (
            <div className="d-flex gap-3 me-auto ms-3">
              <Link className="nav-link text-light" to="/admin/platos">
                Carta
              </Link>
              <Link className="nav-link text-light" to="/admin/mesas">
                Mesas y QR
              </Link>
              <Link className="nav-link text-light" to="/cocina">
                Cocina
              </Link>
              <Link className="nav-link text-light" to="/mozo">
                Mozos
              </Link>
              <Link className="nav-link text-light" to="/caja">
                Caja
              </Link>
              <Link className="nav-link text-light" to="/admin/reportes">
                Reportes
              </Link>
            </div>
          )}

          <div className="d-flex align-items-center gap-3">
            <span className="text-light small">{empleado.nombre}</span>
            <button type="button" className="btn btn-outline-light btn-sm" onClick={salir}>
              Salir
            </button>
          </div>
        </div>
      </nav>
      <main className="container pb-5">
        <Outlet />
      </main>
    </>
  )
}
