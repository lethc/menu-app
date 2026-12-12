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
    <div className="mesas">
      {mesas.map((mesa) => {
        const cuenta = mesa.Cuentas[0] // como máximo hay una cuenta abierta por mesa
        let clase = ''
        let texto = 'Libre'
        if (cuenta) {
          clase = cuenta.verificada ? 'ocupada' : 'sin-verificar'
          texto = cuenta.verificada ? 'Ocupada' : 'Sin verificar'
        }

        return (
          <div key={mesa.id} className={`mesa ${clase}`}>
            <div className="mesa-numero">Mesa {mesa.numero}</div>
            <div className="mesa-estado">{texto}</div>
            {(!cuenta || !cuenta.verificada) && (
              <button type="button" className="btn btn-sm btn-outline-success w-100" onClick={() => onAbrir(mesa)}>
                Abrir
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
