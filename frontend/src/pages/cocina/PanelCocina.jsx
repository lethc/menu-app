/**
 * PÁGINA: Panel de cocina (/cocina)
 * Pantalla de la tablet de cocina. Muestra los pedidos por preparar, del más
 * antiguo al más nuevo, y se actualiza sola cada 3 segundos.
 *   - "Empezar": el cliente ve su pedido "En preparación" y el pedido queda a nombre de este cocinero.
 *   - "Listo":   el mozo del piso recibe el aviso para llevarlo a la mesa (y ve qué cocina lo preparó).
 *                Solo lo marca quien lo empezó; si otro cocinero ayuda, toca "Tomar yo este pedido".
 * Cada cocina ve los pedidos que le tocan: los de su piso si es "por piso", o todos si es "por número".
 * Suena un bip cada vez que llega un pedido nuevo.
 * Arriba avisa qué insumos se están acabando (al tocar "Empezar" se descuentan del stock).
 */
import { useRef, useState } from 'react'
import api, { mensajeDeError } from '../../api'
import Indicadores from '../../components/Indicadores'
import TarjetaPedido from '../../components/TarjetaPedido'
import useIntervalo from '../../hooks/useIntervalo'
import { minutosDesde } from '../../estados'
import { useAuth } from '../../context/AuthContext'
import { sonarAviso } from '../../sonido'

export default function PanelCocina() {
  const { empleado, refrescarEmpleado } = useAuth()
  const [pedidos, setPedidos] = useState([])
  const [error, setError] = useState('')
  // Mensaje de la última acción. Va aparte de "error" para que la recarga automática no lo borre.
  const [aviso, setAviso] = useState('')
  const [porComprar, setPorComprar] = useState([])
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

  // El stock cambia poco: basta revisarlo cada 15 segundos. Si falla, los pedidos siguen funcionando.
  useIntervalo(async () => {
    try {
      const { data } = await api.get('/inventario')
      setPorComprar(data.filter((i) => i.bajo))
    } catch {
      setPorComprar([])
    }
  }, 15000)

  // Si el administrador cambia el nombre de esta cocina, se actualiza sola en pantalla.
  useIntervalo(refrescarEmpleado, 15000)

  // Otro cocinero se hace cargo de un pedido que ya estaba en preparación.
  async function tomar(pedido) {
    if (!confirm(`¿Tomar este pedido? Lo está preparando ${pedido.cocinero.etiqueta} (${pedido.cocinero.nombre.split(' ')[0]}).`)) return
    setAviso('')
    try {
      await api.patch(`/pedidos/${pedido.id}/tomar`)
    } catch (e) {
      setAviso(mensajeDeError(e))
    }
    cargar()
  }

  async function cambiarEstado(pedido, estado) {
    setAviso('')
    try {
      const { data } = await api.patch(`/pedidos/${pedido.id}/estado`, { estado })
      if (data.aviso) setAviso(data.aviso)
    } catch (e) {
      setAviso(mensajeDeError(e))
    }
    cargar() // actualiza la lista sin esperar al siguiente intervalo
  }

  return (
    <>
      <div className="titulo-pagina">
        <div>
          <h1>Pedidos en cocina</h1>
          <p>Los más antiguos primero · se actualiza solo</p>
        </div>
      </div>
      <Indicadores
        items={[
          { etiqueta: 'Por empezar', valor: pedidos.filter((p) => p.estado === 'pendiente').length, icono: '🧾', tono: 'aji' },
          { etiqueta: 'En preparación', valor: pedidos.filter((p) => p.estado === 'en_preparacion').length, icono: '🔥' },
          { etiqueta: 'Esperan más de 20 min', valor: pedidos.filter((p) => minutosDesde(p.createdAt) >= 20).length, icono: '⏱️', tono: 'rocoto' },
        ]}
      />
      {error && <div className="alert alert-warning py-2">{error}</div>}
      {aviso && (
        <div className="alert alert-warning alert-dismissible py-2">
          {aviso}
          <button type="button" className="btn-close py-2" aria-label="Cerrar" onClick={() => setAviso('')} />
        </div>
      )}
      {porComprar.length > 0 && (
        <div className="alert alert-danger py-2">
          <strong>Queda poco:</strong> {porComprar.map((i) => `${i.nombre} (${i.libre} ${i.unidad})`).join(' · ')}
        </div>
      )}

      {pedidos.length === 0 ? (
        <div className="vacio">
          <span className="vacio-icono" aria-hidden="true">👌</span>
          <p>No hay pedidos por preparar. Los nuevos aparecen aquí solos.</p>
        </div>
      ) : (
        <div className="row row-cols-1 row-cols-md-2 row-cols-xl-3 g-3">
          {pedidos.map((pedido) => (
            <div key={pedido.id} className="col">
              {/* El botón cambia según el estado: pendiente → Empezar, en preparación → Listo.
                  Si lo prepara otra cocina, no hay "Listo": solo se puede tomar (el admin puede terminarlo). */}
              <TarjetaPedido pedido={pedido} yoId={empleado.id}>
                {pedido.estado === 'pendiente' ? (
                  <button
                    type="button"
                    className="btn btn-warning btn-lg"
                    onClick={() => cambiarEstado(pedido, 'en_preparacion')}
                  >
                    Empezar
                  </button>
                ) : (
                  <>
                    {(!pedido.cocinero || pedido.cocinero.id === empleado.id || empleado.rol === 'admin') && (
                      <button type="button" className="btn btn-success btn-lg" onClick={() => cambiarEstado(pedido, 'listo')}>
                        Listo
                      </button>
                    )}
                    {pedido.cocinero && pedido.cocinero.id !== empleado.id && (
                      <button type="button" className="btn btn-outline-secondary" onClick={() => tomar(pedido)}>
                        Tomar yo este pedido
                      </button>
                    )}
                  </>
                )}
              </TarjetaPedido>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
