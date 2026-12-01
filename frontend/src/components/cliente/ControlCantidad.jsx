/**
 * COMPONENTE: ControlCantidad
 * Botones "−  2  +" para cambiar cuántas unidades de un plato hay en el carrito.
 * Si la cantidad es 0, muestra el botón "Agregar".
 * Es un componente "controlado": no guarda estado propio, recibe la cantidad
 * por props y avisa los cambios al componente padre con onCambiar(nuevaCantidad).
 */
const MAXIMO = 20 // el mismo límite que valida el backend (MAX_CANTIDAD_POR_PLATO)

export default function ControlCantidad({ cantidad, onCambiar }) {
  if (cantidad === 0) {
    return (
      <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => onCambiar(1)}>
        Agregar
      </button>
    )
  }

  return (
    <div className="btn-group btn-group-sm" role="group" aria-label="Cantidad">
      <button type="button" className="btn btn-outline-primary" onClick={() => onCambiar(cantidad - 1)}>
        −
      </button>
      <span className="btn btn-primary disabled" style={{ minWidth: 36 }}>
        {cantidad}
      </span>
      <button
        type="button"
        className="btn btn-outline-primary"
        disabled={cantidad >= MAXIMO}
        onClick={() => onCambiar(cantidad + 1)}
      >
        +
      </button>
    </div>
  )
}
