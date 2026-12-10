/**
 * COMPONENTE: FilaInsumo
 * Una fila de la tabla de inventario. Permite:
 *   - "Ingreso": llegó mercadería, la cantidad escrita se SUMA al stock.
 *   - "Conteo":  se contó el almacén, el stock pasa a ser la cantidad escrita.
 *   - cambiar el mínimo (se guarda al salir de la casilla) y eliminar el insumo.
 *
 * Props: insumo, onMover(insumo, accion, cantidad), onMinimo(insumo, valor), onEliminar(insumo)
 */
import { useState } from 'react'

export default function FilaInsumo({ insumo, onMover, onMinimo, onEliminar }) {
  const [cantidad, setCantidad] = useState('')

  async function mover(accion) {
    // La casilla solo se vacía si el backend aceptó el cambio.
    if (await onMover(insumo, accion, cantidad)) setCantidad('')
  }

  return (
    <tr className={insumo.bajo ? 'table-warning' : ''}>
      <td>
        <span className="fw-semibold">{insumo.nombre}</span>
        <div className="small text-muted">{insumo.platos ? `en ${insumo.platos} plato(s)` : 'sin usar en recetas'}</div>
      </td>
      <td className="text-end text-nowrap">
        {insumo.stock} {insumo.unidad}
      </td>
      <td className="text-end text-nowrap">{insumo.reservado ? `${insumo.reservado} ${insumo.unidad}` : '—'}</td>
      <td className="text-end text-nowrap">
        <span className="fw-bold">
          {insumo.libre} {insumo.unidad}
        </span>
        {insumo.bajo && <div className="badge text-bg-danger">Comprar</div>}
      </td>
      <td>
        {/* key: si el mínimo cambia en el servidor, la casilla se vuelve a crear con el valor nuevo */}
        <input
          key={insumo.stockMinimo}
          type="number"
          min="0"
          step="any"
          className="form-control form-control-sm"
          style={{ width: 68 }}
          aria-label={`Mínimo de ${insumo.nombre}`}
          defaultValue={insumo.stockMinimo}
          onBlur={(e) => Number(e.target.value) !== insumo.stockMinimo && onMinimo(insumo, e.target.value)}
        />
      </td>
      <td>
        <div className="input-group input-group-sm flex-nowrap">
          <input
            type="number"
            min="0"
            step="any"
            className="form-control"
            style={{ width: 68, flex: 'none' }}
            aria-label={`Cantidad de ${insumo.nombre}`}
            placeholder={insumo.unidad}
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
          />
          <button type="button" className="btn btn-outline-success" disabled={cantidad === ''} onClick={() => mover('ingreso')}>
            Ingreso
          </button>
          <button type="button" className="btn btn-outline-secondary" disabled={cantidad === ''} onClick={() => mover('conteo')}>
            Conteo
          </button>
        </div>
      </td>
      <td className="text-end">
        <button
          type="button"
          className="btn btn-sm btn-outline-danger"
          disabled={insumo.platos > 0}
          title={insumo.platos > 0 ? 'Para eliminarlo, primero quítalo de las recetas' : 'Eliminar'}
          aria-label={`Eliminar ${insumo.nombre}`}
          onClick={() => onEliminar(insumo)}
        >
          ✕
        </button>
      </td>
    </tr>
  )
}
