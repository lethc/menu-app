/**
 * COMPONENTE: MiCuenta (cliente)
 * Muestra la cuenta de la mesa y permite pagar desde el celular:
 *   1. Lo consumido (agrupado por plato), lo pagado y lo que falta pagar.
 *   2. Cuánto pagar: todo, dividido entre varias personas u otro monto.
 *   3. Cómo pagar:
 *      - Yape / Plin: se muestra el número del negocio; el cliente paga desde su app y toca "Ya pagué".
 *      - Efectivo / Tarjeta: se avisa al mozo para que venga a cobrar.
 *   Todos los pagos quedan "por confirmar" hasta que el personal verifica que el dinero llegó.
 * Se actualiza cada 5 segundos. Cuando todo está pagado y entregado, la cuenta se cierra sola
 * y el cliente ve "¡Gracias!".
 */
import { useState } from 'react'
import api, { mensajeDeError, soles } from '../../api'
import useIntervalo from '../../hooks/useIntervalo'
import TuComprobante from './TuComprobante'

const MEDIOS = [
  { clave: 'yape', texto: 'Yape', detalle: 'Desde tu celular', icono: '📱' },
  { clave: 'plin', texto: 'Plin', detalle: 'Desde tu celular', icono: '📲' },
  { clave: 'efectivo', texto: 'Efectivo', detalle: 'El mozo te cobra', icono: '💵' },
  { clave: 'tarjeta', texto: 'Tarjeta', detalle: 'El mozo trae el POS', icono: '💳' },
]
const ESTADO_PAGO = {
  pendiente: { texto: 'Por confirmar', color: 'warning' },
  confirmado: { texto: 'Confirmado', color: 'success' },
}
const redondear = (n) => Math.round(n * 100) / 100

