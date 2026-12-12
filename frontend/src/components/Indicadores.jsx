/**
 * COMPONENTE: Indicadores
 * Fila de tarjetas con un número grande y su etiqueta (pedidos por confirmar, llamadas, etc.).
 * tono: '' (verde), 'aji' (pide atención) o 'rocoto' (urgente). Si el valor es 0 se muestra en gris.
 */
export default function Indicadores({ items }) {
  return (
    <div className="indicadores">
      {items.map(({ etiqueta, valor, icono, tono = '' }) => (
        <div key={etiqueta} className={`indicador ${valor === 0 ? 'en-cero' : ''}`}>
          <span className={`indicador-icono ${tono}`} aria-hidden="true">{icono}</span>
          <div>
            <div className="indicador-valor">{valor}</div>
            <div className="indicador-etiqueta">{etiqueta}</div>
          </div>
        </div>
      ))}
    </div>
  )
}
