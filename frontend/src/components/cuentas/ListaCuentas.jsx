/**
 * COMPONENTE: ListaCuentas
 * Tarjetas con las cuentas abiertas. Lo usan la caja (3 pisos) y el mozo (su piso).
 * En cada cuenta se ve lo consumido, lo pagado y lo que falta, y se puede:
 *   - Confirmar ("Llegó") o rechazar ("No llegó") los pagos que avisó el cliente.
 *   - Cobrar directamente (efectivo, tarjeta…).
 *   - Cerrar la mesa, solo cuando no debe nada.
 *   - Registrar que se fueron sin pagar (solo caja y admin).
 *
 * Alertas contra clientes que se van sin pagar:
 *   - "Pidió la cuenta": la mesa tocó "Pedir la cuenta".
 *   - "Comió y no pagó": ya se le entregó todo hace 20 minutos o más y aún debe.
 * Las cuentas con pagos por confirmar o con alertas aparecen primero.
 * Si el cliente pidió boleta con DNI o factura se ve una etiqueta; la caja (no el mozo) puede ver y corregir los datos.
 */
import { useState } from 'react'
import { soles } from '../../api'
import { minutosDesde } from '../../estados'
import FormCobro from './FormCobro'
import FormDatosComprobante from '../comprobantes/FormDatosComprobante'

const MINUTOS_ALERTA_SIN_PAGAR = 20

// Calcula las alertas de una cuenta.
function alertasDe(cuenta) {
  const sinPagar =
    cuenta.saldo > 0 &&
    cuenta.pedidosEnCurso === 0 &&
    cuenta.ultimaEntrega &&
    minutosDesde(cuenta.ultimaEntrega) >= MINUTOS_ALERTA_SIN_PAGAR
  return { sinPagar, pidioCuenta: cuenta.pidioCuenta, porConfirmar: cuenta.pagosPorConfirmar.length > 0 }
}

// Prioridad para ordenar: primero pagos por confirmar, luego alertas, luego el resto.
function prioridad(cuenta) {
  const a = alertasDe(cuenta)
  if (a.porConfirmar) return 0
  if (a.sinPagar) return 1
  if (a.pidioCuenta) return 2
  return 3
}

