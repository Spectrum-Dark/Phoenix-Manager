import { get, onValue, ref, set } from 'firebase/database'
import { requerirBaseDatos } from '../firebase/config.js'
import { PRECIOS_FREE_FIRE, calcularCostoJuego } from './costosJuegos.js'
import { PAQUETES_ROBUX } from './robux.js'
import { consultarTipoCambioActual } from './tipoCambio.js'
import { observarSolicitudes } from './solicitudes.js'

// Tipo de cambio observado con Scrapling en Google Finance el 29/11/2026.
export const TASA_DOLAR_INICIAL = 36.8534
export const FUENTE_TIPO_CAMBIO = 'Google Finance · USD/NIO'
export const URL_FUENTE_TIPO_CAMBIO = 'https://www.google.com/finance/quote/USD-NIO'
export const URL_FUENTE_FREE_FIRE = 'https://pagostore.garena.com/?channel=247001&item=49149'

// Obtiene la fecha que se usa para separar las ventas por día en Nicaragua.
export function fechaFinancieraManagua(marcaTiempo = Date.now()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Managua', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(marcaTiempo)
  const parte = (tipo) => partes.find((item) => item.type === tipo)?.value || '00'
  return `${parte('year')}-${parte('month')}-${parte('day')}`
}

// Guarda una sola tasa por día para no recalcular con valores distintos en ese período.
export async function obtenerTipoCambioDiario({ prioridadBaja = false } = {}) {
  const base = requerirBaseDatos()
  const fecha = fechaFinancieraManagua()
  const ruta = `App/Dashboard/ExchangeRates/${fecha}`
  const nodo = ref(base, ruta)
  const existente = await get(nodo)
  let tasaDelDia
  try {
    tasaDelDia = { ...(await consultarTipoCambioActual({ prioridadBaja })), date: fecha }
    await set(nodo, tasaDelDia)
  } catch (errorConsulta) {
    const anterior = existente.val()
    tasaDelDia = anterior && Number(anterior.rate) > 0
      ? { ...anterior, stale: true }
      : {
          rate: TASA_DOLAR_INICIAL,
          source: `${FUENTE_TIPO_CAMBIO} · respaldo de Google Finance`,
          sourceUrl: URL_FUENTE_TIPO_CAMBIO,
          capturedAt: Date.parse('2026-11-29T00:28:00Z'),
          savedAt: Date.now(),
          date: fecha,
          stale: true,
        }
    if (!existente.exists()) await set(nodo, tasaDelDia)
    // La vista puede mostrar la última cotización guardada mientras la API no responde.
    if (!Number(tasaDelDia.rate)) throw errorConsulta
  }
  // Mantiene una copia de referencia de los precios raspados de Pagostore.
  const precios = Object.fromEntries(PRECIOS_FREE_FIRE.map((item) => [String(item.diamantes), {
    diamonds: item.diamantes, costNIO: item.costoCordobas,
  }]))
  const preciosRef = ref(base, 'App/Dashboard/GameCosts/FreeFire')
  const preciosActuales = await get(preciosRef)
  if (!preciosActuales.exists()) {
    await set(preciosRef, {
      source: 'Pagostore Nicaragua · Scrapling',
      sourceUrl: URL_FUENTE_FREE_FIRE,
      scrapedAt: Date.parse('2026-11-29T01:16:35Z'),
      packages: precios,
    })
  }
  const robuxRef = ref(base, 'App/Dashboard/GameCosts/Roblox')
  const robuxActuales = await get(robuxRef)
  if (!robuxActuales.exists()) {
    await set(robuxRef, {
      source: 'Paquetes de Roblox proporcionados',
      packages: Object.fromEntries(PAQUETES_ROBUX.map((item) => [String(item.robux), {
        robux: item.robux, priceUSD: item.precioDolares,
      }])),
    })
  }
  const bloodStrikeRef = ref(base, 'App/Dashboard/GameCosts/BloodStrike')
  const bloodStrikeActual = await get(bloodStrikeRef)
  if (!bloodStrikeActual.exists()) {
    await set(bloodStrikeRef, { configured: false, status: 'Pendiente de tarifa de compra' })
  }
  return tasaDelDia
}

// Convierte una solicitud aprobada en sus importes visibles del informe diario.
function formarVentaDiaria(solicitud, tasa) {
  const ingreso = Number(solicitud.montoCordobas) || 0
  const calculo = calcularCostoJuego(solicitud, tasa)
  return {
    game: solicitud.juego,
    customerName: solicitud.clienteNombre,
    customerUser: solicitud.clienteUsuario,
    confirmedAt: Number(solicitud.confirmadaEn || solicitud.creadaEn) || 0,
    saleNIO: Number(ingreso.toFixed(2)),
    costNIO: calculo.costoConocido ? calculo.costoCordobas : null,
    profitNIO: calculo.costoConocido ? Number((ingreso - calculo.costoCordobas).toFixed(2)) : null,
    costConfigured: calculo.costoConocido,
  }
}

// Construye y guarda el corte de hoy; cada fecha queda en su nodo independiente.
export async function guardarCorteFinancieroDiario(solicitudes, tasa) {
  const base = requerirBaseDatos()
  const fecha = fechaFinancieraManagua()
  const ventas = solicitudes
    .filter((solicitud) => solicitud.estado === 'Confirmada')
    .map((solicitud) => ({ solicitud, venta: formarVentaDiaria(solicitud, tasa.rate) }))
    .filter(({ venta }) => fechaFinancieraManagua(venta.confirmedAt) === fecha)
  const ingresoTotal = ventas.reduce((total, item) => total + item.venta.saleNIO, 0)
  const ventasConCosto = ventas.filter((item) => item.venta.costConfigured)
  const costoTotal = ventasConCosto.reduce((total, item) => total + item.venta.costNIO, 0)
  const gananciaConocida = ventasConCosto.reduce((total, item) => total + item.venta.profitNIO, 0)
  const resumen = {
    date: fecha,
    exchangeRate: Number(tasa.rate),
    exchangeRateSource: tasa.source,
    updatedAt: Date.now(),
    salesNIO: Number(ingresoTotal.toFixed(2)),
    costNIO: Number(costoTotal.toFixed(2)),
    knownProfitNIO: Number(gananciaConocida.toFixed(2)),
    approvedCount: ventas.length,
    costPendingCount: ventas.length - ventasConCosto.length,
    sales: Object.fromEntries(ventas.map(({ solicitud, venta }) => [solicitud.id, venta])),
  }
  await set(ref(base, `App/Dashboard/Daily/${fecha}`), resumen)
  return resumen
}

// Escucha solicitudes y las convierte en un snapshot diario idempotente.
export function observarDatosFinancieros(alCambiar, alFallar) {
  return observarSolicitudes(alCambiar, alFallar)
}

// Escucha las métricas persistidas para mantener abiertos los resúmenes históricos.
export function observarCortesFinancieros(alCambiar, alFallar) {
  return onValue(ref(requerirBaseDatos(), 'App/Dashboard/Daily'), (snapshot) => {
    const cortes = Object.entries(snapshot.val() || {}).map(([date, value]) => ({ date, ...value }))
    alCambiar(cortes.sort((a, b) => b.date.localeCompare(a.date)))
  }, alFallar)
}
