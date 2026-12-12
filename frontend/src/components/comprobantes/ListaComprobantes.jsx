/**
 * COMPONENTE: ListaComprobantes
 * Tabla de boletas y facturas con su estado frente a SUNAT y las acciones del personal:
 *   - Ver el PDF (también el XML y la constancia de SUNAT, para el contador).
 *   - Reintentar un envío pendiente o volver a emitir uno rechazado.
 *   - Enviar el comprobante por correo.
 * Props: items (comprobantes), acciones ({ pdf, archivo, reintentar, correo }), conArchivos (admin: muestra XML/CDR)
 */
import { soles } from '../../api'
import { hora } from '../../estados'

const ESTADO = {
  aceptado: { texto: 'Aceptado por SUNAT', color: 'success' },
  simulado: { texto: 'Simulado (sin SUNAT)', color: 'secondary' },
  pendiente: { texto: 'Pendiente de SUNAT', color: 'warning' },
  rechazado: { texto: 'Rechazado', color: 'danger' },
  anulado: { texto: 'Anulado', color: 'dark' },
}

export default function ListaComprobantes({ items, acciones, conArchivos }) {
  if (items.length === 0) return <p className="text-muted">No hay comprobantes en este período.</p>

  return (
    <div className="table-responsive">
      <table className="table table-sm align-middle">
        <thead>
          <tr>
            <th>Número</th>
            <th>Hora</th>
            <th>Mesa</th>
            <th>Cliente</th>
            <th className="text-end">Total</th>
            <th>Estado</th>
            <th aria-label="Acciones" />
          </tr>
        </thead>
        <tbody>
          {items.map((c) => {
            const estado = ESTADO[c.estado]
            return (
              <tr key={c.id}>
                <td className="text-nowrap">
                  <div className="fw-bold">{c.numero}</div>
                  <div className="small text-muted">{c.tipo === '01' ? 'Factura' : 'Boleta'}{c.modo !== 'produccion' ? ` · ${c.modo}` : ''}</div>
                </td>
                <td className="text-nowrap">{hora(c.emitidoEn)}</td>
                <td className="text-nowrap">{c.mesa ? `Mesa ${c.mesa.numero}` : '—'}</td>
                <td>
                  <div>{c.cliente}</div>
                  {c.docTipo !== '0' && <div className="small text-muted">{c.docTipo === '6' ? 'RUC' : 'Doc.'} {c.docNumero}</div>}
                </td>
                <td className="text-end text-nowrap">{soles(c.total)}</td>
                <td>
                  <span className={`badge text-bg-${estado.color}`}>{estado.texto}</span>
                  {(c.estado === 'rechazado' || c.estado === 'pendiente') && c.sunatMensaje && (
                    <div className="small text-muted" style={{ maxWidth: 260 }}>
                      {c.sunatCodigo ? `${c.sunatCodigo}: ` : ''}{c.sunatMensaje}
                      {c.estado === 'pendiente' && c.intentos > 0 && ` (intento ${c.intentos})`}
                    </div>
                  )}
                  {c.correoEnviadoEn && <div className="small text-muted">Correo enviado a {c.correoDestino}</div>}
                  {c.correoError && !c.correoEnviadoEn && <div className="small text-danger">{c.correoError}</div>}
                </td>
                <td className="text-end text-nowrap">
                  {['aceptado', 'simulado', 'pendiente'].includes(c.estado) && (
                    <>
                      <button type="button" className="btn btn-outline-dark btn-sm me-1" onClick={() => acciones.pdf(c)}>PDF</button>
                      <button type="button" className="btn btn-outline-secondary btn-sm me-1" onClick={() => acciones.correo(c)}>Correo</button>
                    </>
                  )}
                  {(c.estado === 'pendiente' || c.estado === 'rechazado') && (
                    <button type="button" className="btn btn-warning btn-sm me-1" onClick={() => acciones.reintentar(c)}>
                      {c.estado === 'rechazado' ? 'Volver a emitir' : 'Reintentar'}
                    </button>
                  )}
                  {conArchivos && c.modo !== 'simulado' && (
                    <>
                      <button type="button" className="btn btn-link btn-sm" onClick={() => acciones.archivo(c, 'xml')}>XML</button>
                      {c.estado === 'aceptado' && (
                        <button type="button" className="btn btn-link btn-sm" onClick={() => acciones.archivo(c, 'cdr')}>CDR</button>
                      )}
                    </>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
