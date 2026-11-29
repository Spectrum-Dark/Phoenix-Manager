// Paquetes disponibles para estimar diamantes según el monto por jugador.
const PAQUETES = [
  { montoCordobas: 2500, diamantes: 6160 },
  { montoCordobas: 1000, diamantes: 2398 },
  { montoCordobas: 500, diamantes: 1166 },
  { montoCordobas: 250, diamantes: 572 },
  { montoCordobas: 150, diamantes: 341 },
  { montoCordobas: 50, diamantes: 110 },
]

// Calcula la combinación con más diamantes que cabe en el presupuesto individual.
export function calcularDiamantes(montoCordobas) {
  const presupuesto = Math.floor(Number(montoCordobas))
  if (!Number.isFinite(presupuesto) || presupuesto <= 0) return { diamantes: 0, compras: [], restante: 0 }
  const unidades = Math.floor(presupuesto / 50)
  const mejores = Array(unidades + 1).fill(null)
  mejores[0] = { diamantes: 0, cantidades: Array(PAQUETES.length).fill(0) }
  for (let gastado = 1; gastado <= unidades; gastado += 1) {
    PAQUETES.forEach((paquete, indice) => {
      const previo = mejores[gastado - paquete.montoCordobas / 50]
      if (!previo) return
      const diamantes = previo.diamantes + paquete.diamantes
      if (!mejores[gastado] || diamantes > mejores[gastado].diamantes) {
        const cantidades = [...previo.cantidades]
        cantidades[indice] += 1
        mejores[gastado] = { diamantes, cantidades }
      }
    })
  }
  let elegido = mejores[0]
  let gastoElegido = 0
  for (let gastado = 1; gastado <= unidades; gastado += 1) {
    const candidato = mejores[gastado]
    if (candidato && (candidato.diamantes > elegido.diamantes || (candidato.diamantes === elegido.diamantes && gastado > gastoElegido))) {
      elegido = candidato
      gastoElegido = gastado
    }
  }
  return {
    diamantes: elegido.diamantes,
    compras: PAQUETES.flatMap((paquete, indice) => elegido.cantidades[indice] ? [{ ...paquete, cantidad: elegido.cantidades[indice] }] : []),
    restante: presupuesto - gastoElegido * 50,
  }
}
