/**
 * PÁGINA: Carta del cliente (/mesa/:token)
 * Es lo que ve el cliente al escanear el QR de su mesa.
 * 1. Lee el token de la URL con useParams().
 * 2. Pide al backend la mesa y los platos disponibles.
 * 3. Muestra los platos agrupados por categoría.
 * En la fase 2 se agregan el carrito, el envío del pedido y su seguimiento.
 */
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import api, { mensajeDeError, soles } from '../../api'

export default function Carta() {
  const { token } = useParams()
  // Estados: datos = respuesta del backend (null mientras carga), error = mensaje si falla.
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  // useEffect se ejecuta al abrir la página (y si cambia el token): carga la carta.
  useEffect(() => {
    api
      .get(`/publico/mesas/${token}`)
      .then((res) => setDatos(res.data))
      .catch((e) => setError(mensajeDeError(e)))
  }, [token])

  // Mientras no hay datos se muestra un mensaje; así evitamos leer datos.mesa cuando aún es null.
  if (error) return <div className="container mt-5 alert alert-warning">{error}</div>
  if (!datos) return <div className="container mt-5 text-muted">Cargando carta…</div>

  // Agrupa los platos por categoría: { Entradas: [...], Fondos: [...] }
  const porCategoria = {}
  for (const plato of datos.platos) {
    porCategoria[plato.categoria] ??= []
    porCategoria[plato.categoria].push(plato)
  }

  return (
    <div className="container py-4" style={{ maxWidth: 640 }}>
      <header className="mb-4">
        <h1 className="h3 mb-0">Mesa {datos.mesa.numero}</h1>
        <small className="text-muted">{datos.mesa.Piso.nombre}</small>
      </header>

      {Object.entries(porCategoria).map(([categoria, platos]) => (
        <section key={categoria} className="mb-4">
          <h2 className="h5 border-bottom pb-2">{categoria}</h2>
          <ul className="list-group">
            {platos.map((plato) => (
              <li key={plato.id} className="list-group-item d-flex justify-content-between align-items-start">
                <div>
                  <div className="fw-semibold">{plato.nombre}</div>
                  {plato.descripcion && <small className="text-muted">{plato.descripcion}</small>}
                </div>
                <span className="fw-semibold text-nowrap ms-3">{soles(plato.precio)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <div className="alert alert-info small">Próximamente: pedir, llamar al mozo y pagar desde aquí.</div>
    </div>
  )
}
