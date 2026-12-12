/**
 * MONTOS DEL COMPROBANTE
 * Los precios de la carta ya incluyen IGV. Aquí se separa, para cada línea:
 *   valor de venta (sin IGV) + IGV = importe de la línea (el que paga el cliente)
 * El IGV de cada línea es la diferencia exacta, así que los totales siempre cuadran al centavo
 * (SUNAT rechaza comprobantes cuyos importes no coinciden).
 */
const redondear = (n) => Math.round((n + Number.EPSILON) * 100) / 100

/**
 * lineas: [{ nombre, cantidad, precio }]   (precio unitario CON IGV)
 * Devuelve { lineas, gravada, igv, total } con todo en soles a 2 decimales.
 */
function calcularMontos(lineas, igvPorcentaje = 18) {
  const factor = 1 + igvPorcentaje / 100
  const calculadas = lineas.map((l) => {
    const importe = redondear(l.cantidad * l.precio) // lo que paga el cliente por la línea
    const valorVenta = redondear(importe / factor)
    const igv = redondear(importe - valorVenta)
    return {
      ...l,
      importe,
      valorVenta,
      igv,
      // Valor unitario sin IGV, con los decimales que SUNAT permite (hasta 10).
      valorUnitario: Number((valorVenta / l.cantidad).toFixed(10)),
    }
  })
  const suma = (campo) => redondear(calculadas.reduce((s, l) => s + l[campo], 0))
  return { lineas: calculadas, gravada: suma('valorVenta'), igv: suma('igv'), total: suma('importe') }
}

module.exports = { calcularMontos, redondear }
