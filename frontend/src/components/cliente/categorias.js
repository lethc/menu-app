// Las categorías de la carta son texto libre: se reconocen por su nombre (Bebidas, Postres…).
// Lo usan el resumen del pedido y el asistente para saber si la comida ya está completa.
export const esBebidaOPostre = (plato) => /bebida|postre/i.test(plato.categoria)