export default function MiCuenta({ token }) {
  const [cuenta, setCuenta] = useState(null)
  const [modo, setModo] = useState('todo') // 'todo' | 'dividir' | 'otro'
  const [personas, setPersonas] = useState(2)
  const [otroMonto, setOtroMonto] = useState('')
  const [medio, setMedio] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [mensaje, setMensaje] = useState('')

  // El código privado de la cuenta se guarda en este celular: así, cuando la mesa se cierre,
  // solo quien pagó desde aquí puede recuperar su comprobante (otro cliente en la misma mesa no).
  const claveCodigo = `comprobante:${token}`

  async function cargar() {
    try {
      const guardado = localStorage.getItem(claveCodigo)
      const { data } = await api.get(`/publico/mesas/${token}/cuenta`, { params: guardado ? { codigo: guardado } : {} })
      if (data.codigo) localStorage.setItem(claveCodigo, data.codigo)
      setCuenta(data)
    } catch {
      // se reintenta en 5 s
    }
  }

  useIntervalo(cargar, 5000)

  if (!cuenta) return <p className="text-muted">Cargando tu cuenta…</p>
  if (cuenta.estado === null) {
    // Si ya pagó antes desde este celular, puede volver a ver su comprobante con el enlace privado.
    const ultimo = localStorage.getItem(claveCodigo)
    return (
      <div className="vacio">
        <span className="vacio-icono" aria-hidden="true">🧾</span>
        <p>Cuando la cocina reciba tu pedido, aquí verás lo que llevas consumido y podrás pagar.</p>
        {ultimo && <a href={`/comprobante/${ultimo}`}>Ver mi último comprobante</a>}
      </div>
    )
  }
  if (cuenta.estado === 'cerrada') {
    return (
      <>
        <div className="alert alert-success text-center py-4">
          <div className="fs-4">¡Gracias!</div>
          Tu cuenta está pagada. Esperamos verte pronto.
        </div>
        {cuenta.comprobante && <TuComprobante token={token} datos={cuenta} onCambio={cargar} />}
      </>
    )
  }

  // Lo que todavía se puede pagar: el saldo menos los pagos que esperan confirmación.
  const disponible = redondear(cuenta.saldo - cuenta.porConfirmar)

  // Monto según la opción elegida.
  let monto = disponible
  // Al dividir se reparte el TOTAL de la cuenta (no lo que falta): si 2 amigos pagan por separado,
  // a los dos les toca la misma parte. Math.min evita pedir más de lo que falta pagar.
  if (modo === 'dividir') monto = Math.min(redondear(cuenta.consumido / personas), disponible)
  if (modo === 'otro') monto = redondear(Number(otroMonto) || 0)
  // El botón de pagar se desactiva si el monto no es válido (el backend también lo valida).
  const montoValido = monto > 0 && monto <= disponible

  async function pagar() {
    setEnviando(true)
    setMensaje('')
    try {
      await api.post(`/publico/mesas/${token}/pagos`, { monto, metodo: medio })
      setMensaje(
        medio === 'yape' || medio === 'plin'
          ? 'Avisamos al personal. Confirmarán tu pago en cuanto vean la notificación.'
          : 'Avisamos al mozo: vendrá a tu mesa a cobrarte.',
      )
      setMedio('')
      setOtroMonto('')
      await cargar()
    } catch (e) {
      setMensaje(mensajeDeError(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      {/* 1. Detalle de la cuenta */}
      <ul className="list-group mb-3">
        {cuenta.lineas.map((linea) => (
          <li key={`${linea.nombre}-${linea.precio}`} className="list-group-item d-flex justify-content-between">
            <span>
              {linea.cantidad} × {linea.nombre}
            </span>
            <span>{soles(linea.cantidad * linea.precio)}</span>
          </li>
        ))}
        <li className="list-group-item d-flex justify-content-between fw-bold">
          <span>Total</span>
          <span>{soles(cuenta.consumido)}</span>
        </li>
        {cuenta.pagos.map((pago) => (
          <li key={pago.id} className="list-group-item d-flex justify-content-between small">
            <span>
              Pago con {pago.metodo}{' '}
              <span className={`badge text-bg-${ESTADO_PAGO[pago.estado].color}`}>{ESTADO_PAGO[pago.estado].texto}</span>
            </span>
            <span>− {soles(pago.monto)}</span>
          </li>
        ))}
        <li className="list-group-item d-flex justify-content-between fs-5 fw-bold">
          <span>Falta pagar</span>
          <span>{soles(cuenta.saldo)}</span>
        </li>
      </ul>

      {mensaje && <div className="alert alert-info py-2">{mensaje}</div>}

      {cuenta.comprobante && <TuComprobante token={token} datos={cuenta} onCambio={cargar} />}

      {/* 2 y 3. Formulario de pago: solo si queda algo por pagar que nadie haya avisado */}
      {disponible > 0 && (
        <div className="card">
          <div className="card-body">
            <h2 className="h6">¿Cuánto vas a pagar?</h2>
            <div className="segmentos mb-3" role="group" aria-label="Cuánto vas a pagar">
              {[
                ['todo', 'Todo'],
                ['dividir', 'Dividir'],
                ['otro', 'Otro monto'],
              ].map(([clave, texto]) => (
                <button key={clave} type="button" aria-pressed={modo === clave} onClick={() => setModo(clave)}>
                  {texto}
                </button>
              ))}
            </div>

            {modo === 'dividir' && (
              <div className="d-flex align-items-center gap-2 mb-2">
                <span>Entre</span>
                <select
                  className="form-select w-auto"
                  value={personas}
                  onChange={(e) => setPersonas(Number(e.target.value))}
                >
                  {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <span>personas</span>
              </div>
            )}
            {modo === 'otro' && (
              <input
                type="number"
                step="0.10"
                min="0"
                className="form-control mb-2"
                placeholder={`Hasta ${soles(disponible)}`}
                value={otroMonto}
                onChange={(e) => setOtroMonto(e.target.value)}
              />
            )}
            <div className="a-pagar">
              <span>A pagar</span>
              <strong>{soles(monto)}</strong>
            </div>

            <h2 className="h6">¿Cómo vas a pagar?</h2>
            <div className="medios-pago mb-3">
              {MEDIOS.map(({ clave, texto, detalle, icono }) => (
                <button key={clave} type="button" className="medio-pago" aria-pressed={medio === clave} onClick={() => setMedio(clave)}>
                  <span className="medio-icono" aria-hidden="true">{icono}</span>
                  <span>
                    <strong>{texto}</strong>
                    <small>{detalle}</small>
                  </span>
                </button>
              ))}
            </div>

            {(medio === 'yape' || medio === 'plin') && (
              <div className="alert alert-secondary">
                Paga <strong>{soles(monto)}</strong> desde tu app de {medio === 'yape' ? 'Yape' : 'Plin'} al número{' '}
                <strong>{cuenta.yape.numero}</strong> ({cuenta.yape.titular}). Cuando termines, toca "Ya pagué".
              </div>
            )}
            {(medio === 'efectivo' || medio === 'tarjeta') && (
              <div className="alert alert-secondary">El mozo vendrá a tu mesa a cobrarte {soles(monto)}.</div>
            )}

            {medio && (
              <button
                type="button"
                className="btn btn-success btn-lg w-100"
                disabled={!montoValido || enviando}
                onClick={pagar}
              >
                {medio === 'yape' || medio === 'plin' ? `Ya pagué ${soles(monto)}` : 'Avisar al mozo'}
              </button>
            )}
            {!montoValido && <div className="text-danger small mt-1">El monto debe ser entre S/ 0.10 y {soles(disponible)}</div>}
          </div>
        </div>
      )}
      {disponible <= 0 && cuenta.porConfirmar > 0 && (
        <p className="text-muted">Estamos confirmando tus pagos. Esta pantalla se actualiza sola.</p>
      )}
    </>
  )
}
