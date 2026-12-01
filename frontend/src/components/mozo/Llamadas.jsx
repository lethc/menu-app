/**
 * COMPONENTE: Llamadas (panel del mozo)
 * Lista de clientes que llamaron al mozo o pidieron la cuenta, de la más antigua a la más nueva.
 *   - "Voy": avisa al cliente y a los compañeros que esta llamada ya la atiende él.
 *   - "Atendida": cierra la llamada.
 * Si una llamada lleva 3 minutos o más sin respuesta, se marca en rojo. Así el
 * encargado (que ve los 3 pisos) detecta las mesas desatendidas.
 */
import { MOTIVOS_LLAMADA, minutosDesde } from '../../estados'

const MINUTOS_ALERTA = 3

export default function Llamadas({ llamadas, empleadoId, onCambiar }) {
  if (llamadas.length === 0) return <p className="text-muted">No hay llamadas.</p>

  return (
    <ul className="list-group mb-2">
      {llamadas.map((llamada) => {
        const minutos = minutosDesde(llamada.createdAt)
        const atrasada = llamada.estado === 'pendiente' && minutos >= MINUTOS_ALERTA
        const voyYo = llamada.atendidaPor?.id === empleadoId // para mostrar "va tú" en vez de su nombre

        return (
          <li
            key={llamada.id}
            className={`list-group-item d-flex justify-content-between align-items-center ${atrasada ? 'list-group-item-danger' : ''}`}
          >
            <div>
              <div className="fw-semibold">
                Mesa {llamada.Mesa.numero} · {MOTIVOS_LLAMADA[llamada.motivo]}
              </div>
              <small className="text-muted">
                {llamada.Mesa.Piso.nombre} · hace {minutos} min
                {llamada.atendidaPor && ` · va ${voyYo ? 'tú' : llamada.atendidaPor.nombre}`}
              </small>
            </div>

            {llamada.estado === 'pendiente' ? (
              <button type="button" className="btn btn-primary" onClick={() => onCambiar(llamada, 'en_camino')}>
                Voy
              </button>
            ) : (
              <button type="button" className="btn btn-success" onClick={() => onCambiar(llamada, 'atendida')}>
                Atendida
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
