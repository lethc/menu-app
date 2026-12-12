/**
 * HOOK: useAccionesCuenta
 * Agrupa las acciones sobre cuentas que comparten la caja y el mozo
 * (confirmar pagos, cobrar, cerrar mesa y registrar fugas), para no repetir el código.
 *   - recargar: función para actualizar la pantalla después de cada acción
 *   - setError: función para mostrar el mensaje de error del backend
 */
import api, { mensajeDeError, soles } from '../api'

export default function useAccionesCuenta(recargar, setError) {
  // Ejecuta una petición, muestra el error si lo hay y siempre recarga la pantalla.
  async function ejecutar(peticion) {
    setError('')
    try {
      await peticion()
    } catch (e) {
      setError(mensajeDeError(e))
    }
    recargar()
  }

  return {
    revisarPago(pago, estado) {
      const pregunta =
        estado === 'confirmado'
          ? `¿Viste llegar ${soles(pago.monto)} por ${pago.metodo} en el celular del negocio?`
          : `¿Confirmas que el pago de ${soles(pago.monto)} NO llegó?`
      if (!confirm(pregunta)) return
      return ejecutar(() => api.patch(`/cuentas/pagos/${pago.id}`, { estado }))
    },
    cobrar(cuenta, datos) {
      return ejecutar(() => api.post(`/cuentas/${cuenta.id}/pagos`, datos))
    },
    cerrar(cuenta) {
      return ejecutar(() => api.post(`/cuentas/${cuenta.id}/cerrar`))
    },
    // La caja escribe los datos del cliente para su boleta o factura (si la mesa ya cerró, también la emite).
    async guardarDatosComprobante(cuenta, datos) {
      await api.post(`/comprobantes/cuenta/${cuenta.id}`, datos)
      recargar()
    },
    registrarFuga(cuenta) {
      const pregunta = `¿La mesa ${cuenta.mesa.numero} se fue sin pagar ${soles(cuenta.saldo)}? Se registrará como pérdida.`
      if (!confirm(pregunta)) return
      return ejecutar(() => api.post(`/cuentas/${cuenta.id}/fuga`))
    },
  }
}
