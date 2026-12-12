/**
 * COMPONENTE: PorEmitir
 * Cuentas ya cerradas que todavía no tienen boleta ni factura. Casi siempre es porque se está esperando unos
 * minutos por si el cliente quiere factura; si hay un problema (por ejemplo, boleta de más de S/ 700 sin DNI)
 * se muestra el motivo y la caja puede escribir los datos y emitir.
 */
import { useState } from 'react'
import { soles } from '../../api'
import { hora } from '../../estados'
import FormDatosComprobante from './FormDatosComprobante'

export default function PorEmitir({ cuentas, acciones }) {
  const [editando, setEditando] = useState(null)
  if (!cuentas.length) return null

  return (
    <div className="mb-4">
      <h2 className="h6">Cuentas cerradas sin comprobante</h2>
      <ul className="list-group">
        {cuentas.map((c) => (
          <li key={c.cuentaId} className="list-group-item">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div>
                <strong>Mesa {c.mesa.numero}</strong> · {soles(c.total)} · cerró a las {hora(c.cerradaEn)}
                {c.tipoPedido === 'factura' && <span className="badge text-bg-info ms-2">Pidió factura</span>}
                {c.motivo && <div className="small text-danger">{c.motivo}</div>}
                {!c.motivo && <div className="small text-muted">Se emitirá sola en unos minutos.</div>}
              </div>
              <div className="d-flex gap-2">
                {!c.motivo && (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => acciones.emitirAhora(c)}>Emitir ahora</button>
                )}
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setEditando(editando === c.cuentaId ? null : c.cuentaId)}>
                  Escribir datos del cliente
                </button>
              </div>
            </div>
            {editando === c.cuentaId && (
              <div className="mt-2">
                <FormDatosComprobante
                  inicial={null}
                  consumido={c.total}
                  limite={700}
                  puedeCorreo
                  textoBoton="Guardar y emitir"
                  onGuardar={async (peticion) => {
                    await acciones.guardarYEmitir(c, peticion)
                    setEditando(null)
                  }}
                  onCancelar={() => setEditando(null)}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
