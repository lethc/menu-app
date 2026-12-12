/**
 * COMPONENTE: TuComprobante (cliente)
 * Sección de la cuenta para la boleta o factura:
 *   - Mesa abierta: el cliente puede dejar sus datos (DNI para su boleta o RUC para una factura).
 *     Si no hace nada, al terminar se emite una boleta a "Clientes varios", que es lo que exige SUNAT.
 *   - Mesa cerrada: se muestra el comprobante emitido con sus opciones (PDF, correo). Si aún no se emitió
 *     (se espera unos minutos por si el cliente quiere factura), puede completar sus datos y se emite al instante.
 * Props: token (de la mesa), datos (respuesta de la cuenta: comprobante, codigo, consumido, estado), onCambio
 */
import { useState } from 'react'
import api from '../../api'
import FormDatosComprobante from '../comprobantes/FormDatosComprobante'
import ComprobanteListo from './ComprobanteListo'

const TIPO_DOC = { 1: 'DNI', 4: 'Carné de extranjería', 7: 'Pasaporte', 6: 'RUC' }

export default function TuComprobante({ token, datos, onCambio }) {
  const [editando, setEditando] = useState(false)
  const { comprobante, codigo, consumido, estado } = datos
  const { pedido, emitido } = comprobante
  const cerrada = estado === 'cerrada'

  async function guardar(peticion) {
    await api.put(`/publico/mesas/${token}/comprobante`, { ...peticion, codigo })
    setEditando(false)
    await onCambio()
  }

  async function quitar() {
    await api.delete(`/publico/mesas/${token}/comprobante`)
    await onCambio()
  }

  if (emitido) return <ComprobanteListo codigo={codigo} info={emitido} correoDisponible={comprobante.puedeCorreo} />

  return (
    <div className="card mb-3">
      <div className="card-body">
        <h2 className="h6 mb-1">Tu comprobante</h2>
        {comprobante.esPrueba && <span className="badge text-bg-secondary mb-2">Modo de prueba</span>}

        {editando ? (
          <FormDatosComprobante
            inicial={pedido}
            consumido={consumido}
            limite={comprobante.limiteSinDocumento}
            puedeCorreo={comprobante.puedeCorreo}
            onGuardar={guardar}
            onCancelar={() => setEditando(false)}
            textoBoton={cerrada ? 'Emitir mi comprobante' : 'Guardar mis datos'}
          />
        ) : pedido ? (
          <>
            <div className="small mb-2">
              <strong>{pedido.tipo === 'factura' ? 'Factura' : 'Boleta'}</strong>
              {pedido.docTipo !== '0' && (
                <> · {TIPO_DOC[pedido.docTipo]} {pedido.docNumero} · {pedido.nombre}</>
              )}
              {pedido.docTipo === '0' && <> a «Clientes varios»</>}
              {pedido.email && <div className="text-muted">Te lo enviaremos a {pedido.email}</div>}
            </div>
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => setEditando(true)}>Cambiar</button>
              {!cerrada && <button type="button" className="btn btn-link btn-sm" onClick={quitar}>Quitar mis datos</button>}
            </div>
          </>
        ) : (
          <>
            <p className="small text-muted mb-2">
              {cerrada
                ? 'Estamos preparando tu boleta. Si la necesitas con tu DNI o quieres factura, completa tus datos y la emitimos al instante.'
                : 'Al terminar te daremos tu boleta electrónica. Si la quieres con tu DNI o necesitas factura, escribe tus datos aquí.'}
            </p>
            <button type="button" className="btn btn-outline-dark btn-sm" onClick={() => setEditando(true)}>
              Poner mis datos
            </button>
          </>
        )}
        {cerrada && !emitido && !editando && <p className="small text-muted mt-2 mb-0">Esta pantalla se actualiza sola.</p>}
      </div>
    </div>
  )
}
