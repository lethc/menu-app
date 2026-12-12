/**
 * COMPONENTE: TarjetaPedido
 * Tarjeta con un pedido: mesa, piso, platos, nota y minutos de espera.
 * La usan la cocina y el mozo. El color del borde indica cuánto lleva esperando:
 *   verde < 10 min · amarillo < 20 min · rojo ≥ 20 min
 * Los botones de acción se pasan como "children" porque cada pantalla tiene los suyos.
 * Si un cocinero ya lo empezó, dice qué cocina lo prepara (así el mozo sabe a quién retirárselo).
 * "yoId" (opcional) es el empleado que mira la pantalla: si el pedido es suyo, dice "tú".
 */
import { ESTADOS_PEDIDO, minutosDesde } from '../estados'

function colorPorEspera(minutos) {
  if (minutos < 10) return 'success'
  if (minutos < 20) return 'warning'
  return 'danger'
}

export default function TarjetaPedido({ pedido, yoId, children }) {
  const minutos = minutosDesde(pedido.createdAt)
  const { Mesa } = pedido.Cuenta // el backend envía el pedido con su cuenta, mesa y piso
  const estado = ESTADOS_PEDIDO[pedido.estado]

  return (
    <div className={`card h-100 border-${colorPorEspera(minutos)} border-3`}>
      <div className="card-header d-flex justify-content-between align-items-center">
        <div>
          <span className="fs-5 fw-bold">Mesa {Mesa.numero}</span>
          <small className="text-muted ms-2">{Mesa.Piso.nombre}</small>
        </div>
        <span className={`badge text-bg-${colorPorEspera(minutos)}`}>{minutos} min</span>
      </div>
      <ul className="list-group list-group-flush">
        {pedido.detalles.map((d) => (
          <li key={d.id} className="list-group-item fs-5">
            <strong>{d.cantidad} ×</strong> {d.Plato.nombre}
          </li>
        ))}
      </ul>
      {pedido.nota && <div className="alert alert-warning m-2 py-1 mb-0">✎ {pedido.nota}</div>}
      <div className="card-body d-flex flex-column gap-2 justify-content-end">
        <span className={`badge text-bg-${estado.color} align-self-start`}>{estado.texto}</span>
        {pedido.cocinero && (pedido.estado === 'en_preparacion' || pedido.estado === 'listo') && (
          <div className="small">
            {pedido.cocinero.id === yoId ? (
              <>
                {pedido.estado === 'listo' ? 'Lo preparaste' : 'Lo preparas'} <strong>tú</strong>
              </>
            ) : (
              <>
                {pedido.estado === 'listo' ? 'Lo preparó' : 'Lo prepara'} <strong>{pedido.cocinero.etiqueta}</strong> ·{' '}
                {pedido.cocinero.nombre.split(' ')[0]}
              </>
            )}
          </div>
        )}
        {/* Aquí se dibujan los botones que manda cada pantalla (Empezar, Listo, Entregado…) */}
        {children}
      </div>
    </div>
  )
}
