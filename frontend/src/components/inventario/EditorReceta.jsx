/**
 * COMPONENTE: EditorReceta
 * Elige un plato y define qué insumos usa UNA porción. Al guardar se reemplaza
 * la receta completa. Un plato sin ingredientes no se controla por stock.
 *
 * Props: platos (con "porciones"), insumos, onGuardado() para recargar la página
 */
import { useEffect, useState } from 'react'
import api, { mensajeDeError } from '../../api'

export default function EditorReceta({ platos, insumos, onGuardado }) {
  const [platoId, setPlatoId] = useState('')
  const [lineas, setLineas] = useState([]) // [{ insumoId, cantidad }]
  const [aviso, setAviso] = useState(null) // { texto, color }

  // Al elegir otro plato se pide su receta.
  useEffect(() => {
    setLineas([])
    setAviso(null)
    if (!platoId) return
    let cancelado = false // si se cambia de plato antes de que responda, se ignora
    api
      .get(`/inventario/recetas/${platoId}`)
      .then((res) => !cancelado && setLineas(res.data))
      .catch((e) => !cancelado && setAviso({ texto: mensajeDeError(e), color: 'warning' }))
    return () => {
      cancelado = true
    }
  }, [platoId])

  const plato = platos.find((p) => p.id === Number(platoId))
  // Cambia un campo de la línea "n" creando una lista nueva (así React redibuja).
  const cambiar = (n, cambios) => setLineas(lineas.map((l, i) => (i === n ? { ...l, ...cambios } : l)))

  async function guardar() {
    if (lineas.some((l) => !l.insumoId || !(Number(l.cantidad) > 0))) {
      return setAviso({ texto: 'Completa el insumo y la cantidad de cada línea.', color: 'warning' })
    }
    try {
      await api.put(`/inventario/recetas/${platoId}`, { ingredientes: lineas })
      setAviso({ texto: 'Receta guardada.', color: 'success' })
      onGuardado()
    } catch (e) {
      setAviso({ texto: mensajeDeError(e), color: 'warning' })
    }
  }

  return (
    <div className="card">
      <div className="card-body">
        <h2 className="h5">Recetas</h2>
        <select className="form-select mb-3" aria-label="Plato" value={platoId} onChange={(e) => setPlatoId(e.target.value)}>
          <option value="">Elige un plato…</option>
          {platos.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
              {p.porciones === 0 ? ' — sin insumos' : ''}
            </option>
          ))}
        </select>

        {plato && (
          <>
            <p className="small text-muted">
              {plato.porciones === null
                ? 'Este plato no tiene receta: su stock no se controla.'
                : `Con el stock libre alcanza para ${plato.porciones} porción(es).`}{' '}
              Las cantidades son para una porción.
            </p>

            {lineas.map((linea, n) => {
              const unidad = insumos.find((i) => i.id === linea.insumoId)?.unidad
              return (
                <div key={n} className="d-flex gap-2 mb-2 align-items-center">
                  <select
                    className="form-select form-select-sm"
                    aria-label="Insumo"
                    value={linea.insumoId}
                    onChange={(e) => cambiar(n, { insumoId: Number(e.target.value) })}
                  >
                    <option value="">Insumo…</option>
                    {/* No se ofrecen los insumos que ya están en otra línea */}
                    {insumos
                      .filter((i) => i.id === linea.insumoId || !lineas.some((l) => l.insumoId === i.id))
                      .map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.nombre}
                        </option>
                      ))}
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="form-control form-control-sm"
                    style={{ width: 90 }}
                    aria-label="Cantidad"
                    value={linea.cantidad}
                    onChange={(e) => cambiar(n, { cantidad: e.target.value })}
                  />
                  <span className="small text-muted" style={{ width: 28 }}>
                    {unidad}
                  </span>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Quitar ingrediente"
                    onClick={() => setLineas(lineas.filter((_, i) => i !== n))}
                  />
                </div>
              )
            })}

            <div className="d-flex gap-2 mt-3">
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={() => setLineas([...lineas, { insumoId: '', cantidad: '' }])}
              >
                + Ingrediente
              </button>
              <button type="button" className="btn btn-sm btn-primary" onClick={guardar}>
                Guardar receta
              </button>
            </div>
          </>
        )}
        {aviso && <div className={`alert alert-${aviso.color} py-2 mt-3 mb-0`}>{aviso.texto}</div>}
      </div>
    </div>
  )
}
