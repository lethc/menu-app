/**
 * COMPONENTE: Carrito
 * Muestra los platos elegidos, permite cambiar cantidades, escribir una nota
 * para la cocina y enviar el pedido.
 * La nota vive en la página (Carta.jsx) porque el asistente también puede agregarle texto.
 * Recibe por props:
 *   - lineas:     [{ plato, cantidad }] lo que hay en el carrito
 *   - onCambiar:  (platoId, cantidad) para cambiar una cantidad
 *   - nota, onNota: el texto de la nota para la cocina y la función que lo cambia
 *   - onEnviar:   envía el pedido (con la nota); devuelve una promesa
 *   - onVolver:   regresa a la carta
 *   - onCompletar: (opcional) abre el asistente para que sugiera una bebida o un postre
 */
import { useState } from 'react'
import { soles } from '../../api'
import ControlCantidad from './ControlCantidad'

export default function Carrito({ lineas, nota, onNota, onCambiar, onEnviar, onVolver, onCompletar }) {
  const [enviando, setEnviando] = useState(false)

  const total = lineas.reduce((suma, { plato, cantidad }) => suma + plato.precio * cantidad, 0)

  async function enviar() {
    setEnviando(true) // desactiva el botón para que un doble toque no envíe el pedido dos veces
    try {
      await onEnviar()
    } finally {
      // finally se ejecuta siempre, haya salido bien o mal: vuelve a activar el botón.
      setEnviando(false)
    }
  }

  if (lineas.length === 0) {
    return (
      <div className="text-center text-muted py-5">
        <p>Tu pedido está vacío.</p>
        <button type="button" className="btn btn-primary" onClick={onVolver}>
          Ver la carta
        </button>
      </div>
    )
  }

  return (
    <>
      <h2 className="h5 mb-3">Tu pedido</h2>
      <ul className="list-group mb-3">
        {lineas.map(({ plato, cantidad }) => (
          <li key={plato.id} className="list-group-item d-flex justify-content-between align-items-center">
            <div>
              <div className="fw-semibold">{plato.nombre}</div>
              <small className="text-muted">{soles(plato.precio * cantidad)}</small>
            </div>
            <ControlCantidad cantidad={cantidad} onCambiar={(c) => onCambiar(plato.id, c)} />
          </li>
        ))}
        <li className="list-group-item d-flex justify-content-between fw-bold">
          <span>Total</span>
          <span>{soles(total)}</span>
        </li>
      </ul>

      {onCompletar && (
        <button type="button" className="btn btn-outline-primary w-100 mb-3" onClick={onCompletar}>
          ✦ ¿Completo mi comida? Sugiéreme una bebida o un postre
        </button>
      )}

      <label htmlFor="nota" className="form-label">
        Nota para la cocina (opcional)
      </label>
      <textarea
        id="nota"
        className="form-control mb-3"
        rows={2}
        maxLength={255}
        placeholder="Por ejemplo: sin cebolla, poco picante…"
        value={nota}
        onChange={(e) => onNota(e.target.value)} // cada tecla actualiza el estado
      />

      <div className="d-grid gap-2">
        <button type="button" className="btn btn-success btn-lg" onClick={enviar} disabled={enviando}>
          {enviando ? 'Enviando…' : 'Enviar pedido a cocina'}
        </button>
        <button type="button" className="btn btn-link" onClick={onVolver}>
          Seguir viendo la carta
        </button>
      </div>
    </>
  )
}
