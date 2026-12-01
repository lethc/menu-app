/**
 * SONIDO DE AVISO
 * Genera un "bip" corto con la Web Audio API del navegador (sin archivos de audio).
 * Se usa para avisar a la cocina de un pedido nuevo y al mozo de un plato listo.
 * Nota: los navegadores solo permiten sonidos después de que el usuario tocó la página
 * al menos una vez (por ejemplo, al iniciar sesión).
 */
let contexto = null

export function sonarAviso() {
  try {
    contexto ??= new AudioContext()
    const oscilador = contexto.createOscillator()
    const volumen = contexto.createGain()
    oscilador.frequency.value = 880 // tono agudo (nota La)
    volumen.gain.value = 0.2
    oscilador.connect(volumen).connect(contexto.destination)
    oscilador.start()
    oscilador.stop(contexto.currentTime + 0.25) // dura un cuarto de segundo
  } catch {
    // Si el navegador no permite sonido, simplemente no suena.
  }
}
