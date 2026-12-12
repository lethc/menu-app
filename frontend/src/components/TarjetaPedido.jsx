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

// Cuánto lleva esperando: hasta 10 min va bien, hasta 20 pide atención, más es urgente.
function esperaDe(minutos) {
  if (minutos < 10) return 'bien'
  if (minutos < 20) return 'atencion'
  return 'urgente'
}

export default function TarjetaPedido({ pedido, yoId, children }) {
  const minutos = minutosDesde(pedido.createdAt)
  const { Mesa } = pedido.Cuenta // el backend envía el pedido con su cuenta, mesa y piso
  const estado = ESTADOS_PEDIDO[pedido.estado]

  return (
    <article className={`ticket espera-${esperaDe(minutos)}`}>
      <header className="ticket-cabecera">
        <div>
          <div className="ticket-mesa">Mesa {Mesa.numero}</div>
          <div className="ticket-piso">{Mesa.Piso.nombre}</div>
        </div>
        <span className="ticket-tiempo" title="Tiempo desde que se hizo el pedido">
          {minutos} min
        </span>
      </header>
      <ul className="ticket-platos">
        {pedido.detalles.map((d) => (
          <li key={d.id}>
            <span className="ticket-cantidad">{d.cantidad}</span>
            {d.Plato.nombre}
          </li>
        ))}
      </ul>
      {pedido.nota && <div className="ticket-nota">✎ {pedido.nota}</div>}
      <div className="ticket-pie">
        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className={`badge text-bg-${estado.color}`}>{estado.texto}</span>
          {pedido.cocinero && (pedido.estado === 'en_preparacion' || pedido.estado === 'listo') && (
            <span className="small text-muted">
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
            </span>
          )}
        </div>
        {children}
      </div>
    </article>
  )
}
