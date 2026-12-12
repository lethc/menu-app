/**
 * COMPONENTE: FichaPlato
 * El plato en grande: foto, precio y descripción. Se abre al tocar un plato en la carta
 * o una recomendación del asistente.
 */
import { useEffect } from 'react'
import { soles } from '../../api'
import ControlCantidad from './ControlCantidad'

export default function FichaPlato({ plato, cantidad, onCambiar, onCerrar }) {
  // La tecla Escape también cierra la ficha.
  useEffect(() => {
    const alPulsar = (e) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', alPulsar)
    return () => window.removeEventListener('keydown', alPulsar)
  }, [onCerrar])

  return (
    <div className="hoja-fondo" onClick={onCerrar}>
      {/* stopPropagation: tocar dentro de la hoja no debe cerrarla */}
      <div className="hoja ficha" role="dialog" aria-modal="true" aria-label={plato.nombre} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="btn-close ficha-cerrar" aria-label="Cerrar" onClick={onCerrar} />
        {plato.imagen && <img className="ficha-foto" src={plato.imagen} alt={plato.nombre} />}
        <div className="ficha-cuerpo">
          <span className="badge text-bg-light mb-2">{plato.categoria}</span>
          <h2 className="mb-1">{plato.nombre}</h2>
          {plato.descripcion && <p className="text-muted mb-3">{plato.descripcion}</p>}
          <div className="d-flex justify-content-between align-items-center mt-3">
            <span className="ficha-precio">{soles(plato.precio)}</span>
            <ControlCantidad cantidad={cantidad} onCambiar={onCambiar} nombre={plato.nombre} conTexto />
          </div>
        </div>
      </div>
    </div>
  )
}
