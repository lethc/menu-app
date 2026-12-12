/**
 * COMPONENTE: LlamarMozo
 * Botones "Llamar al mozo" y "Pedir la cuenta" para el cliente.
 * Después de tocar uno, muestra el estado de la llamada y se actualiza cada 5 segundos:
 *   - pendiente → "Avisamos al mozo de tu piso…"
 *   - en_camino → "Diego va en camino"
 * Cuando el mozo la marca como atendida, vuelven a aparecer los botones.
 * "Pedir la cuenta" está desactivado hasta que el mozo entregue el primer pedido (el servidor también lo exige):
 * así nadie llama al mozo a cobrar una mesa que todavía no comió.
 */
import { useState } from 'react'
import api, { mensajeDeError } from '../../api'
import useIntervalo from '../../hooks/useIntervalo'

export default function LlamarMozo({ token }) {
  const [llamada, setLlamada] = useState(null) // llamada activa o null
  const [motivoSinCuenta, setMotivoSinCuenta] = useState('') // por qué aún no puede pedir la cuenta ('' = ya puede)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function cargar() {
    try {
      const { data } = await api.get(`/publico/mesas/${token}/llamadas`)
      setLlamada(data.llamada)
      setMotivoSinCuenta(data.motivoSinCuenta ?? '')
    } catch {
      // Si falla la consulta se mantiene lo último que se mostró; se reintenta en 5 s.
    }
  }

  useIntervalo(cargar, 5000)

  async function llamar(motivo) {
    setEnviando(true)
    setError('')
    try {
      await api.post(`/publico/mesas/${token}/llamadas`, { motivo })
      await cargar() // muestra el estado al instante, sin esperar los 5 s
    } catch (e) {
      setError(mensajeDeError(e))
    } finally {
      setEnviando(false)
    }
  }

  // Hay una llamada activa: se muestra su estado.
  if (llamada) {
    const motivo = llamada.motivo === 'cuenta' ? 'Pediste la cuenta' : 'Llamaste al mozo'
    // Solo el primer nombre del mozo: "Diego Castillo" → "Diego"
    // "?." (encadenamiento opcional): si todavía ningún mozo tomó la llamada, atendidaPor es null
    // y en lugar de dar error devuelve undefined.
    const mozo = llamada.atendidaPor?.nombre.split(' ')[0]
    return (
      <div className={`aviso-mesa ${llamada.estado === 'en_camino' ? '' : 'esperando'}`} role="status">
        <span aria-hidden="true">{llamada.estado === 'en_camino' ? '🏃' : '🔔'}</span>
        <div>
          <strong>{motivo}.</strong>{' '}
          {llamada.estado === 'en_camino' ? `${mozo} va en camino.` : 'Avisamos al mozo de tu piso…'}
          {llamada.motivo !== 'cuenta' && !motivoSinCuenta && (
            <button type="button" className="btn btn-link btn-sm p-0 ms-2 align-baseline" onClick={() => llamar('cuenta')}>
              Pedir la cuenta
            </button>
          )}
        </div>
      </div>
    )
  }

  // No hay llamada activa: se muestran los botones.
  return (
    <div>
      <div className="acciones-mesa">
        <button type="button" className="accion-mesa" disabled={enviando} onClick={() => llamar('atencion')}>
          <span className="accion-icono" aria-hidden="true">🔔</span>
          Llamar al mozo
        </button>
        <button
          type="button"
          className="accion-mesa"
          disabled={enviando || Boolean(motivoSinCuenta)}
          aria-describedby={motivoSinCuenta ? 'motivo-sin-cuenta' : undefined}
          onClick={() => llamar('cuenta')}
        >
          <span className="accion-icono" aria-hidden="true">🧾</span>
          Pedir la cuenta
        </button>
      </div>
      {motivoSinCuenta && (
        <div id="motivo-sin-cuenta" className="text-muted small mt-2">
          {motivoSinCuenta}
        </div>
      )}
      {error && <div className="text-danger small mt-2">{error}</div>}
    </div>
  )
}
