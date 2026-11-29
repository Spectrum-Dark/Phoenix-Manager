// Paquetes y precios de Robux indicados en la tabla compartida.
export const PAQUETES_ROBUX = [
  { robux: 22500, precioDolares: 199.99 },
  { robux: 10000, precioDolares: 99.99 },
  { robux: 4500, precioDolares: 49.99 },
  { robux: 3150, precioDolares: 34.99 },
  { robux: 1700, precioDolares: 19.99 },
  { robux: 1200, precioDolares: 14.99 },
  { robux: 800, precioDolares: 9.99 },
  { robux: 400, precioDolares: 4.99 },
  { robux: 80, precioDolares: 0.99 },
  { robux: 40, precioDolares: 0.49 },
]
const CORDOBAS_POR_DOLAR = 50
const CENTAVOS_POR_UNIDAD = 50 // Todos los paquetes equivalen a múltiplos de C$0.50.

// Elige la combinación de paquetes que entrega más Robux sin superar el monto.
export function calcularRobux(montoCordobas) {
  const presupuestoCentavos = Math.floor(Number(montoCordobas) * 100)
  if (!Number.isFinite(presupuestoCentavos) || presupuestoCentavos <= 0) {
    return { robux: 0, compras: [], restante: 0 }
  }

  const presupuesto = Math.floor(presupuestoCentavos / CENTAVOS_POR_UNIDAD)
  const paquetes = PAQUETES_ROBUX.map((paquete) => {
    const costoCentavos = Math.round(paquete.precioDolares * CORDOBAS_POR_DOLAR * 100)
    return { ...paquete, montoCordobas: costoCentavos / 100, costoUnidades: costoCentavos / CENTAVOS_POR_UNIDAD }
  })
  const mejores = Array(presupuesto + 1).fill(null)
  mejores[0] = { robux: 0, cantidades: Array(paquetes.length).fill(0) }

  for (let gastado = 1; gastado <= presupuesto; gastado += 1) {
    paquetes.forEach((paquete, indice) => {
      const previo = mejores[gastado - paquete.costoUnidades]
      if (!previo) return
      const robux = previo.robux + paquete.robux
      if (!mejores[gastado] || robux > mejores[gastado].robux) {
        const cantidades = [...previo.cantidades]
        cantidades[indice] += 1
        mejores[gastado] = { robux, cantidades }
      }
    })
  }

  let elegido = mejores[0]
  let gastoElegido = 0
  for (let gastado = 1; gastado <= presupuesto; gastado += 1) {
    const candidato = mejores[gastado]
    if (candidato && (candidato.robux > elegido.robux || (candidato.robux === elegido.robux && gastado > gastoElegido))) {
      elegido = candidato
      gastoElegido = gastado
    }
  }

  return {
    robux: elegido.robux,
    compras: paquetes.flatMap((paquete, indice) => elegido.cantidades[indice]
      ? [{ robux: paquete.robux, montoCordobas: paquete.montoCordobas, precioDolares: paquete.precioDolares, cantidad: elegido.cantidades[indice] }]
      : []),
    restante: Number((presupuestoCentavos / 100 - gastoElegido * CENTAVOS_POR_UNIDAD / 100).toFixed(2)),
  }
}
