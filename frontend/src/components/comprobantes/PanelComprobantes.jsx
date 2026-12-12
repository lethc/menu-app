/**
 * COMPONENTE: PanelComprobantes
 * Todo lo del personal sobre boletas y facturas en un solo bloque (caja y admin):
 * cuentas por emitir, lista de comprobantes con sus acciones y, en el admin, el estado de la facturación
 * y filtros por fecha, tipo y estado. Se actualiza cada 5 segundos.
 */
import { useState } from 'react'
import api, { abrirArchivo, descargarArchivo, mensajeDeError } from '../../api'
import useIntervalo from '../../hooks/useIntervalo'
import EstadoFacturacion from './EstadoFacturacion'
import ListaComprobantes from './ListaComprobantes'
import PorEmitir from './PorEmitir'

const hoy = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10) // fecha de Lima

export default function PanelComprobantes({ completo }) {
  const [datos, setDatos] = useState({ items: [], porEmitir: [], resumen: null })
  const [estado, setEstado] = useState(null)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [filtros, setFiltros] = useState({ desde: hoy(), hasta: hoy(), tipo: '', estado: '', texto: '' })

  async function cargar() {
    try {
      const params = Object.fromEntries(Object.entries(completo ? filtros : {}).filter(([, v]) => v))
      const { data } = await api.get('/comprobantes', { params })
      setDatos(data)
      if (completo) setEstado((await api.get('/comprobantes/estado')).data)
      setError('')
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }
  useIntervalo(cargar, 5000)

  // Ejecuta una acción mostrando el error o el aviso, y recarga la pantalla.
  async function ejecutar(peticion, mensajeOk) {
    setError('')
    setAviso('')
    try {
      await peticion()
      if (mensajeOk) setAviso(mensajeOk)
    } catch (e) {
      setError(mensajeDeError(e))
    }
    cargar()
  }

  const acciones = {
    pdf: (c) => ejecutar(() => abrirArchivo(`/comprobantes/${c.id}/pdf`)),
    archivo: (c, tipo) => ejecutar(() => descargarArchivo(`/comprobantes/${c.id}/${tipo}`, `${tipo === 'cdr' ? 'R-' : ''}${c.numero}.xml`)),
    reintentar: (c) => ejecutar(() => api.post(`/comprobantes/${c.id}/reintentar`), `Se reintentó ${c.numero}.`),
    correo: (c) => {
      const destino = window.prompt('¿A qué correo enviamos el comprobante?', c.correoDestino || '')
      if (!destino) return
      return ejecutar(() => api.post(`/comprobantes/${c.id}/correo`, { email: destino }), `Enviado a ${destino}.`)
    },
    emitirAhora: (c) => ejecutar(() => api.post(`/comprobantes/cuenta/${c.cuentaId}/emitir`), 'Comprobante emitido.'),
    guardarYEmitir: async (c, peticion) => {
      await api.post(`/comprobantes/cuenta/${c.cuentaId}`, peticion)
      setAviso('Datos guardados y comprobante emitido.')
      cargar()
    },
  }

  return (
    <>
      {completo && <EstadoFacturacion estado={estado} />}
      {error && <div className="alert alert-warning py-2">{error}</div>}
      {aviso && <div className="alert alert-success py-2">{aviso}</div>}

      <PorEmitir cuentas={datos.porEmitir} acciones={acciones} />

      {completo && (
        <form className="row g-2 mb-3" onSubmit={(e) => { e.preventDefault(); cargar() }}>
          <div className="col-6 col-md-2">
            <label className="form-label small mb-0" htmlFor="f-desde">Desde</label>
            <input id="f-desde" type="date" className="form-control form-control-sm" value={filtros.desde} max={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} />
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small mb-0" htmlFor="f-hasta">Hasta</label>
            <input id="f-hasta" type="date" className="form-control form-control-sm" value={filtros.hasta} min={filtros.desde} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} />
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small mb-0" htmlFor="f-tipo">Tipo</label>
            <select id="f-tipo" className="form-select form-select-sm" value={filtros.tipo} onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })}>
              <option value="">Todos</option>
              <option value="03">Boletas</option>
              <option value="01">Facturas</option>
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label small mb-0" htmlFor="f-estado">Estado</label>
            <select id="f-estado" className="form-select form-select-sm" value={filtros.estado} onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })}>
              <option value="">Todos</option>
              <option value="aceptado">Aceptados</option>
              <option value="pendiente">Pendientes</option>
              <option value="rechazado">Rechazados</option>
              <option value="simulado">Simulados</option>
              <option value="anulado">Anulados</option>
            </select>
          </div>
          <div className="col-12 col-md-4">
            <label className="form-label small mb-0" htmlFor="f-texto">Buscar (cliente, documento o serie)</label>
            <input id="f-texto" className="form-control form-control-sm" value={filtros.texto} onChange={(e) => setFiltros({ ...filtros, texto: e.target.value })} />
          </div>
        </form>
      )}

      {datos.resumen && completo && (
        <p className="small text-muted">
          {datos.resumen.total} comprobante(s): {datos.resumen.aceptados} válidos, {datos.resumen.pendientes} pendientes, {datos.resumen.rechazados} rechazados.
        </p>
      )}
      <ListaComprobantes items={datos.items} acciones={acciones} conArchivos={completo} />
    </>
  )
}
