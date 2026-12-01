/**
 * ESTADOS DE UN PEDIDO
 * Texto y color (clase de Bootstrap) para mostrar cada estado.
 * Se usa en las pantallas del cliente, de la cocina y del mozo para que todas
 * muestren lo mismo.
 */
export const ESTADOS_PEDIDO = {
  por_confirmar: { texto: 'Esperando al mozo', color: 'dark' },
  pendiente: { texto: 'En cocina', color: 'secondary' },
  en_preparacion: { texto: 'En preparación', color: 'warning' },
  listo: { texto: 'Listo para servir', color: 'info' },
  entregado: { texto: 'Entregado', color: 'success' },
  cancelado: { texto: 'Cancelado', color: 'danger' },
}

// Estados de una llamada al mozo y texto de cada motivo.
export const MOTIVOS_LLAMADA = { atencion: 'Llama al mozo', cuenta: 'Pide la cuenta', otro: 'Otro' }

// Minutos que pasaron desde una fecha: minutosDesde("2026-12-01T12:00:00Z") → 7
export function minutosDesde(fecha) {
  return Math.floor((Date.now() - new Date(fecha).getTime()) / 60000)
}

// Hora corta: "12:05"
export function hora(fecha) {
  return new Date(fecha).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
}
