/**
 * COMPONENTE: Asistente
 * Chat con inteligencia artificial que ayuda al cliente a elegir. Responde con platos de la
 * carta (foto, precio y una cantidad sugerida). Con "Agregar al pedido" el cliente los pasa a
 * su carrito; el pedido solo se envía cuando él lo decide, desde la pestaña Pedido.
 * La conversación queda en esta pestaña del celular (sessionStorage).
 *
 * Notas para la cocina: si el cliente pide un cambio ("sin cebolla"), el asistente propone una
 * nota y el cliente la confirma con un botón antes de que pase al pedido.
 *
 * Completar la comida: la primera vez que el cliente agrega platos desde el chat y su pedido
 * aún no tiene bebida ni postre, el asistente le sugiere uno (una sola vez por visita).
 * También se puede pedir con el botón del resumen del pedido (completarAlAbrir): ahí sí se
 * responde siempre, porque el cliente lo pidió.
 *
 * Props:
 *   - platos:     la carta actual (para mostrar foto y precio de lo que recomienda)
 *   - carrito:    lo que ya tiene en el pedido { platoId: cantidad }
 *   - completarAlAbrir: al abrirse, sugiere de inmediato una bebida o un postre
 *   - onElegir:   (platoId) abre la ficha del plato
 *   - onAgregar:  (platoId, cantidad) suma unidades al carrito
 *   - onAgregarNota: (texto) suma una frase a la nota para la cocina; devuelve false si no cabe
 *   - unidades, total, onVerPedido: resumen del carrito y botón para ir a enviarlo
 */
import { useEffect, useRef, useState } from 'react'
import api, { mensajeDeError, soles } from '../../api'
import { esBebidaOPostre } from './categorias'

const MAXIMO = 300 // el mismo límite que valida el backend

function leerConversacion(token) {
  try {
    return JSON.parse(sessionStorage.getItem(`chat-${token}`)) || []
  } catch {
    return []
  }
}

// Cada plato sugerido es { id, cantidad }. Las conversaciones guardadas con la versión anterior
// traían solo el id: se tratan como una unidad.
const normalizar = (sugerido) => (typeof sugerido === 'number' ? { id: sugerido, cantidad: 1 } : sugerido)

