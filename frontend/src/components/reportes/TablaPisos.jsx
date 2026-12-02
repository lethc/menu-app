/**
 * COMPONENTE: TablaPisos
 * Compara los 3 pisos (y el total del local) en una sola tabla: lo que se vendió, lo que
 * se perdió y qué tan rápido se atendió. Es la tabla que le dice al dueño EN QUÉ PISO está
 * fallando el servicio.
 *
 * Los valores malos se pintan de rojo usando los límites que envía el backend:
 *   - pedidos que tardan más de 30 min en llegar a la mesa
 *   - llamadas al mozo sin respuesta por más de 3 min
 *   - pérdidas de 5 % o más sobre lo que se debía cobrar
 */
import { soles } from '../../api'

// Minutos con un decimal, o un guion si todavía no hay datos.
const minutos = (valor) => (valor === null ? '—' : `${valor} min`)
// Porcentaje de "parte" sobre "todo"; con 0 de todo devuelve 0 para no dividir entre cero.
const porcentaje = (parte, todo) => (todo > 0 ? Math.round((parte / todo) * 100) : 0)

export default function TablaPisos({ porPiso, total, limites }) {
  const filas = [...porPiso, { ...total, piso: 'Todo el local', esTotal: true }]

  return (
    <div className="table-responsive">
      <table className="table table-sm align-middle mb-0 text-nowrap">
        <thead className="table-light">
          <tr>
            <th>Piso</th>
            <th className="text-end">Ventas</th>
            <th className="text-end">Perdido</th>
            <th className="text-end">Cocina</th>
            <th className="text-end">Entrega</th>
            <th className="text-end">Pedidos lentos</th>
            <th className="text-end">Respuesta al llamar</th>
            <th className="text-end">Llamadas demoradas</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => {
            const pctLentos = porcentaje(f.pedidosLentos, f.pedidosMedidos)
            const pctDemoradas = porcentaje(f.llamadasDemoradas, f.llamadas)
            return (
              <tr key={f.piso} className={f.esTotal ? 'fw-bold table-light' : ''}>
                <td>{f.piso}</td>
                <td className="text-end">{soles(f.ventas)}</td>
                <td className={`text-end ${f.porcentajePerdido >= 5 ? 'text-danger fw-semibold' : ''}`}>
                  {soles(f.perdido)} <small>({f.porcentajePerdido} %)</small>
                </td>
                <td className="text-end">{minutos(f.minCocina)}</td>
                <td className="text-end">{minutos(f.minEntrega)}</td>
                <td className={`text-end ${pctLentos >= 20 ? 'text-danger fw-semibold' : ''}`}>
                  {f.pedidosLentos} <small>({pctLentos} %)</small>
                </td>
                <td className={`text-end ${f.minRespuestaLlamada > limites.llamadaMin ? 'text-danger fw-semibold' : ''}`}>
                  {minutos(f.minRespuestaLlamada)}
                </td>
                <td className={`text-end ${pctDemoradas >= 20 ? 'text-danger fw-semibold' : ''}`}>
                  {f.llamadasDemoradas} <small>({pctDemoradas} %)</small>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <small className="text-muted d-block mt-2">
        Cocina: desde que se hace el pedido hasta que está listo. Entrega: desde que está listo hasta que llega a la mesa.
        Lento: más de {limites.pedidoMin} min en llegar a la mesa. Demorada: más de {limites.llamadaMin} min sin que un mozo responda.
      </small>
    </div>
  )
}
