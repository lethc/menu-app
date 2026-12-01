/**
 * PÁGINA: Panel de cocina (/cocina)
 * Pantalla de la tablet de cocina. Muestra los pedidos por preparar, del más
 * antiguo al más nuevo, y se actualiza sola cada 3 segundos.
 *   - "Empezar": el cliente ve su pedido "En preparación".
 *   - "Listo":   el mozo del piso recibe el aviso para llevarlo a la mesa.
 * Suena un bip cada vez que llega un pedido nuevo.
 */
import { useRef, useState } from 'react'
import api, { mensajeDeError } from '../../api'
import TarjetaPedido from '../../components/TarjetaPedido'
import useIntervalo from '../../hooks/useIntervalo'
import { sonarAviso } from '../../sonido'

export default function PanelCocina() {
  const [pedidos, setPedidos] = useState([])
  const [error, setError] = useState('')
  // Ids de pedidos que ya vimos. Una "ref" guarda un valor entre renders sin redibujar la pantalla.
  const vistos = useRef(null)

  async function cargar() {
    try {
      const { data } = await api.get('/pedidos/cocina')
      // Si hay algún id que no habíamos visto, es un pedido nuevo → suena el aviso.
      // (La primera carga no suena: vistos.current todavía es null.)
      if (vistos.current && data.some((p) => !vistos.current.has(p.id))) sonarAviso()
      vistos.current = new Set(data.map((p) => p.id))
      setPedidos(data)
      setError('')
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  useIntervalo(cargar, 3000) // consulta pedidos nuevos cada 3 segundos

  async function cambiarEstado(pedido, estado) {
    try {
      await api.patch(`/pedidos/${pedido.id}/estado`, { estado })
    } catch (e) {
      setError(mensajeDeError(e))
    }
    cargar() // actualiza la lista sin esperar al siguiente intervalo
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">Pedidos en cocina</h1>
        <span className="text-muted">{pedidos.length} por preparar</span>
      </div>
      {error && <div className="alert alert-warning py-2">{error}</div>}

      {pedidos.length === 0 ? (
        <p className="text-muted text-center py-5 fs-5">No hay pedidos pendientes. 👌</p>
      ) : (
        <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3">
          {pedidos.map((pedido) => (
            <div key={pedido.id} className="col">
              {/* El botón cambia según el estado: pendiente → Empezar, en preparación → Listo */}
              <TarjetaPedido pedido={pedido}>
                {pedido.estado === 'pendiente' ? (
                  <button
                    type="button"
                    className="btn btn-warning btn-lg"
                    onClick={() => cambiarEstado(pedido, 'en_preparacion')}
                  >
                    Empezar
                  </button>
                ) : (
                  <button type="button" className="btn btn-success btn-lg" onClick={() => cambiarEstado(pedido, 'listo')}>
                    Listo
                  </button>
                )}
              </TarjetaPedido>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
