import { calcularDiamantes } from './diamantes.js'
import { calcularRobux } from './robux.js'
import { resumirPaseFreeFire } from './paseFreeFire.js'

// Resume solo compras completadas y conserva separado lo enviado y lo recibido.
export function resumirActividadCliente(solicitudes) {
  const completadas = solicitudes.filter((solicitud) => solicitud.estado === 'Completado')
  const porJuego = {
    'Free Fire': { solicitudes: 0, invertido: 0, diamantes: 0 },
    Roblox: { solicitudes: 0, invertido: 0, robux: 0 },
    'Blood Strike': { solicitudes: 0, invertido: 0 },
  }

  completadas.forEach((solicitud) => {
    const juego = porJuego[solicitud.juego]
    if (!juego) return
    juego.solicitudes += 1
    juego.invertido += Number(solicitud.montoCordobas) || 0
    solicitud.destinos.forEach((destino) => {
      const monto = Number(destino.montoCordobas) || 0
      if (solicitud.juego === 'Free Fire') juego.diamantes += destino.tipoRecarga === 'pase'
        ? resumirPaseFreeFire(destino.nivelesPase).diamantes
        : calcularDiamantes(monto).diamantes
      if (solicitud.juego === 'Roblox') juego.robux += calcularRobux(monto).robux
    })
  })

  return {
    completadas: completadas.length,
    pendientes: solicitudes.filter((solicitud) => solicitud.estado === 'En espera').length,
    procesando: solicitudes.filter((solicitud) => solicitud.estado === 'Procesando').length,
    rechazadas: solicitudes.filter((solicitud) => solicitud.estado === 'Rechazada').length,
    invertido: completadas.reduce((total, solicitud) => total + (Number(solicitud.montoCordobas) || 0), 0),
    diamantes: porJuego['Free Fire'].diamantes,
    robux: porJuego.Roblox.robux,
    porJuego,
    recientes: [...solicitudes].sort((a, b) => (b.confirmadaEn || b.creadaEn) - (a.confirmadaEn || a.creadaEn)),
  }
}
