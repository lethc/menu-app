/**
 * HOOK: useIntervalo
 * Ejecuta una función al montar el componente y luego cada "ms" milisegundos.
 * Así las pantallas se actualizan solas (por ejemplo, la cocina ve los pedidos nuevos)
 * consultando al backend cada pocos segundos. A esto se le llama "polling".
 *
 * Uso: useIntervalo(cargarPedidos, 3000)
 */
import { useEffect, useRef } from 'react'

export default function useIntervalo(funcion, ms) {
  // Se guarda la última versión de la función en una "ref" para que el intervalo
  // siempre llame a la más reciente sin tener que reiniciarse en cada render.
  const funcionRef = useRef(funcion)
  funcionRef.current = funcion

  useEffect(() => {
    funcionRef.current() // primera carga inmediata
    const id = setInterval(() => funcionRef.current(), ms)
    return () => clearInterval(id) // al salir de la página se detiene el intervalo
  }, [ms])
}
