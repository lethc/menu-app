/**
 * PÁGINA: Panel del mozo (/mozo)
 * Pantalla del mozo en su celular. Solo muestra lo de SU piso (el administrador
 * ve los 3 pisos). Se actualiza sola cada 3 segundos. Las secciones van en orden
 * de urgencia:
 *   1. Por confirmar: primer pedido de una mesa que nadie verificó. El mozo mira si
 *      la mesa está ocupada: "Aceptar" lo manda a cocina; "Rechazar" si es una broma.
 *   2. Llamadas: clientes que llaman al mozo o piden la cuenta.
 *   3. Para llevar: platos listos en cocina. Al dejarlos en la mesa toca "Entregado".
 *   4. Cuentas: pagos por confirmar, cobros y cierre de mesas de su piso.
 *   5. En cocina: pedidos que aún se preparan (se pueden cancelar si no se empezaron).
 *   6. Mesas del piso: libres u ocupadas; "Abrir" al sentar clientes.
 * Suena un bip cuando aparece algo nuevo en las secciones 1, 2, 3 o un pago por confirmar.
 */
import { useRef, useState } from 'react'
import api, { mensajeDeError } from '../../api'
import ListaCuentas from '../../components/cuentas/ListaCuentas'
import Llamadas from '../../components/mozo/Llamadas'
import MesasDelPiso from '../../components/mozo/MesasDelPiso'
import TarjetaPedido from '../../components/TarjetaPedido'
import { useAuth } from '../../context/AuthContext'
import useAccionesCuenta from '../../hooks/useAccionesCuenta'
import useIntervalo from '../../hooks/useIntervalo'
import { sonarAviso } from '../../sonido'

// Título de sección con un contador.
function Titulo({ texto, cantidad, color }) {
  return (
    <h2 className="h5 mt-4">
      {texto} <span className={`badge text-bg-${color}`}>{cantidad}</span>
    </h2>
  )
}

