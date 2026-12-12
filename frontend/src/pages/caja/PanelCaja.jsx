/**
 * PÁGINA: Panel de caja (/caja)
 * Muestra las cuentas abiertas de los 3 pisos y se actualiza cada 3 segundos.
 * Arriba, un resumen: mesas ocupadas, dinero por cobrar y pagos por confirmar.
 * Desde aquí la caja confirma pagos, cobra, cierra mesas y registra a los clientes
 * que se fueron sin pagar. Suena un bip cuando un cliente avisa un pago nuevo.
 */
import { useRef, useState } from 'react'
import api, { mensajeDeError, soles } from '../../api'
import Indicadores from '../../components/Indicadores'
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
      <div className="titulo-pagina">
        <div>
          <h1>Caja</h1>
          <p>Cuentas abiertas de los 3 pisos · se actualiza cada 3 segundos</p>
        </div>
      </div>
      {error && <div className="alert alert-warning py-2">{error}</div>}

      <Indicadores
        items={[
          { etiqueta: 'Mesas ocupadas', valor: cuentas.length, icono: '🍽️' },
          { etiqueta: 'Por cobrar', valor: soles(porCobrar), icono: '💰' },
          { etiqueta: 'Pagos por confirmar', valor: pagosPorConfirmar, icono: '📲', tono: 'aji' },
        ]}
      />

      <ListaCuentas cuentas={cuentas} puedeRegistrarFuga acciones={acciones} />

      <h2 className="titulo-seccion mt-5">Boletas y facturas de hoy</h2>
      <PanelComprobantes />
    </>
  )
}
