/**
 * CONFIGURACIÓN DE VITE
 * Vite es la herramienta que ejecuta el frontend en desarrollo (npm run dev)
 * y lo empaqueta para producción (npm run build).
 */
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true, // permite abrir la app desde un celular en la misma red WiFi
    // Las llamadas a /api se envían al backend: así no hay problemas de CORS en desarrollo.
    proxy: {
      '/api': process.env.API_PROXY_TARGET || 'http://localhost:3001',
    },
  },
})
