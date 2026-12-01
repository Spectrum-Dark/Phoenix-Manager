import { get, onValue, ref, set } from 'firebase/database'
import { requerirBaseDatos } from '../firebase/config.js'
import { PRECIOS_FREE_FIRE, calcularCostoJuego } from './costosJuegos.js'
import { PAQUETES_ROBUX } from './robux.js'
import { consultarTipoCambioActual } from './tipoCambio.js'
import { observarSolicitudes } from './solicitudes.js'
import { crearClaveCache, guardarValorCache, leerValorCache } from './cacheLocal.js'

// Tipo de cambio observado con Scrapling en Google Finance el 29/11/2026.
export const TASA_DOLAR_INICIAL = 36.8534
export const FUENTE_TIPO_CAMBIO = 'Google Finance · USD/NIO'
export const URL_FUENTE_TIPO_CAMBIO = 'https://www.google.com/finance/quote/USD-NIO'
export const URL_FUENTE_FREE_FIRE = 'https://pagostore.garena.com/?channel=247001&item=49149'
const CLAVE_CACHE_TIPO_CAMBIO = crearClaveCache('tipo-cambio', 'admin')
let promesaCostosIniciales = null
let promesaTasaDiaria = null
const FORMATEADOR_FECHA_MANAGUA = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Managua', year: 'numeric', month: '2-digit', day: '2-digit',
})

// Obtiene la fecha que se usa para separar las ventas por día en Nicaragua.
export function fechaFinancieraManagua(marcaTiempo = Date.now()) {
  const partes = FORMATEADOR_FECHA_MANAGUA.formatToParts(marcaTiempo)
  const parte = (tipo) => partes.find((item) => item.type === tipo)?.value || '00'
  return `${parte('year')}-${parte('month')}-${parte('day')}`
}

// Muestra la última tasa de hoy al instante; la marca antigua hasta confirmar red.
export function leerTipoCambioCacheado() {
  const tasa = leerValorCache(CLAVE_CACHE_TIPO_CAMBIO)
  if (!tasa || tasa.date !== fechaFinancieraManagua() || !(Number(tasa.rate) > 0)) return null
  return { ...tasa, stale: true }
}

// Inicializa referencias de costos una vez, en paralelo y fuera de la carga visible.
function inicializarCostosJuego(base) {
  if (promesaCostosIniciales) return promesaCostosIniciales
  const precios = Object.fromEntries(PRECIOS_FREE_FIRE.map((item) => [String(item.diamantes), {
    diamonds: item.diamantes, costNIO: item.costoCordobas,
  }]))
  const valores = [
    ['FreeFire', {
      source: 'Pagostore Nicaragua · Scrapling',
      sourceUrl: URL_FUENTE_FREE_FIRE,
      scrapedAt: Date.parse('2026-11-29T01:16:35Z'),
      packages: precios,
    }],
    ['Roblox', {
      source: 'Paquetes de Roblox proporcionados',
      packages: Object.fromEntries(PAQUETES_ROBUX.map((item) => [String(item.robux), {
        robux: item.robux, priceUSD: item.precioDolares,
      }])),
    }],
    ['BloodStrike', { configured: false, status: 'Pendiente de tarifa de compra' }],
  ]
  promesaCostosIniciales = Promise.all(valores.map(([juego]) => get(ref(base, `App/Dashboard/GameCosts/${juego}`))))
    .then((instantaneas) => Promise.all(instantaneas.map((instantanea, indice) => (
      instantanea.exists() ? null : set(ref(base, `App/Dashboard/GameCosts/${valores[indice][0]}`), valores[indice][1])
    ))))
    .catch((error) => { promesaCostosIniciales = null; throw error })
  return promesaCostosIniciales
}

// Actualiza la tasa en segundo plano; RTDB y el proveedor se consultan en paralelo.
export function obtenerTipoCambioDiario(opciones = {}) {
  if (promesaTasaDiaria) return promesaTasaDiaria
  promesaTasaDiaria = actualizarTipoCambioDiario(opciones).finally(() => { promesaTasaDiaria = null })
  return promesaTasaDiaria
}

