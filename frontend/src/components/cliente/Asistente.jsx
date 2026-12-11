/**
 * COMPONENTE: Asistente
 * Chat con inteligencia artificial que ayuda al cliente a elegir. Responde con platos de la
 * carta (foto y precio); al tocar uno se abre su ficha. Nunca hace pedidos: eso lo decide
 * el cliente. La conversación queda en esta pestaña del celular (sessionStorage).
 */
import { useEffect, useRef, useState } from 'react'
import api, { mensajeDeError, soles } from '../../api'

const MAXIMO = 300 // el mismo límite que valida el backend

function leerConversacion(token) {
  try {
    return JSON.parse(sessionStorage.getItem(`chat-${token}`)) || []
  } catch {
    return []
  }
}

export default function Asistente({ token, platos, onElegir, onCerrar }) {
  // Cada turno: { mensaje, respuesta, platos: [ids], error }
  const [turnos, setTurnos] = useState(() => leerConversacion(token))
  const [texto, setTexto] = useState('')
  const [pendiente, setPendiente] = useState('') // mensaje enviado que espera respuesta
  const final = useRef(null)

  useEffect(() => {
    sessionStorage.setItem(`chat-${token}`, JSON.stringify(turnos))
  }, [turnos, token])

  // Baja hasta el último mensaje.
  useEffect(() => {
    final.current?.scrollIntoView({ block: 'end' })
  }, [turnos, pendiente])

  async function enviar(evento) {
    evento.preventDefault()
    const mensaje = texto.trim()
    if (!mensaje || pendiente) return
    setTexto('')
    setPendiente(mensaje)
    // Los últimos turnos dan contexto: así se entiende "¿y algo más barato?".
    const historial = turnos
      .filter((t) => !t.error)
      .slice(-4)
      .map(({ mensaje, respuesta }) => ({ mensaje, respuesta }))
    try {
      const { data } = await api.post(`/publico/mesas/${token}/asistente`, { mensaje, historial })
      setTurnos((antes) => [...antes, { mensaje, respuesta: data.respuesta, platos: data.platos }])
    } catch (e) {
      setTurnos((antes) => [...antes, { mensaje, respuesta: mensajeDeError(e), platos: [], error: true }])
    } finally {
      setPendiente('')
    }
  }

  return (
    <div className="hoja-fondo" onClick={onCerrar}>
      <div className="hoja chat" role="dialog" aria-modal="true" aria-label="Asistente" onClick={(e) => e.stopPropagation()}>
        <header className="chat-cabecera">
          <div>
            <strong>✦ Asistente</strong>
            <small className="d-block text-muted">de inteligencia artificial</small>
          </div>
          <button type="button" className="btn-close" aria-label="Cerrar" onClick={onCerrar} />
        </header>

        <div className="chat-mensajes" aria-live="polite">
          <p className="burbuja">¿Qué tienes ganas de comer?</p>
          {turnos.map((turno, i) => (
            <div key={i} className="chat-turno">
              <p className="burbuja propia">{turno.mensaje}</p>
              <p className={`burbuja ${turno.error ? 'fallo' : ''}`}>{turno.respuesta}</p>
              {/* Los datos salen de la carta actual: un plato que ya se agotó no se muestra */}
              {turno.platos
                .map((id) => platos.find((p) => p.id === id))
                .filter(Boolean)
                .map((plato) => (
                  <button key={plato.id} type="button" className="chat-plato" onClick={() => onElegir(plato.id)}>
                    {plato.imagen && <img src={plato.imagen} alt="" />}
                    <span className="flex-grow-1">
                      <strong className="d-block">{plato.nombre}</strong>
                      {plato.descripcion && <small className="text-muted d-block">{plato.descripcion}</small>}
                      <span>{soles(plato.precio)}</span>
                    </span>
                    <span aria-hidden="true">›</span>
                  </button>
                ))}
            </div>
          ))}
          {pendiente && (
            <div className="chat-turno">
              <p className="burbuja propia">{pendiente}</p>
              <p className="burbuja">Pensando…</p>
            </div>
          )}
          <div ref={final} />
        </div>

        <form className="chat-envio" onSubmit={enviar}>
          <div className="input-group">
            <input
              className="form-control"
              placeholder="Escribe tu mensaje"
              aria-label="Escribe tu mensaje"
              maxLength={MAXIMO}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              autoFocus
            />
            <button type="submit" className="btn btn-primary" disabled={!texto.trim() || Boolean(pendiente)}>
              Enviar
            </button>
          </div>
          <small className="text-muted d-block mt-1">
            Tus mensajes van a un servicio externo de IA: no escribas datos personales.
          </small>
        </form>
      </div>
    </div>
  )
}
