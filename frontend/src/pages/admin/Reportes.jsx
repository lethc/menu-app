/**
 * PÁGINA: Reportes (/admin/reportes) — solo administración
 * Responde tres preguntas con datos reales del restaurante:
 *   1. ¿Cuánto vendemos?          → ventas, ticket promedio, platos más pedidos
 *   2. ¿Cuánto perdemos?          → clientes que se fueron sin pagar, por piso
 *   3. ¿Qué tan rápido atendemos? → tiempos de cocina, entrega y respuesta al llamar al mozo,
 *                                   y cuánto tarda cada cocinero en preparar sus pedidos
 * Arriba se elige el rango de fechas (botones rápidos o fechas exactas).
 * Abajo, un resumen en palabras señala el piso con más problemas.
 */
import { useEffect, useState } from 'react'
import api, { mensajeDeError, soles } from '../../api'
import AsistenteAdministrativo from '../../components/reportes/AsistenteAdministrativo'
import BarrasVentas from '../../components/reportes/BarrasVentas'
import TablaPisos from '../../components/reportes/TablaPisos'
import TablaCocineros from '../../components/reportes/TablaCocineros'

// Fecha local con el formato que usa la API y el <input type="date">: "2026-12-01".
function aTexto(fecha) {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${fecha.getFullYear()}-${mes}-${dia}`
}
// Fecha de hace "n" días (0 = hoy).
const haceDias = (n) => aTexto(new Date(Date.now() - n * 86400000))

const ATAJOS = [
  ['Hoy', 0],
  ['7 días', 6],
  ['14 días', 13],
  ['30 días', 29],
]

// Frases que resumen lo más importante del reporte (el dueño no tiene que interpretar la tabla).
function conclusiones(reporte) {
  const frases = []
  const { total, porPiso, fugas } = reporte
  if (total.cuentasEnFuga > 0) {
    const peor = [...porPiso].sort((a, b) => b.perdido - a.perdido)[0]
    const parte = Math.round((peor.perdido / total.perdido) * 100)
    frases.push(
      `Se perdieron ${soles(total.perdido)} en ${total.cuentasEnFuga} mesas que se fueron sin pagar. ` +
        `${peor.piso} concentra el ${parte} % de esa pérdida.`,
    )
  }
  const medidos = porPiso.filter((p) => p.minCocina !== null)
  if (medidos.length > 1) {
    const lento = [...medidos].sort((a, b) => b.minCocina + b.minEntrega - (a.minCocina + a.minEntrega))[0]
    frases.push(
      `${lento.piso} es el más lento: un pedido tarda ${Math.round(lento.minCocina + lento.minEntrega)} min en llegar a la mesa ` +
        `(promedio del local: ${Math.round(total.minCocina + total.minEntrega)} min).`,
    )
  }
  if (total.llamadasDemoradas > 0) {
    frases.push(`${total.llamadasDemoradas} de ${total.llamadas} llamadas al mozo esperaron más de ${reporte.limites.llamadaMin} minutos.`)
  }
  if (fugas.length === 0) frases.push('Ninguna mesa se fue sin pagar en este período.')
  return frases
}

export default function Reportes() {
  const [desde, setDesde] = useState(haceDias(13))
  const [hasta, setHasta] = useState(haceDias(0))
  const [reporte, setReporte] = useState(null)
  const [error, setError] = useState('')
  const [cargando, setCargando] = useState(false)

  // Cada vez que cambia el rango se pide el reporte de nuevo.
  useEffect(() => {
    // Evita consultar mientras el usuario escribe una fecha incompleta o invertida.
    if (!desde || !hasta || desde > hasta) return
    let cancelado = false // si el usuario cambia el rango rápido, se ignora la respuesta vieja
    setCargando(true)
    api
      .get('/reportes', { params: { desde, hasta } })
      .then((res) => {
        if (cancelado) return
        setReporte(res.data)
        setError('')
      })
      .catch((e) => !cancelado && setError(mensajeDeError(e)))
      .finally(() => !cancelado && setCargando(false))
    return () => {
      cancelado = true
    }
  }, [desde, hasta])

  const rangoInvalido = desde && hasta && desde > hasta

  return (
    <>
      <h1 className="h3 mb-3">Reportes</h1>

      {/* Selector de fechas */}
      <div className="card mb-4">
        <div className="card-body d-flex flex-wrap align-items-end gap-3">
          <div className="btn-group" role="group">
            {ATAJOS.map(([texto, dias]) => (
              <button
                key={texto}
                type="button"
                className={`btn btn-sm ${desde === haceDias(dias) && hasta === haceDias(0) ? 'btn-dark' : 'btn-outline-dark'}`}
                onClick={() => {
                  setDesde(haceDias(dias))
                  setHasta(haceDias(0))
                }}
              >
                {texto}
              </button>
            ))}
          </div>
          <label className="small">
            Desde
            <input type="date" className="form-control form-control-sm" value={desde} max={hasta} onChange={(e) => setDesde(e.target.value)} />
          </label>
          <label className="small">
            Hasta
            <input type="date" className="form-control form-control-sm" value={hasta} min={desde} max={haceDias(0)} onChange={(e) => setHasta(e.target.value)} />
          </label>
          {cargando && <span className="text-muted small">Actualizando…</span>}
        </div>
      </div>

      {rangoInvalido && <div className="alert alert-warning py-2">La fecha inicial no puede ser posterior a la final.</div>}
      {error && <div className="alert alert-warning py-2">{error}</div>}
      {!reporte && !error && <p className="text-muted">Cargando reportes…</p>}

      {reporte?.desde === desde && reporte?.hasta === hasta && (
        <AsistenteAdministrativo key={`${desde}:${hasta}`} desde={desde} hasta={hasta} />
      )}

      {reporte && (
        <>
          {/* Resumen en palabras */}
          <div className="alert alert-light border">
            <ul className="mb-0 ps-3">
              {conclusiones(reporte).map((frase) => (
                <li key={frase}>{frase}</li>
              ))}
            </ul>
          </div>

          {/* Tarjetas con los números principales */}
          <div className="row g-3 mb-4">
            {[
              ['Ventas', soles(reporte.total.ventas), ''],
              ['Perdido por fugas', soles(reporte.total.perdido), reporte.total.perdido > 0 ? 'text-danger' : ''],
              ['Mesas atendidas', reporte.total.cuentasAtendidas, ''],
              ['Ticket promedio', reporte.total.ticketPromedio === null ? '—' : soles(reporte.total.ticketPromedio), ''],
            ].map(([titulo, valor, clase]) => (
              <div key={titulo} className="col-6 col-md-3">
                <div className="card text-center h-100">
                  <div className="card-body py-2">
                    <div className="small text-muted">{titulo}</div>
                    <div className={`fs-4 fw-bold ${clase}`}>{valor}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <section className="card mb-4">
            <div className="card-body">
              <h2 className="h5">Atención por piso</h2>
              <TablaPisos porPiso={reporte.porPiso} total={reporte.total} limites={reporte.limites} />
            </div>
          </section>

          <section className="card mb-4">
            <div className="card-body">
              <h2 className="h5">Tiempos por cocinero</h2>
              <TablaCocineros
                porCocinero={reporte.porCocinero}
                promedio={reporte.promedioCocina}
                sinCocinero={reporte.sinCocinero}
                limites={reporte.limites}
              />
            </div>
          </section>

          <div className="row g-4 mb-4">
            <section className="col-lg-7">
              <div className="card h-100">
                <div className="card-body">
                  <h2 className="h5">Ventas por día</h2>
                  <BarrasVentas datos={reporte.ventasPorDia} />
                  {/* Cómo se pagó: sirve para saber cuánto dinero pasa por el celular y cuánto es efectivo */}
                  <div className="d-flex flex-wrap gap-3 mt-3 small">
                    {Object.entries(reporte.porMetodo).map(([metodo, monto]) => (
                      <span key={metodo}>
                        <span className="text-capitalize text-muted">{metodo}:</span> <strong>{soles(monto)}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <section className="col-lg-5">
              <div className="card h-100">
                <div className="card-body">
                  <h2 className="h5">Platos más pedidos</h2>
                  {reporte.topPlatos.length === 0 && <p className="text-muted mb-0">Sin pedidos en este período.</p>}
                  <ol className="list-unstyled mb-0">
                    {reporte.topPlatos.map((p) => (
                      <li key={p.nombre} className="d-flex justify-content-between border-bottom py-1">
                        <span>{p.nombre}</span>
                        <span className="text-muted small">
                          {p.cantidad} und · {soles(p.ingresos)}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </section>
          </div>

          <section className="card">
            <div className="card-body">
              <h2 className="h5">Clientes que se fueron sin pagar</h2>
              {reporte.fugas.length === 0 ? (
                <p className="text-muted mb-0">Ninguno en este período.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table table-sm mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Fecha</th>
                        <th>Mesa</th>
                        <th>Piso</th>
                        <th className="text-end">Monto</th>
                        <th>Lo registró</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reporte.fugas.map((f) => (
                        <tr key={f.id}>
                          <td>{new Date(f.fecha).toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                          <td>Mesa {f.mesa}</td>
                          <td>{f.piso}</td>
                          <td className="text-end text-danger">{soles(f.monto)}</td>
                          <td>{f.registradoPor || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </>
  )
}
