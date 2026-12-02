/**
 * PÁGINA: Mesas y QR (/admin/mesas)
 * Muestra las mesas agrupadas por piso. Al elegir una mesa, pide al backend
 * la imagen de su QR para imprimirla o abrir la carta como si fuera el cliente.
 */
import { useEffect, useState } from 'react'
import api, { mensajeDeError } from '../../api'

export default function Mesas() {
  const [pisos, setPisos] = useState([])
  const [qr, setQr] = useState(null) // QR de la mesa elegida: { mesa, url, imagen }
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .get('/pisos')
      .then((res) => setPisos(res.data))
      .catch((e) => setError(mensajeDeError(e)))
  }, [])

  async function verQr(mesa) {
    const { data } = await api.get(`/mesas/${mesa.id}/qr`)
    setQr({ mesa, ...data })
  }

  return (
    <>
      <h1 className="h3 mb-4">Mesas y QR</h1>
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="row">
        <div className="col-lg-8">
          {pisos.map((piso) => (
            <section key={piso.id} className="piso-mesas mb-3">
              <h2 className="h5">{piso.nombre}</h2>
              <div className="d-flex flex-wrap gap-2">
                {piso.Mesas.map((mesa) => (
                  <button
                    key={mesa.id}
                    type="button"
                    className="boton-mesa"
                    aria-pressed={qr?.mesa.id === mesa.id}
                    onClick={() => verQr(mesa)}
                  >
                    Mesa {mesa.numero}
                    <div className="small text-muted">{mesa.capacidad} pers.</div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="col-lg-4">
          {qr ? (
            <div className="card text-center sticky-top" style={{ top: 16 }}>
              <div className="card-body">
                <h2 className="h5">Mesa {qr.mesa.numero}</h2>
                <img src={qr.imagen} alt={`QR de la mesa ${qr.mesa.numero}`} className="img-fluid" />
                <p className="small text-muted mt-2 mb-2">Pide y paga desde aquí</p>
                <a href={qr.url} target="_blank" rel="noreferrer" className="small">
                  Abrir como cliente
                </a>
              </div>
            </div>
          ) : (
            <p className="text-muted">Elige una mesa para ver su código QR.</p>
          )}
        </div>
      </div>
    </>
  )
}
