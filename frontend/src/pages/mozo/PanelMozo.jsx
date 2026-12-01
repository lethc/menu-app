/**
 * PÁGINA: Panel del mozo (/mozo)
 * Pantalla del mozo en su celular. Solo verá lo de SU piso:
 * llamadas de clientes, platos listos para llevar y mesas con saldo pendiente.
 * (Se construye en las fases 2 a 4.)
 */
import { useAuth } from '../../context/AuthContext'

export default function PanelMozo() {
  const { empleado } = useAuth()
  return (
    <>
      <h1 className="h3">Mis mesas {empleado.Piso && `· ${empleado.Piso.nombre}`}</h1>
      <p className="text-muted">En construcción: aquí verás las llamadas y los platos listos de tu piso.</p>
    </>
  )
}
