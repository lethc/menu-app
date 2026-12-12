/**
 * PUNTO DE ENTRADA DEL FRONTEND
 * Monta la aplicación React dentro del <div id="root"> de index.html y la envuelve con:
 *   - BrowserRouter → permite navegar entre páginas sin recargar (React Router)
 *   - AuthProvider  → comparte la sesión del empleado con todos los componentes
 * También importa los estilos de Bootstrap una sola vez para toda la app.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import 'bootstrap/dist/css/bootstrap.min.css'
import '@fontsource-variable/plus-jakarta-sans' // tipografía de la app (se sirve desde el propio proyecto)
import '@fontsource-variable/source-serif-4' // serif del nombre en el logo
import './tema.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
