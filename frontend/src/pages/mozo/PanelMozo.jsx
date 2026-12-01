/**
 * PÁGINA: Panel del mozo (/mozo)
 * Pantalla del mozo en su celular. Solo muestra los pedidos de las mesas de SU piso
 * (el administrador ve los 3 pisos). Se actualiza sola cada 3 segundos.
 *   - "Para llevar": platos listos en cocina. Al dejarlos en la mesa toca "Entregado".
 *   - "En cocina":   pedidos que aún se preparan. Si el cliente se equivocó y la cocina
 *                    todavía no lo empezó, el mozo puede cancelarlo.
 * Suena un bip cada vez que un pedido de su piso queda listo.
 */
import { useRef, useState } from 'react'
import api, { mensajeDeError } from '../../api'
import TarjetaPedido from '../../components/TarjetaPedido'
import { useAuth } from '../../context/AuthContext'
import useIntervalo from '../../hooks/useIntervalo'
import { sonarAviso } from '../../sonido'

export default function PanelMozo() {
  const { empleado } = useAuth()
  const [pedidos, setPedidos] = useState([])
  const [error, setError] = useState('')
  const listosVistos = useRef(null) // ids de pedidos listos ya avisados

  async function cargar() {
    try {
      const { data } = await api.get('/pedidos/mozo')
      // Igual que en cocina: si aparece un pedido listo que no habíamos visto, suena el aviso.
      const listos = data.filter((p) => p.estado === 'listo').map((p) => p.id)
      if (listosVistos.current && listos.some((id) => !listosVistos.current.has(id))) sonarAviso()
      listosVistos.current = new Set(listos)
      setPedidos(data)
      setError('')
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  useIntervalo(cargar, 3000) // consulta cada 3 segundos

  async function cambiarEstado(pedido, estado) {
    if (estado === 'cancelado' && !confirm(`¿Cancelar el pedido de la mesa ${pedido.Cuenta.Mesa.numero}?`)) return
    try {
      await api.patch(`/pedidos/${pedido.id}/estado`, { estado })
    } catch (e) {
      setError(mensajeDeError(e))
    }
    cargar()
  }

  // Se separa la lista en dos grupos para mostrar primero lo urgente (platos que se enfrían).
  const paraLlevar = pedidos.filter((p) => p.estado === 'listo')
  const enCocina = pedidos.filter((p) => p.estado !== 'listo')

  return (
    <>
      <h1 className="h3 mb-3">{empleado.Piso ? `Mis mesas · ${empleado.Piso.nombre}` : 'Pedidos de los 3 pisos'}</h1>
      {error && <div className="alert alert-warning py-2">{error}</div>}

      <h2 className="h5">
        Para llevar a la mesa <span className="badge text-bg-info">{paraLlevar.length}</span>
      </h2>
      {paraLlevar.length === 0 ? (
        <p className="text-muted">No hay platos listos por ahora.</p>
      ) : (
        <div className="row row-cols-1 row-cols-md-2 g-3 mb-4">
          {paraLlevar.map((pedido) => (
            <div key={pedido.id} className="col">
              <TarjetaPedido pedido={pedido}>
                <button
                  type="button"
                  className="btn btn-success btn-lg"
                  onClick={() => cambiarEstado(pedido, 'entregado')}
                >
                  Entregado
                </button>
              </TarjetaPedido>
            </div>
          ))}
        </div>
      )}

      <h2 className="h5 mt-4">
        En cocina <span className="badge text-bg-secondary">{enCocina.length}</span>
      </h2>
      {enCocina.length === 0 ? (
        <p className="text-muted">No hay pedidos en preparación.</p>
      ) : (
        <div className="row row-cols-1 row-cols-md-2 g-3">
          {enCocina.map((pedido) => (
            <div key={pedido.id} className="col">
              <TarjetaPedido pedido={pedido}>
                {pedido.estado === 'pendiente' && (
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    onClick={() => cambiarEstado(pedido, 'cancelado')}
                  >
                    Cancelar pedido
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