export default function PanelMozo() {
  const { empleado } = useAuth()
  const [pedidos, setPedidos] = useState([])
  const [llamadas, setLlamadas] = useState([])
  const [mesas, setMesas] = useState([])
  const [cuentas, setCuentas] = useState([])
  const [error, setError] = useState('')
  // Mensaje de la última acción (por ejemplo "ya no alcanza el lomo"). La recarga automática no lo borra.
  const [aviso, setAviso] = useState('')
  // Claves de lo urgente que ya vimos (por ejemplo "p5" = pedido 5, "l2" = llamada 2).
  const urgentesVistos = useRef(null)

  async function cargar() {
    try {
      // Promise.all hace las 4 consultas al mismo tiempo y espera a que terminen todas.
      const [resPedidos, resLlamadas, resMesas, resCuentas] = await Promise.all([
        api.get('/pedidos/mozo'),
        api.get('/llamadas'),
        api.get('/mesas/mi-piso'),
        api.get('/cuentas'),
      ])

      // Si aparece un pedido por confirmar, un pedido listo o una llamada que no habíamos visto, suena el aviso.
      const urgentes = [
        ...resPedidos.data.filter((p) => p.estado === 'por_confirmar' || p.estado === 'listo').map((p) => `p${p.id}${p.estado}`),
        ...resLlamadas.data.filter((l) => l.estado === 'pendiente').map((l) => `l${l.id}`),
        ...resCuentas.data.flatMap((c) => c.pagosPorConfirmar.map((p) => `$${p.id}`)),
      ]
      if (urgentesVistos.current && urgentes.some((u) => !urgentesVistos.current.has(u))) sonarAviso()
      // Se incluye el estado en la clave del pedido ("p5por_confirmar" y luego "p5listo") para que
      // el mismo pedido vuelva a sonar cuando pasa de "por confirmar" a "listo".
      urgentesVistos.current = new Set(urgentes)

      setPedidos(resPedidos.data)
      setLlamadas(resLlamadas.data)
      setMesas(resMesas.data)
      setCuentas(resCuentas.data)
      setError('')
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  useIntervalo(cargar, 3000) // consulta cada 3 segundos

  // Ejecuta una acción en el backend, muestra el error si lo hay y recarga el panel.
  async function ejecutar(peticion) {
    setAviso('')
    try {
      await peticion()
    } catch (e) {
      setAviso(mensajeDeError(e))
    }
    cargar()
  }

  function cambiarPedido(pedido, estado) {
    const mesa = pedido.Cuenta.Mesa.numero
    if (estado === 'cancelado' && !confirm(`¿Rechazar o cancelar el pedido de la mesa ${mesa}?`)) return
    ejecutar(() => api.patch(`/pedidos/${pedido.id}/estado`, { estado }))
  }

  // Acciones de cobro compartidas con la caja (el mozo no puede registrar fugas).
  const accionesCuenta = useAccionesCuenta(cargar, setError)
  const cambiarLlamada = (llamada, estado) => ejecutar(() => api.patch(`/llamadas/${llamada.id}`, { estado }))
  const abrirMesa = (mesa) => ejecutar(() => api.post(`/mesas/${mesa.id}/abrir`))
  // Las tres funciones reciben la petición como función flecha: ejecutar() decide cuándo llamarla
  // y así el manejo de errores y la recarga se escriben una sola vez.

  // Se separan los pedidos por estado para mostrar primero lo urgente.
  const porConfirmar = pedidos.filter((p) => p.estado === 'por_confirmar')
  const paraLlevar = pedidos.filter((p) => p.estado === 'listo')
  const enCocina = pedidos.filter((p) => p.estado === 'pendiente' || p.estado === 'en_preparacion')

  return (
    <>
      <h1 className="h3 mb-3">{empleado.Piso ? `Mis mesas · ${empleado.Piso.nombre}` : 'Los 3 pisos'}</h1>
      {error && <div className="alert alert-warning py-2">{error}</div>}
      {aviso && (
        <div className="alert alert-warning alert-dismissible py-2">
          {aviso}
          <button type="button" className="btn-close py-2" aria-label="Cerrar" onClick={() => setAviso('')} />
        </div>
      )}

      {/* 1. Por confirmar: solo se muestra si hay alguno */}
      {porConfirmar.length > 0 && (
        <>
          <Titulo texto="Pedidos por confirmar" cantidad={porConfirmar.length} color="dark" />
          <p className="small text-muted mb-2">
            Primer pedido de una mesa. Verifica que la mesa esté ocupada antes de aceptarlo.
          </p>
          <div className="row row-cols-1 row-cols-md-2 g-3">
            {porConfirmar.map((pedido) => (
              <div key={pedido.id} className="col">
                <TarjetaPedido pedido={pedido}>
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-success flex-fill"
                      onClick={() => cambiarPedido(pedido, 'pendiente')}
                    >
                      Aceptar
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-danger"
                      onClick={() => cambiarPedido(pedido, 'cancelado')}
                    >
                      Rechazar
                    </button>
                  </div>
                </TarjetaPedido>
              </div>
            ))}
          </div>
        </>
      )}

      {/* 2. Llamadas */}
      <Titulo texto="Llamadas" cantidad={llamadas.length} color="primary" />
      <Llamadas llamadas={llamadas} empleadoId={empleado.id} onCambiar={cambiarLlamada} />

      {/* 3. Para llevar */}
      <Titulo texto="Para llevar a la mesa" cantidad={paraLlevar.length} color="info" />
      {paraLlevar.length === 0 ? (
        <p className="text-muted">No hay platos listos por ahora.</p>
      ) : (
        <div className="row row-cols-1 row-cols-md-2 g-3">
          {paraLlevar.map((pedido) => (
            <div key={pedido.id} className="col">
              <TarjetaPedido pedido={pedido}>
                <button
                  type="button"
                  className="btn btn-success btn-lg"
                  onClick={() => cambiarPedido(pedido, 'entregado')}
                >
                  Entregado
                </button>
              </TarjetaPedido>
            </div>
          ))}
        </div>
      )}

      {/* 4. Cuentas abiertas de su piso (también las vacías, para poder liberar la mesa) */}
      <Titulo
        texto="Cuentas"
        cantidad={cuentas.filter((c) => c.pagosPorConfirmar.length > 0).length}
        color="warning"
      />
      <ListaCuentas
        cuentas={cuentas}
        puedeRegistrarFuga={false}
        acciones={accionesCuenta}
      />

      {/* 5. En cocina */}
      <Titulo texto="En cocina" cantidad={enCocina.length} color="secondary" />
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
                    onClick={() => cambiarPedido(pedido, 'cancelado')}
                  >
                    Cancelar pedido
                  </button>
                )}
              </TarjetaPedido>
            </div>
          ))}
        </div>
      )}

      {/* 6. Mesas del piso */}
      <h2 className="h5 mt-4">Mesas</h2>
      <MesasDelPiso mesas={mesas} onAbrir={abrirMesa} />
    </>
  )
}
