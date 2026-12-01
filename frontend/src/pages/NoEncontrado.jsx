/**
 * PÁGINA: NoEncontrado
 * Se muestra cuando la URL no coincide con ninguna ruta (error 404).
 */
import { Link } from 'react-router-dom'

export default function NoEncontrado() {
  return (
    <div className="container text-center mt-5">
      <h1 className="h3">Página no encontrada</h1>
      <Link to="/login">Ir al inicio</Link>
    </div>
  )
}
