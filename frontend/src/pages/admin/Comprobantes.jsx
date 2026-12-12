/**
 * PÁGINA: Comprobantes (/admin/comprobantes)
 * Boletas y facturas electrónicas: estado de la facturación, lista con filtros y acciones.
 */
import PanelComprobantes from '../../components/comprobantes/PanelComprobantes'

export default function Comprobantes() {
  return (
    <>
      <h1 className="h3 mb-3">Boletas y facturas</h1>
      <PanelComprobantes completo />
    </>
  )
}
