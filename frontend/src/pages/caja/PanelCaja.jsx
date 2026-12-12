/**
 * PÁGINA: Panel de caja (/caja)
 * Muestra las cuentas abiertas de los 3 pisos y se actualiza cada 3 segundos.
 * Arriba, un resumen: mesas ocupadas, dinero por cobrar y pagos por confirmar.
 * Desde aquí la caja confirma pagos, cobra, cierra mesas y registra a los clientes
 * que se fueron sin pagar. Suena un bip cuando un cliente avisa un pago nuevo.
 */
import { useRef, useState } from 'react'
import api, { mensajeDeError, soles } from '../../api'
import ListaCuentas from '../../components/cuentas/ListaCuentas'
import PanelComprobantes from '../../components/comprobantes/PanelComprobantes'
import useAccionesCuenta from '../../hooks/useAccionesCuenta'
import useIntervalo from '../../hooks/useIntervalo'
import { sonarAviso } from '../../sonido'

export default function PanelCaja() {
  const [cuentas, setCuentas] = useState([])
  const [error, setError] = useState('')
  const pagosVistos = useRef(null)

  async function cargar() {
    try {
      const { data } = await api.get('/cuentas')
      const pagos = data.flatMap((c) => c.pagosPorConfirmar.map((p) => p.id))
      if (pagosVistos.current && pagos.some((id) => !pagosVistos.current.has(id))) sonarAviso()
      pagosVistos.current = new Set(pagos)
      setCuentas(data)
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  useIntervalo(cargar, 3000)
  const acciones = useAccionesCuenta(cargar, setError)

  const porCobrar = cuentas.reduce((suma, c) => suma + c.saldo, 0)
  const pagosPorConfirmar = cuentas.reduce((suma, c) => suma + c.pagosPorConfirmar.length, 0)

  return (
    <>
      <h1 className="h3 mb-3">Caja</h1>
      {error && <div className="alert alert-warning py-2">{error}</div>}

      {/* Resumen */}
      <div className="row g-3 mb-4">
        {[
          ['Mesas ocupadas', cuentas.length],
          ['Por cobrar', soles(porCobrar)],
          ['Pagos por confirmar', pagosPorConfirmar],
        ].map(([titulo, valor]) => (
          <div key={titulo} className="col-4">
            <div className="card text-center">
              <div className="card-body py-2">
                <div className="small text-muted">{titulo}</div>
                <div className="fs-4 fw-bold">{valor}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ListaCuentas cuentas={cuentas} puedeRegistrarFuga acciones={acciones} />

      <h2 className="h4 mt-5 mb-3">Boletas y facturas de hoy</h2>
      <PanelComprobantes />
    </>
  )
}
