/**
 * RUTAS DE LA APLICACIÓN
 * Define qué página se muestra según la URL:
 *   /mesa/:token → carta del cliente (pública, se abre desde el QR)
 *   /login       → ingreso del personal
 *   /admin/...   → administración (solo admin): carta, inventario, mesas y QR, reportes
 *   /mozo, /cocina, /caja → paneles de cada rol
 * Las rutas del personal están "anidadas": primero pasan por BarraPersonal
 * (barra superior) y luego por RutaProtegida (revisa el rol) antes de mostrar la página.
 */
import { Navigate, Route, Routes } from 'react-router-dom'
import BarraPersonal from './components/BarraPersonal'
import RutaProtegida from './components/RutaProtegida'
import Login from './pages/Login'
import NoEncontrado from './pages/NoEncontrado'
import Carta from './pages/cliente/Carta'
import Comprobante from './pages/cliente/Comprobante'
import Platos from './pages/admin/Platos'
import Mesas from './pages/admin/Mesas'
import PanelMozo from './pages/mozo/PanelMozo'
import PanelCocina from './pages/cocina/PanelCocina'
import PanelCaja from './pages/caja/PanelCaja'
import Reportes from './pages/admin/Reportes'
import Inventario from './pages/admin/Inventario'
import EquipoCocina from './pages/admin/EquipoCocina'
import Comprobantes from './pages/admin/Comprobantes'

// Cada <Route> asocia una URL (path) con el componente que se muestra (element).
export default function App() {
  return (
    <Routes>
      {/* Cliente: entra escaneando el QR de su mesa, sin login */}
      <Route path="/mesa/:token" element={<Carta />} />
      {/* Cliente: vuelve a ver su boleta o factura con el enlace privado de su cuenta */}
      <Route path="/comprobante/:codigo" element={<Comprobante />} />

      {/* Personal */}
      <Route path="/login" element={<Login />} />

      <Route element={<BarraPersonal />}>
        <Route element={<RutaProtegida roles={['admin']} />}>
          <Route path="/admin/platos" element={<Platos />} />
          <Route path="/admin/inventario" element={<Inventario />} />
          <Route path="/admin/mesas" element={<Mesas />} />
          <Route path="/admin/cocinas" element={<EquipoCocina />} />
          <Route path="/admin/reportes" element={<Reportes />} />
          <Route path="/admin/comprobantes" element={<Comprobantes />} />
        </Route>
        <Route element={<RutaProtegida roles={['mozo', 'admin']} />}>
          <Route path="/mozo" element={<PanelMozo />} />
        </Route>
        <Route element={<RutaProtegida roles={['cocina', 'admin']} />}>
          <Route path="/cocina" element={<PanelCocina />} />
        </Route>
        <Route element={<RutaProtegida roles={['caja', 'admin']} />}>
          <Route path="/caja" element={<PanelCaja />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<NoEncontrado />} />
    </Routes>
  )
}
