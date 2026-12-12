/**
 * PÁGINA: Mi comprobante (/comprobante/:codigo)
 * El cliente vuelve a ver su boleta o factura con el enlace privado de su cuenta (no hace falta iniciar sesión).
 * Si todavía no se emitió, la pantalla se actualiza sola hasta que esté lista.
 */
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import api from '../../api'
import ComprobanteListo from '../../components/cliente/ComprobanteListo'
import Marca from '../../components/Marca'
import useIntervalo from '../../hooks/useIntervalo'

export default function Comprobante() {
  const { codigo } = useParams()
  const [info, setInfo] = useState(null)
  const [noExiste, setNoExiste] = useState(false)

  async function cargar() {
    try {
      const { data } = await api.get(`/publico/comprobantes/${codigo}`)
      setInfo(data)
    } catch (e) {
      if (e.response?.status === 404) setNoExiste(true)
    }
  }
  // Se consulta cada 5 s solo mientras falta emitirlo (si ya está listo no hace falta).
  useIntervalo(() => (!info || info.estado === 'sin_emitir' || info.estado === 'pendiente') && !noExiste && cargar(), 5000)

  return (
    <div className="container py-4" style={{ maxWidth: 480 }}>
      <div className="mb-3"><Marca /></div>
      <h1 className="h4 mb-3">Tu comprobante</h1>
      {noExiste && <div className="alert alert-warning">No encontramos este comprobante. Revisa que el enlace esté completo.</div>}
      {!noExiste && !info && <p className="text-muted">Cargando…</p>}
      {info?.estado === 'sin_emitir' && (
        <div className="alert alert-info">{info.motivo} Esta pantalla se actualiza sola.</div>
      )}
      {info && info.estado !== 'sin_emitir' && <ComprobanteListo codigo={codigo} info={info} correoDisponible={info.correoDisponible} />}
      {info && <p className="small text-muted mt-3">{info.restaurante}</p>}
    </div>
  )
}
