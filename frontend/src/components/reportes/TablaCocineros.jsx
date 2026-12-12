/**
 * COMPONENTE: TablaCocineros
 * Cuánto tarda cada cocinero en preparar sus pedidos. El tiempo va desde que toca "Empezar"
 * (o toma el pedido de otro) hasta "Listo": no incluye la espera antes de empezar ni lo que
 * tarda el mozo en llevarlo, que se ven en "Atención por piso".
 *
 * Un cocinero se pinta de rojo si prepara más de 30 % por encima del promedio de la cocina
 * (con 5 pedidos o más, para que un par de pedidos no den una conclusión injusta).
 * Los límites los envía el backend.
 */
const minutos = (valor) => (valor === null ? '—' : `${valor} min`)

export default function TablaCocineros({ porCocinero, promedio, sinCocinero, limites }) {
  const hayDatos = porCocinero.length > 0
  const porcentajeExtra = Math.round((limites.cocineroFactor - 1) * 100)

  return (
    <>
      {!hayDatos ? (
        <p className="text-muted mb-0">Todavía no hay pedidos preparados por un cocinero en este período.</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-sm align-middle mb-0 text-nowrap">
            <thead className="table-light">
              <tr>
                <th>Cocinero</th>
                <th className="text-end">Pedidos</th>
                <th className="text-end">Platos</th>
                <th className="text-end">Preparación (promedio)</th>
                <th className="text-end">El más lento</th>
              </tr>
            </thead>
            <tbody>
              {porCocinero.map((c) => (
                <tr key={c.id}>
                  <td>
                    {c.nombre} <small className="text-muted">· {c.cocina}</small>
                  </td>
                  <td className="text-end">{c.pedidos}</td>
                  <td className="text-end">{c.platos}</td>
                  <td className={`text-end ${c.lento ? 'text-danger fw-semibold' : ''}`}>{minutos(c.minPreparacion)}</td>
                  <td className="text-end">{minutos(c.minMasLento)}</td>
                </tr>
              ))}
              <tr className="fw-bold table-light">
                <td>Promedio de la cocina</td>
                <td className="text-end">{promedio.pedidos}</td>
                <td className="text-end">{promedio.platos}</td>
                <td className="text-end">{minutos(promedio.minPreparacion)}</td>
                <td className="text-end">{minutos(promedio.minMasLento)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <small className="text-muted d-block mt-2">
        Preparación: desde que el cocinero toca «Empezar» (o toma el pedido de otro) hasta «Listo». Solo cuentan los
        pedidos ya terminados. En rojo: más de {porcentajeExtra} % sobre el promedio de la cocina, con{' '}
        {limites.cocineroMinPedidos} pedidos o más.
        {sinCocinero > 0 &&
          ` ${sinCocinero} ${sinCocinero === 1 ? 'pedido' : 'pedidos'} del período no ${sinCocinero === 1 ? 'tiene' : 'tienen'} cocinero registrado (son anteriores a este reporte) y no se incluyen.`}
      </small>
    </>
  )
}
