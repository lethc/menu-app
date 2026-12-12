/**
 * COMPONENTE: MisPedidos
 * Seguimiento de los pedidos de la mesa. Se actualiza solo cada 5 segundos
 * para que el cliente vea cuándo su comida pasa a "En preparación" y "Listo",
 * sin tener que llamar al mozo para preguntar.
 */
import { useState } from 'react'
import api, { mensajeDeError, soles } from '../../api'
import { ESTADOS_PEDIDO, hora } from '../../estados'
import useIntervalo from '../../hooks/useIntervalo'

// Pasos que recorre un pedido. "Esperando al mozo" solo aparece en el primer pedido de la mesa.
const PASOS = [
  { estados: ['por_confirmar', 'pendiente'], texto: 'Recibido' },
  { estados: ['en_preparacion'], texto: 'Preparando' },
  { estados: ['listo'], texto: 'Listo' },
  { estados: ['entregado'], texto: 'En tu mesa' },
]

function Progreso({ estado }) {
  const actual = PASOS.findIndex((p) => p.estados.includes(estado))
  return (
    <ol className="progreso" aria-label="Avance del pedido">
      {PASOS.map((paso, i) => (
        <li key={paso.texto} className={i < actual ? 'hecho' : i === actual ? 'actual' : ''} aria-current={i === actual ? 'step' : undefined}>
          {paso.texto}
        </li>
      ))}
    </ol>
  )
}

export default function MisPedidos({ token }) {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState('')

  async function cargar() {
    try {
      const { data } = await api.get(`/publico/mesas/${token}/pedidos`)
      setDatos(data)
      setError('') // si antes falló y ahora respondió, se quita el aviso
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  useIntervalo(cargar, 5000) // carga al abrir y luego cada 5 segundos

  if (!datos) return <p className="text-muted">{error || 'Cargando tus pedidos…'}</p>
  if (datos.pedidos.length === 0) {
    return (
      <div className="vacio">
        <span className="vacio-icono" aria-hidden="true">🕒</span>
        <p>Aquí verás cómo avanza tu pedido cuando lo envíes a la cocina.</p>
      </div>
    )
  }

  return (
    <>
      {error && <div className="alert alert-warning py-2 small">Sin conexión, reintentando…</div>}

      {datos.pedidos.map((pedido) => {
        const estado = ESTADOS_PEDIDO[pedido.estado] // texto y color del estado, ej. { texto: 'Recibido', color: 'secondary' }
        return (
          <div key={pedido.id} className="card mb-3">
            <div className="card-header d-flex justify-content-between align-items-center">
              <small className="text-muted">Pedido de las {hora(pedido.createdAt)}</small>
              <span className={`badge text-bg-${estado.color}`}>{estado.texto}</span>
            </div>
            {pedido.estado !== 'cancelado' && <Progreso estado={pedido.estado} />}
            <ul className="list-group list-group-flush">
              {pedido.detalles.map((d) => (
                <li key={d.id} className="list-group-item d-flex justify-content-between">
                  <span>
                    {d.cantidad} × {d.Plato.nombre}
                  </span>
                  <span className="text-muted">{soles(d.cantidad * d.precioUnitario)}</span>
                </li>
              ))}
            </ul>
            {pedido.nota && <div className="card-footer small">✎ {pedido.nota}</div>}
          </div>
        )
      })}

      <div className="d-flex justify-content-between fs-5 fw-bold pt-2">
        <span>Total consumido</span>
        <span>{soles(datos.total)}</span>
      </div>
    </>
  )
}
