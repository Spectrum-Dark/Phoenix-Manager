// Consulta el tipo de cambio USD/NIO en una API pública con actualización horaria.
export const URL_API_TIPO_CAMBIO = 'https://api.exchangerate.fun/latest?base=USD'
export const URL_PROVEEDOR_TIPO_CAMBIO = 'https://exchangerate.fun/'

// Devuelve la cotización y el momento de actualización publicado por el proveedor.
export async function consultarTipoCambioActual({ prioridadBaja = false } = {}) {
  const controlador = new AbortController()
  const limite = window.setTimeout(() => controlador.abort(), 12_000)
  try {
    const respuesta = await fetch(URL_API_TIPO_CAMBIO, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controlador.signal,
      ...(prioridadBaja ? { priority: 'low' } : {}),
    })
    if (!respuesta.ok) throw new Error(`El proveedor respondió con estado ${respuesta.status}.`)
    const datos = await respuesta.json()
    const tasa = Number(datos?.rates?.NIO)
    const marcaTiempo = Number(datos?.timestamp)
    if (datos?.base !== 'USD' || !Number.isFinite(tasa) || tasa <= 0) {
      throw new Error('La respuesta no incluyó una tasa USD/NIO válida.')
    }
    return {
      rate: tasa,
      source: 'ExchangeRate.fun',
      sourceUrl: URL_PROVEEDOR_TIPO_CAMBIO,
      capturedAt: marcaTiempo > 0 ? marcaTiempo * 1000 : Date.now(),
      fetchedAt: Date.now(),
      stale: false,
    }
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('La consulta del tipo de cambio agotó el tiempo de espera.', { cause: error })
    throw error
  } finally {
    window.clearTimeout(limite)
  }
}
