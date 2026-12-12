/**
 * COMPONENTE: lo que los clientes piden y no está en la carta (se muestra en Carta, solo administración)
 * El asistente anota cuando un cliente le pide un plato que no existe ("arroz con pollo"). Aquí se
 * ve agrupado y ordenado: lo que más mesas distintas pidieron va primero.
 * Props:
 *   - onAgregar: (nombre) pasa el nombre al formulario "Agregar plato" para crearlo
 *   - version:   cambia cuando se agrega un plato, para volver a pedir la lista (el plato ya no aparece)
 */
import { useCallback, useEffect, useState } from 'react'
import api, { mensajeDeError } from '../api'

const fecha = (valor) =>
  new Date(valor).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

// El texto se guarda como lo escribió el cliente: aquí solo se pone la primera letra en mayúscula.
const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

export default function FaltantesAdmin({ onAgregar, version }) {
  const [lista, setLista] = useState(null)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    try {
      const { data } = await api.get('/faltantes')
      setLista(data)
      setError('')
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar, version])

  async function descartar(item) {
    try {
      await api.delete(`/faltantes/${encodeURIComponent(item.termino)}`)
      setLista((antes) => antes.filter((f) => f.termino !== item.termino))
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  if (error) return <div className="alert alert-warning">{error}</div>
  if (!lista) return null

  return (
    <div className="card mb-4">
      <div className="card-body">
        <h2 className="h6 mb-1">Lo que piden y no está en la carta</h2>
        <p className="small text-muted mb-3">
          Platos que los clientes le pidieron al asistente y no existen. Los más pedidos son buenos candidatos para agregar.
        </p>
        {lista.length === 0 ? (
          <p className="text-muted small mb-0">Todavía no hay pedidos fuera de la carta.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th>Plato pedido</th>
                  <th className="text-end">Mesas</th>
                  <th className="text-end">Veces</th>
                  <th>Última vez</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {lista.map((item) => (
                  <tr key={item.termino}>
                    <td>{mayuscula(item.texto)}</td>
                    <td className="text-end">{item.mesas}</td>
                    <td className="text-end">{item.veces}</td>
                    <td className="small text-muted">{fecha(item.ultimaVez)}</td>
                    <td className="text-end text-nowrap">
                      <button type="button" className="btn btn-sm btn-outline-primary me-1" onClick={() => onAgregar(mayuscula(item.texto))}>
                        Agregar a la carta
                      </button>
                      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => descartar(item)}>
                        Descartar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
