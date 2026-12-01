/**
 * DATOS DEL RESTAURANTE
 * Se leen del archivo .env para poder cambiarlos sin tocar el código.
 * El número de Yape/Plin se muestra al cliente cuando elige pagar con esos medios.
 */
module.exports = {
  nombre: process.env.RESTAURANTE_NOMBRE || 'Restaurante',
  yapeNumero: process.env.YAPE_NUMERO || '',
  yapeTitular: process.env.YAPE_TITULAR || '',
}
