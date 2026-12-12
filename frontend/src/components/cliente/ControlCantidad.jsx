/**
 * COMPONENTE: ControlCantidad
 * Botón redondo "+ Agregar" y, cuando el plato ya está en el pedido, "−  2  +".
 * Es un componente "controlado": no guarda estado propio, recibe la cantidad
 * por props y avisa los cambios al componente padre con onCambiar(nuevaCantidad).
 */
const MAXIMO = 20 // el mismo límite que valida el backend (MAX_CANTIDAD_POR_PLATO)

// "conTexto": muestra "+ Agregar" en lugar del botón redondo (donde hay espacio, como la ficha del plato).
export default function ControlCantidad({ cantidad, onCambiar, nombre = 'el plato', conTexto = false }) {
  if (cantidad === 0) {
    return (
      <button type="button" className={`agregar ${conTexto ? 'con-texto' : ''}`} onClick={() => onCambiar(1)} aria-label={`Agregar ${nombre}`}>
        <span aria-hidden="true">+</span>
        {conTexto && 'Agregar'}
      </button>
    )
  }

  return (
    <div className="cantidad" role="group" aria-label={`Cantidad de ${nombre}`}>
      <button type="button" onClick={() => onCambiar(cantidad - 1)} aria-label="Quitar uno">−</button>
      <output aria-live="polite">{cantidad}</output>
      <button type="button" disabled={cantidad >= MAXIMO} onClick={() => onCambiar(cantidad + 1)} aria-label="Agregar uno">+</button>
    </div>
  )
}
