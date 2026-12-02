import { useEffect, useRef, useState } from 'react'
import api, { mensajeDeError } from '../../api'
import './AsistenteAdministrativo.css'

const PREGUNTAS_SUGERIDAS = [
  '¿Cuánto vendimos y qué piso vendió más?',
  '¿En qué piso se perdió más dinero?',
  '¿Qué piso tardó más en entregar los pedidos?',
  '¿Cuáles fueron los platos más pedidos?',
  '¿Cuántas mesas atendimos en el período?',
  '¿Qué día tuvo las ventas más altas?',
  '¿Cómo se distribuyeron las ventas por método de pago?',
  '¿Qué piso tuvo más llamadas demoradas?',
  '¿Cuánto tardó en promedio la cocina?',
  '¿Qué significa Perdido en Reportes?',
  '¿Cómo abro la carta de una mesa desde Mesas y QR?',
  '¿Cómo se confirma un pago avisado por un cliente?',
]

function normalizarPregunta(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f¿?]/g, '').trim()
}

export default function AsistenteAdministrativo({ desde, hasta }) {
  const [abierto, setAbierto] = useState(false)
  const [pregunta, setPregunta] = useState('')
  const [turnos, setTurnos] = useState([])
  const [esperando, setEsperando] = useState(false)
  const [error, setError] = useState('')
  const campoPregunta = useRef(null)
  const botonAsistente = useRef(null)
  const botonCerrar = useRef(null)
  const contenido = useRef(null)

  useEffect(() => {
    if (abierto) botonCerrar.current?.focus()
  }, [abierto])

  useEffect(() => {
    if (abierto && turnos.length && contenido.current) {
      contenido.current.scrollTop = contenido.current.scrollHeight
    }
  }, [abierto, turnos])

  const sugerencias = turnos.at(-1)?.sugerencias ?? PREGUNTAS_SUGERIDAS.slice(0, 3)

  function cerrar() {
    setAbierto(false)
    botonAsistente.current?.focus()
  }

  async function enviar(event) {
    event.preventDefault()
    const consulta = pregunta.trim()
    if (!consulta || esperando) return

    setEsperando(true)
    setError('')
    try {
      const historial = turnos.filter((turno) => !turno.fueraDeAmbito).slice(-2)
      const { data } = await api.post('/reportes/asistente', {
        pregunta: consulta,
        desde,
        hasta,
        historial: historial.map(({ pregunta }) => ({ pregunta })),
      })
      const hechas = new Set([...turnos.map(turno => turno.pregunta), consulta].map(normalizarPregunta))
      const inicio = ((turnos.length + 1) * 3) % PREGUNTAS_SUGERIDAS.length
      const rotadas = [...PREGUNTAS_SUGERIDAS.slice(inicio), ...PREGUNTAS_SUGERIDAS.slice(0, inicio)]
      const candidatas = rotadas.filter(p => !sugerencias.includes(p) && normalizarPregunta(p) !== normalizarPregunta(consulta))
      const siguientes = [
        ...candidatas.filter(p => !hechas.has(normalizarPregunta(p))),
        ...candidatas.filter(p => hechas.has(normalizarPregunta(p))),
      ].slice(0, 3)
      setTurnos((actuales) => [...actuales, {
        pregunta: consulta,
        respuesta: data.respuesta,
        sugerencias: siguientes,
        fueraDeAmbito: data.fueraDeAmbito,
      }])
      setPregunta('')
    } catch (e) {
      setError(mensajeDeError(e))
    } finally {
      setEsperando(false)
    }
  }

  return (
    <div className="asistente-flotante">
      <section
        id="chat-asistente"
        className="card asistente-panel rounded-4 shadow-lg overflow-hidden"
        aria-labelledby="titulo-asistente"
        hidden={!abierto}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            cerrar()
          }
        }}
      >
        <header className="asistente-cabecera d-flex align-items-start justify-content-between gap-3 px-3 py-3">
          <div>
            <h2 className="h6 mb-1" id="titulo-asistente">Asistente administrativo</h2>
            <p className="small mb-0">Período {desde} al {hasta}</p>
          </div>
          <button ref={botonCerrar} type="button" className="btn-close btn-close-white" aria-label="Cerrar asistente" onClick={cerrar} />
        </header>

        <div className="asistente-contenido p-3" ref={contenido}>
          {turnos.length === 0 && (
            <p className="small text-body-secondary mb-3">Pregunta cómo usar Mesa al punto o consulta ventas, platos, pérdidas y tiempos de atención.</p>
          )}

          <div role="log" aria-label="Conversación con el asistente">
            {turnos.map((turno, indice) => (
              <div key={indice} className="d-flex flex-column gap-2 mb-3">
                <p className="asistente-mensaje align-self-end bg-primary-subtle text-primary-emphasis rounded-3 px-3 py-2 mb-0">{turno.pregunta}</p>
                <p className="asistente-mensaje align-self-start bg-body-tertiary border rounded-3 px-3 py-2 mb-0">{turno.respuesta}</p>
              </div>
            ))}
          </div>

          <div className="d-flex flex-wrap gap-2" role="group" aria-label="Preguntas sugeridas">
            {sugerencias.map((sugerencia) => (
              <button
                key={sugerencia}
                type="button"
                className="btn btn-sm btn-outline-secondary rounded-pill text-start"
                disabled={esperando}
                onClick={() => {
                  setPregunta(sugerencia)
                  campoPregunta.current?.focus()
                }}
              >
                {sugerencia}
              </button>
            ))}
          </div>
        </div>

        <form className="bg-body border-top p-3" onSubmit={enviar}>
          {error && <p role="alert" className="alert alert-warning small py-2 mb-2">{error}</p>}
          <label className="form-label small" htmlFor="pregunta-asistente">Tu pregunta</label>
          <div className="d-flex gap-2">
            <input
              id="pregunta-asistente"
              ref={campoPregunta}
              className="form-control asistente-campo"
              value={pregunta}
              onChange={(e) => setPregunta(e.target.value)}
              maxLength={500}
              disabled={esperando}
              required
            />
            <button type="submit" className="btn btn-dark flex-shrink-0" disabled={esperando || !pregunta.trim()}>Preguntar</button>
          </div>
          {esperando && <p className="small text-muted mt-2 mb-0" role="status">Consultando el reporte…</p>}
        </form>
      </section>

      <button
        ref={botonAsistente}
        type="button"
        className="btn btn-dark rounded-pill shadow d-flex align-items-center gap-2 px-3 py-2"
        aria-label={abierto ? 'Cerrar chat del asistente' : 'Abrir chat del asistente'}
        aria-controls="chat-asistente"
        aria-expanded={abierto}
        onClick={abierto ? cerrar : () => setAbierto(true)}
      >
        <span className="asistente-icono" aria-hidden="true" />
        Asistente
      </button>
    </div>
  )
}
