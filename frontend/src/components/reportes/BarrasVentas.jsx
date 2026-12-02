/**
 * COMPONENTE: BarrasVentas
 * Gráfico de barras verticales con las ventas de cada día, hecho solo con HTML y CSS
 * (sin librería de gráficos, para mantener el proyecto simple).
 * La barra más alta mide el 100 % del alto y las demás se calculan en proporción.
 *
 * Props: datos = [{ dia: '2026-12-01', monto: 1432 }, ...]
 */
import { soles } from '../../api'

// "2026-12-01" → "1 dic". Se usa el mediodía para que el cambio de zona horaria no cambie el día.
const etiquetaDia = (dia) =>
  new Date(`${dia}T12:00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }).replace('.', '')

export default function BarrasVentas({ datos }) {
  const maximo = Math.max(...datos.map((d) => d.monto), 1) // mínimo 1 para no dividir entre 0

  return (
    <div className="d-flex align-items-end gap-1" style={{ height: 160 }}>
      {datos.map((d) => (
        <div key={d.dia} className="flex-fill d-flex flex-column justify-content-end align-items-center h-100" style={{ minWidth: 0 }}>
          {/* title = texto que aparece al pasar el mouse o mantener presionado */}
          <div
            className="w-100 bg-success rounded-top"
            style={{ height: `${(d.monto / maximo) * 100}%`, minHeight: d.monto > 0 ? 2 : 0 }}
            title={`${etiquetaDia(d.dia)}: ${soles(d.monto)}`}
          />
          {/* Con muchos días solo se rotulan algunos para que no se encimen */}
          <small className="text-muted" style={{ fontSize: 10, height: 14, whiteSpace: 'nowrap' }}>
            {datos.length <= 10 || datos.indexOf(d) % Math.ceil(datos.length / 8) === 0 ? etiquetaDia(d.dia) : ''}
          </small>
        </div>
      ))}
    </div>
  )
}
