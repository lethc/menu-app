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
  if (llamadas.length === 0) return <p className="nada">Nadie está llamando ahora.</p>

  return (
    <div className="mb-2">
      {llamadas.map((llamada) => {
        const minutos = minutosDesde(llamada.createdAt)
        const atrasada = llamada.estado === 'pendiente' && minutos >= MINUTOS_ALERTA
        const voyYo = llamada.atendidaPor?.id === empleadoId // para mostrar "va tú" en vez de su nombre

        return (
          <div key={llamada.id} className={`llamada ${atrasada ? 'atrasada' : ''}`}>
            <div className="d-flex align-items-center gap-3">
              <span className="llamada-icono" aria-hidden="true">{llamada.motivo === 'cuenta' ? '🧾' : '🔔'}</span>
              <div>
                <div className="fw-bold">
                  Mesa {llamada.Mesa.numero} · {MOTIVOS_LLAMADA[llamada.motivo]}
                </div>
                <small className="text-muted">
                  {llamada.Mesa.Piso.nombre} · hace {minutos} min
                  {llamada.atendidaPor && ` · va ${voyYo ? 'tú' : llamada.atendidaPor.nombre}`}
                </small>
              </div>
            </div>

            {llamada.estado === 'pendiente' ? (
              <button type="button" className="btn btn-primary" onClick={() => onCambiar(llamada, 'en_camino')}>
                Voy
              </button>
            ) : (
              <button type="button" className="btn btn-outline-success" onClick={() => onCambiar(llamada, 'atendida')}>
                Atendida
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
