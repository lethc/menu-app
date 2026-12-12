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
      <div className={`alert ${llamada.estado === 'en_camino' ? 'alert-success' : 'alert-info'} py-2 mb-3`}>
        <strong>{motivo}.</strong>{' '}
        {llamada.estado === 'en_camino' ? `${mozo} va en camino.` : 'Avisamos al mozo de tu piso…'}
        {/* Si llamó por atención y ahora quiere pagar, puede cambiar el motivo */}
        {llamada.motivo !== 'cuenta' && !motivoSinCuenta && (
          <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={() => llamar('cuenta')}>
            Pedir la cuenta
          </button>
        )}
      </div>
    )
  }

  // No hay llamada activa: se muestran los botones.
  return (
    <div className="mb-3">
      <div className="d-flex gap-2">
        <button
          type="button"
          className="btn btn-outline-dark flex-fill"
          disabled={enviando}
          onClick={() => llamar('atencion')}
        >
          🔔 Llamar al mozo
        </button>
        <button
          type="button"
          className="btn btn-outline-dark flex-fill"
          disabled={enviando || Boolean(motivoSinCuenta)}
          aria-describedby={motivoSinCuenta ? 'motivo-sin-cuenta' : undefined}
          onClick={() => llamar('cuenta')}
        >
          🧾 Pedir la cuenta
        </button>
      </div>
      {motivoSinCuenta && (
        <div id="motivo-sin-cuenta" className="text-muted small mt-1">
          {motivoSinCuenta}
        </div>
      )}
      {error && <div className="text-danger small mt-1">{error}</div>}
    </div>
  )
}