export default function Asistente({ token, platos, carrito, completarAlAbrir, onElegir, onAgregar, onAgregarNota, unidades, total, onVerPedido, onCerrar }) {
  // Cada turno: { mensaje, respuesta, platos: [{ id, cantidad }], nota, error }. Sin "mensaje" = sugerencia del asistente.
  const [turnos, setTurnos] = useState(() => leerConversacion(token))
  const [texto, setTexto] = useState('')
  const [pendiente, setPendiente] = useState('') // mensaje enviado que espera respuesta
  const [notasAgregadas, setNotasAgregadas] = useState(() => new Set()) // turnos cuya nota ya pasó al pedido
  const [notasLargas, setNotasLargas] = useState(() => new Set()) // turnos cuya nota no cupo
  const [completando, setCompletando] = useState(false) // esperando la sugerencia de bebida o postre
  const [agregados, setAgregados] = useState(() => new Set()) // "turno-platoId" ya pasados al carrito
  const final = useRef(null)
  const lanzado = useRef(false) // evita pedir la sugerencia dos veces (React repite los efectos en desarrollo)

  useEffect(() => {
    sessionStorage.setItem(`chat-${token}`, JSON.stringify(turnos))
  }, [turnos, token])

  // Baja hasta el último mensaje.
  useEffect(() => {
    final.current?.scrollIntoView({ block: 'end' })
  }, [turnos, pendiente])

  // Los últimos turnos dan contexto: así se entiende "¿y algo más barato?".
  // Incluye lo que el asistente sugirió por su cuenta (turnos sin mensaje del cliente): así sabe
  // qué ya ofreció y a qué responde un "dale".
  const historialReciente = () =>
    turnos
      .filter((t) => !t.error)
      .slice(-4)
      .map(({ mensaje, respuesta }) => ({ mensaje: mensaje || '', respuesta }))

  async function enviar(evento) {
    evento.preventDefault()
    const mensaje = texto.trim()
    if (!mensaje || pendiente || completando) return
    setTexto('')
    setPendiente(mensaje)
    try {
      // El pedido actual ayuda a saber a qué plato se refiere un "sin cebolla".
      const pedido = Object.entries(carrito).map(([id, cantidad]) => ({ id: Number(id), cantidad }))
      const { data } = await api.post(`/publico/mesas/${token}/asistente`, { mensaje, pedido, historial: historialReciente() })
      setTurnos((antes) => [...antes, { mensaje, respuesta: data.respuesta, platos: data.platos, nota: data.nota }])
    } catch (e) {
      setTurnos((antes) => [...antes, { mensaje, respuesta: mensajeDeError(e), platos: [], error: true }])
    } finally {
      setPendiente('')
    }
  }

  function agregarNota(indice, nota) {
    const entra = onAgregarNota(nota)
    const quitar = (antes) => new Set([...antes].filter((i) => i !== indice))
    setNotasAgregadas((antes) => (entra ? new Set([...antes, indice]) : quitar(antes)))
    setNotasLargas((antes) => (entra ? quitar(antes) : new Set([...antes, indice])))
  }

  // Si el chat se abrió desde el botón del resumen del pedido, la sugerencia se pide al instante.
  useEffect(() => {
    if (!completarAlAbrir || lanzado.current) return
    lanzado.current = true
    completarComida([], true)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Pasa al carrito los platos indicados de un turno y los marca como agregados.
  function agregar(indice, lista) {
    for (const { id, cantidad } of lista) onAgregar(id, cantidad)
    setAgregados((antes) => new Set([...antes, ...lista.map(({ id }) => `${indice}-${id}`)]))
    completarComida(lista)
  }

  // Pide al asistente una bebida o un postre para lo que el cliente lleva en su pedido.
  // "pedido" = el cliente lo pidió con el botón: se responde siempre, aunque ya haya habido una sugerencia.
  async function completarComida(nuevos, pedido = false) {
    const marca = `chat-completar-${token}`
    if (completando || (!pedido && sessionStorage.getItem(marca))) return

    // El pedido será lo que ya tenía más lo recién agregado.
    const suma = { ...carrito }
    for (const { id, cantidad } of nuevos) suma[id] = (suma[id] || 0) + cantidad
    const lineas = Object.entries(suma)
      .map(([id, cantidad]) => ({ id: Number(id), cantidad }))
      .filter(({ id }) => platos.some((p) => p.id === id))
    if (lineas.length === 0 || lineas.some(({ id }) => esBebidaOPostre(platos.find((p) => p.id === id)))) return

    sessionStorage.setItem(marca, '1') // una sola vez por visita, aunque falle
    setCompletando(true)
    try {
      const { data } = await api.post(`/publico/mesas/${token}/asistente`, {
        completar: true,
        pedido: lineas,
        historial: historialReciente(),
      })
      // Sin botón del cliente, solo se muestra si hay algo que sugerir.
      if (pedido || data.platos.length) setTurnos((antes) => [...antes, { respuesta: data.respuesta, platos: data.platos }])
    } catch (e) {
      // Sugerencia automática: si falla, el cliente sigue sin ver ningún error. Si la pidió él, sí se le avisa.
      if (pedido) setTurnos((antes) => [...antes, { respuesta: mensajeDeError(e), platos: [], error: true }])
    } finally {
      setCompletando(false)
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
          {turnos.map((turno, i) => {
            // Los datos salen de la carta actual: un plato que ya se agotó no se muestra.
            const sugeridos = turno.platos
              .map(normalizar)
              .map((s) => ({ ...s, plato: platos.find((p) => p.id === s.id) }))
              .filter((s) => s.plato)
            const porAgregar = sugeridos.filter((s) => s.cantidad > 0 && !agregados.has(`${i}-${s.id}`))
            return (
              <div key={i} className="chat-turno">
                {turno.mensaje && <p className="burbuja propia">{turno.mensaje}</p>}
                <p className={`burbuja ${turno.error ? 'fallo' : ''}`}>{turno.respuesta}</p>
                {sugeridos.map(({ id, cantidad, plato }) => (
                  <div key={id} className="chat-plato">
                    <button type="button" className="chat-plato-ver" onClick={() => onElegir(id)}>
                      {plato.imagen && <img src={plato.imagen} alt="" />}
                      <span className="flex-grow-1">
                        <strong className="d-block">{cantidad > 1 ? `${cantidad} × ` : ''}{plato.nombre}</strong>
                        {plato.descripcion && <small className="text-muted d-block">{plato.descripcion}</small>}
                        <span>{soles(plato.precio * Math.max(cantidad, 1))}</span>
                        {cantidad > 1 && <small className="text-muted"> ({soles(plato.precio)} c/u)</small>}
                      </span>
                      <span aria-hidden="true">›</span>
                    </button>
                    {cantidad > 0 &&
                      (agregados.has(`${i}-${id}`) ? (
                        <span className="chat-agregado">✓ Agregado a tu pedido</span>
                      ) : (
                        <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => agregar(i, [{ id, cantidad }])}>
                          {cantidad > 1 ? `Agregar ${cantidad} al pedido` : 'Agregar al pedido'}
                        </button>
                      ))}
                  </div>
                ))}
                {turno.nota && (
                  <div className="chat-nota">
                    <small className="text-muted d-block">Nota para la cocina</small>
                    <strong className="d-block mb-1">«{turno.nota}»</strong>
                    {notasAgregadas.has(i) ? (
                      <span className="chat-agregado m-0 w-100">✓ Nota agregada a tu pedido</span>
                    ) : (
                      <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => agregarNota(i, turno.nota)}>
                        Agregar a la nota del pedido
                      </button>
                    )}
                    {notasLargas.has(i) && (
                      <small className="text-danger d-block mt-1">
                        No cabe en la nota del pedido (máximo 255 caracteres). Edítala en la pestaña Pedido.
                      </small>
                    )}
                  </div>
                )}
                {porAgregar.length > 1 && (
                  <button type="button" className="btn btn-sm btn-primary mb-2" onClick={() => agregar(i, porAgregar)}>
                    Agregar todo · {soles(porAgregar.reduce((suma, s) => suma + s.plato.precio * s.cantidad, 0))}
                  </button>
                )}
              </div>
            )
          })}
          {(pendiente || completando) && (
            <div className="chat-turno">
              {pendiente && <p className="burbuja propia">{pendiente}</p>}
              <p className="burbuja">Pensando…</p>
            </div>
          )}
          <div ref={final} />
        </div>

        {unidades > 0 && (
          <div className="chat-pedido">
            <button type="button" className="btn btn-success w-100" onClick={onVerPedido}>
              Ver mi pedido ({unidades}) · {soles(total)}
            </button>
          </div>
        )}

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
            <button type="submit" className="btn btn-primary" disabled={!texto.trim() || Boolean(pendiente) || completando}>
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