async function actualizarTipoCambioDiario({ prioridadBaja = false } = {}) {
  const base = requerirBaseDatos()
  const fecha = fechaFinancieraManagua()
  const ruta = `App/Dashboard/ExchangeRates/${fecha}`
  const nodo = ref(base, ruta)
  const tasaCache = leerValorCache(CLAVE_CACHE_TIPO_CAMBIO)
  const marcaCache = Number(tasaCache?.fetchedAt ?? tasaCache?.savedAt ?? tasaCache?.capturedAt) || 0
  if (tasaCache?.date === fecha && Number(tasaCache.rate) > 0 && Date.now() - marcaCache < 60 * 60 * 1000) {
    void inicializarCostosJuego(base).catch(() => {})
    return { ...tasaCache, stale: false }
  }

  const [lecturaFirebase, lecturaApi] = await Promise.allSettled([
    get(nodo),
    consultarTipoCambioActual({ prioridadBaja }),
  ])
  const tasaFirebase = lecturaFirebase.status === 'fulfilled' ? lecturaFirebase.value.val() : null
  let tasaDelDia
  if (lecturaApi.status === 'fulfilled') {
    tasaDelDia = { ...lecturaApi.value, date: fecha }
    guardarValorCache(CLAVE_CACHE_TIPO_CAMBIO, tasaDelDia)
    try { await set(nodo, tasaDelDia) } catch { /* La tasa queda disponible en el caché local. */ }
  } else if (Number(tasaFirebase?.rate) > 0) {
    tasaDelDia = { ...tasaFirebase, date: fecha, stale: true }
    guardarValorCache(CLAVE_CACHE_TIPO_CAMBIO, tasaDelDia)
  } else if (tasaCache?.date === fecha && Number(tasaCache.rate) > 0) {
    tasaDelDia = { ...tasaCache, stale: true }
  } else {
    tasaDelDia = {
      rate: TASA_DOLAR_INICIAL,
      source: `${FUENTE_TIPO_CAMBIO} · respaldo de Google Finance`,
      sourceUrl: URL_FUENTE_TIPO_CAMBIO,
      capturedAt: Date.parse('2026-11-29T00:28:00Z'),
      savedAt: Date.now(),
      date: fecha,
      stale: true,
    }
  }
  void inicializarCostosJuego(base).catch(() => {})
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
    clienteEliminado: solicitud.clienteEliminado === true,
    confirmedAt: Number(solicitud.confirmadaEn || solicitud.creadaEn) || 0,
    saleNIO: Number(ingreso.toFixed(2)),
    costNIO: calculo.costoConocido ? calculo.costoCordobas : null,
    profitNIO: calculo.costoConocido ? Number((ingreso - calculo.costoCordobas).toFixed(2)) : null,
    costConfigured: calculo.costoConocido,
  }
}

// Construye localmente el corte visible para no esperar una escritura remota.
export function calcularCorteFinancieroDiario(solicitudes, tasa) {
  const fecha = fechaFinancieraManagua()
  const ventas = solicitudes
    // Excluye el historial de otros días antes de ejecutar los cálculos costosos por juego.
    .filter((solicitud) => ['Completado', 'Confirmada'].includes(solicitud.estado)
      && fechaFinancieraManagua(Number(solicitud.confirmadaEn || solicitud.creadaEn) || 0) === fecha)
    .map((solicitud) => ({ solicitud, venta: formarVentaDiaria(solicitud, tasa.rate) }))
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
  return resumen
}

const cortesPublicados = new Map()

// Guarda solo cuando las cifras del corte cambiaron desde la última publicación.
export async function guardarCorteFinancieroDiario(solicitudes, tasa) {
  const resumen = calcularCorteFinancieroDiario(solicitudes, tasa)
  const contenido = JSON.stringify({ ...resumen, updatedAt: 0 })
  if (cortesPublicados.get(resumen.date) === contenido) return resumen
  cortesPublicados.set(resumen.date, contenido)
  try {
    await set(ref(requerirBaseDatos(), `App/Dashboard/Daily/${resumen.date}`), resumen)
  } catch (error) {
    cortesPublicados.delete(resumen.date)
    throw error
  }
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