export default function ListaCuentas({ cuentas, puedeRegistrarFuga, acciones }) {
  // Quien puede registrar fugas (caja y admin) también maneja los datos personales del comprobante.
  const puedeEditarComprobante = puedeRegistrarFuga
  // Id de la cuenta cuyo formulario de cobro está abierto (solo uno a la vez).
  const [cobrando, setCobrando] = useState(null)
  // Id de la cuenta cuyos datos de comprobante se están editando.
  const [editandoComprobante, setEditandoComprobante] = useState(null)

  if (cuentas.length === 0) return <p className="nada">No hay cuentas abiertas. Aparecen cuando una mesa hace su primer pedido.</p>

  // [...cuentas] copia el arreglo antes de ordenarlo: sort() modifica el original.
  const ordenadas = [...cuentas].sort((a, b) => prioridad(a) - prioridad(b) || a.mesa.numero - b.mesa.numero)

  return (
    <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3">
      {ordenadas.map((cuenta) => {
        const alertas = alertasDe(cuenta)
        const disponible = Math.round((cuenta.saldo - cuenta.porConfirmar) * 100) / 100
        const sePuedeCerrar = cuenta.saldo <= 0 && cuenta.pedidosEnCurso === 0 && cuenta.porConfirmar === 0
        let borde = ''
        if (alertas.sinPagar) borde = 'border-danger border-3'
        else if (alertas.porConfirmar || alertas.pidioCuenta) borde = 'border-warning border-3'

        return (
          <div key={cuenta.id} className="col">
            <div className={`card h-100 ${borde}`}>
              <div className="card-header d-flex justify-content-between align-items-center">
                <div>
                  <span className="ticket-mesa">Mesa {cuenta.mesa.numero}</span>
                  <small className="text-muted ms-2">{cuenta.mesa.piso}</small>
                </div>
                <small className="text-muted">hace {minutosDesde(cuenta.abiertaEn)} min</small>
              </div>

              <div className="card-body">
                {alertas.sinPagar && (
                  <div className="badge text-bg-danger me-1 mb-2">
                    Comió y no pagó · {minutosDesde(cuenta.ultimaEntrega)} min
                  </div>
                )}
                {alertas.pidioCuenta && <div className="badge text-bg-warning me-1 mb-2">Pidió la cuenta</div>}
                {cuenta.pedidosEnCurso > 0 && (
                  <div className="badge text-bg-secondary me-1 mb-2">{cuenta.pedidosEnCurso} pedido(s) en curso</div>
                )}
                {cuenta.comprobante?.tipo === 'factura' && <div className="badge text-bg-info me-1 mb-2">Pidió factura</div>}
                {cuenta.comprobante?.tipo === 'boleta' && cuenta.comprobante.docTipo && cuenta.comprobante.docTipo !== '0' && (
                  <div className="badge text-bg-info me-1 mb-2">Boleta con documento</div>
                )}

                <table className="table table-sm mb-2">
                  <tbody>
                    <tr>
                      <td>Consumido</td>
                      <td className="text-end">{soles(cuenta.consumido)}</td>
                    </tr>
                    <tr>
                      <td>Pagado</td>
                      <td className="text-end">{soles(cuenta.pagado)}</td>
                    </tr>
                    <tr className="fw-bold">
                      <td>Falta pagar</td>
                      <td className="text-end">{soles(cuenta.saldo)}</td>
                    </tr>
                  </tbody>
                </table>

                {/* Pagos que avisó el cliente: revisar la notificación EN EL CELULAR DEL NEGOCIO */}
                {cuenta.pagosPorConfirmar.map((pago) => (
                  <div key={pago.id} className="alert alert-warning py-2 mb-2">
                    <div className="small">
                      Por confirmar: <strong>{pago.metodo}</strong> {soles(pago.monto)} · hace{' '}
                      {minutosDesde(pago.createdAt)} min
                    </div>
                    <div className="d-flex gap-2 mt-1">
                      <button
                        type="button"
                        className="btn btn-success btn-sm flex-fill"
                        onClick={() => acciones.revisarPago(pago, 'confirmado')}
                      >
                        Llegó ✓
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => acciones.revisarPago(pago, 'rechazado')}
                      >
                        No llegó
                      </button>
                    </div>
                  </div>
                ))}

                {puedeEditarComprobante && cuenta.comprobante?.nombre && (
                  <div className="small text-muted mb-2">
                    {cuenta.comprobante.tipo === 'factura' ? 'RUC' : 'Doc.'} {cuenta.comprobante.docNumero} · {cuenta.comprobante.nombre}
                  </div>
                )}

                {editandoComprobante === cuenta.id && (
                  <div className="mb-2">
                    <FormDatosComprobante
                      inicial={cuenta.comprobante}
                      consumido={cuenta.consumido}
                      limite={700}
                      puedeCorreo
                      textoBoton="Guardar datos"
                      onGuardar={async (peticion) => {
                        await acciones.guardarDatosComprobante(cuenta, peticion)
                        setEditandoComprobante(null)
                      }}
                      onCancelar={() => setEditandoComprobante(null)}
                    />
                  </div>
                )}

                {cobrando === cuenta.id ? (
                  <FormCobro
                    disponible={disponible}
                    onCobrar={async (datos) => {
                      await acciones.cobrar(cuenta, datos)
                      setCobrando(null)
                    }}
                    onCancelar={() => setCobrando(null)}
                  />
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {disponible > 0 && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setCobrando(cuenta.id)}>
                        Cobrar
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline-success btn-sm"
                      disabled={!sePuedeCerrar}
                      title={sePuedeCerrar ? '' : 'Solo se cierra cuando no debe nada y todo se entregó'}
                      onClick={() => acciones.cerrar(cuenta)}
                    >
                      Cerrar mesa
                    </button>
                    {puedeEditarComprobante && editandoComprobante !== cuenta.id && (
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => setEditandoComprobante(cuenta.id)}
                      >
                        Datos del comprobante
                      </button>
                    )}
                    {puedeRegistrarFuga && cuenta.saldo > 0 && (
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm ms-auto"
                        onClick={() => acciones.registrarFuga(cuenta)}
                      >
                        Se fue sin pagar
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
