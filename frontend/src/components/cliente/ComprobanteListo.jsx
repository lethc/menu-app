/**
 * COMPONENTE: ComprobanteListo (cliente)
 * Muestra la boleta o factura ya emitida: número, total, y cómo obtenerla.
 *   - Ver / descargar el PDF.
 *   - Recibirla por correo (si el negocio tiene el correo configurado).
 *   - Copiar el enlace privado para volver a verla más tarde.
 * El PDF se abre con el código privado de la cuenta (no hace falta iniciar sesión).
 */
import { useState } from 'react'
import api, { mensajeDeError, soles } from '../../api'

export default function ComprobanteListo({ codigo, info, correoDisponible }) {
  const [correo, setCorreo] = useState(info.correoDestino || '')
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [copiado, setCopiado] = useState(false)
  const rutaPdf = `/api/publico/comprobantes/${codigo}/pdf`

  async function enviar(e) {
    e.preventDefault()
    setEnviando(true)
    setMensaje('')
    try {
      await api.post(`/publico/comprobantes/${codigo}/correo`, { email: correo })
      setMensaje(`Te lo enviamos a ${correo}.`)
    } catch (error) {
      setMensaje(mensajeDeError(error))
    } finally {
      setEnviando(false)
    }
  }

  async function copiarEnlace() {
    const enlace = `${window.location.origin}/comprobante/${codigo}`
    try {
      await navigator.clipboard.writeText(enlace)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      window.prompt('Copia este enlace para ver tu comprobante más tarde:', enlace)
    }
  }

  if (info.estado === 'en_revision') {
    return (
      <div className="alert alert-warning mb-0">
        Estamos revisando tu {info.tipo.toLowerCase()} <strong>{info.numero}</strong>. Si no la recibes en unos minutos, pídela en caja.
      </div>
    )
  }

  return (
    <div className="card border-success">
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-start">
          <div>
            <div className="small text-muted">{info.tipo}</div>
            <div className="fs-5 fw-bold">{info.numero}</div>
          </div>
          <div className="text-end">
            <div className="fs-5 fw-bold">{soles(info.total)}</div>
            {info.estado === 'pendiente' && <span className="badge text-bg-warning">Validando con SUNAT</span>}
            {info.esPrueba && <div><span className="badge text-bg-secondary">Prueba · sin valor</span></div>}
          </div>
        </div>
        <div className="small text-muted mb-3">A nombre de {info.cliente}</div>

        <div className="d-flex flex-wrap gap-2 mb-2">
          <a className="btn btn-success" href={rutaPdf} target="_blank" rel="noreferrer">Ver PDF</a>
          <a className="btn btn-outline-success" href={rutaPdf} download={`${info.numero}.pdf`}>Descargar</a>
          <button type="button" className="btn btn-outline-secondary" onClick={copiarEnlace}>
            {copiado ? 'Enlace copiado ✓' : 'Copiar enlace'}
          </button>
        </div>

        {correoDisponible && (
          <form onSubmit={enviar} className="mt-2">
            <label className="form-label small mb-0" htmlFor="correo-comprobante">
              {info.correoEnviado ? 'Enviado a tu correo. ¿Lo mandamos a otro?' : 'Recíbelo en tu correo'}
            </label>
            <div className="input-group">
              <input
                id="correo-comprobante"
                type="email"
                className="form-control"
                placeholder="tucorreo@ejemplo.com"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                required
              />
              <button className="btn btn-outline-dark" disabled={enviando || !correo}>Enviar</button>
            </div>
          </form>
        )}
        {mensaje && <div className="small mt-2">{mensaje}</div>}
      </div>
    </div>
  )
}
