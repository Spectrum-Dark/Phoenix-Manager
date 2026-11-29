import { calcularDiamantes } from './diamantes.js'
import { calcularRobux } from './robux.js'
import { resumirPaseFreeFire } from './paseFreeFire.js'

// Precios observados en Pagostore Nicaragua con Scrapling el 29/11/2026.
// Los montos son C$ de compra y se emparejan con los paquetes de diamantes de venta.
export const PRECIOS_FREE_FIRE = [
  { diamantes: 110, costoCordobas: 36 },
  { diamantes: 341, costoCordobas: 108 },
  { diamantes: 572, costoCordobas: 181 },
  { diamantes: 1166, costoCordobas: 364 },
  { diamantes: 2398, costoCordobas: 730 },
  { diamantes: 6160, costoCordobas: 1827 },
]

// Calcula el costo real de paquetes y la ganancia conocida por juego.
export function calcularCostoJuego(solicitud, tasaDolarCordoba) {
  const esFreeFire = solicitud.juego.toLocaleLowerCase().includes('free fire')
  const esRoblox = solicitud.juego.toLocaleLowerCase() === 'roblox'
  const tasa = Number(tasaDolarCordoba)

  if (esFreeFire) {
    const costosPorCantidad = new Map(PRECIOS_FREE_FIRE.map((item) => [item.diamantes, item.costoCordobas]))
    let costo = 0
    for (const destino of solicitud.destinos) {
      if (destino.tipoRecarga === 'pase') {
        costo += resumirPaseFreeFire(destino.nivelesPase).costoCordobas
        continue
      }
      const estimacion = calcularDiamantes(destino.montoCordobas)
      for (const paquete of estimacion.compras) {
        const costoPaquete = costosPorCantidad.get(paquete.diamantes)
        if (costoPaquete === undefined) return { costoConocido: false, costoCordobas: 0 }
        costo += costoPaquete * paquete.cantidad
      }
    }
    return { costoConocido: true, costoCordobas: Number(costo.toFixed(2)) }
  }

  if (esRoblox && Number.isFinite(tasa) && tasa > 0) {
    const costo = solicitud.destinos.reduce((suma, destino) => {
      const estimacion = calcularRobux(destino.montoCordobas)
      return suma + estimacion.compras.reduce((subtotal, paquete) => (
        subtotal + paquete.precioDolares * tasa * paquete.cantidad
      ), 0)
    }, 0)
    return { costoConocido: true, costoCordobas: Number(costo.toFixed(2)) }
  }

  // No se cargan ganancias ficticias cuando falta la tarifa de compra del juego.
  return { costoConocido: false, costoCordobas: 0 }
}
