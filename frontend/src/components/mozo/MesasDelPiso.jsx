/**
 * COMPONENTE: MesasDelPiso (panel del mozo)
 * Cuadrícula con las mesas del piso:
 *   - Libre (gris): sin cuenta abierta. Al sentar clientes, el mozo toca "Abrir" y la mesa
 *     queda verificada: sus pedidos irán directo a la cocina, sin confirmación.
 *   - Ocupada (verde): tiene cuenta abierta y verificada.
 *   - Sin verificar (amarillo): alguien pidió desde el QR pero ningún mozo confirmó la mesa.
 */
export default function MesasDelPiso({ mesas, onAbrir }) {
  return (
    <div className="d-flex flex-wrap gap-2">
      {mesas.map((mesa) => {
        const cuenta = mesa.Cuentas[0] // como máximo hay una cuenta abierta por mesa
        let color = 'secondary'
        let texto = 'Libre'
        if (cuenta) {
          color = cuenta.verificada ? 'success' : 'warning'
          texto = cuenta.verificada ? 'Ocupada' : 'Sin verificar'
        }

        return (
          <div key={mesa.id} className={`card border-${color} text-center`} style={{ width: 104 }}>
            <div className="card-body p-2">
              <div className="fw-bold">Mesa {mesa.numero}</div>
              <span className={`badge text-bg-${color}`}>{texto}</span>
              {/* "Abrir" aparece en mesas libres y en las que nadie verificó todavía */}
              {(!cuenta || !cuenta.verificada) && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-success w-100 mt-2"
                  onClick={() => onAbrir(mesa)}
                >
                  Abrir
                </button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
