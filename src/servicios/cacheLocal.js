const PREFIJO_CACHE = 'phoenix-manager-cache:v1:'
const VERSION_CACHE = 2

// Retira caches antiguos que podían incluir teléfonos de contacto.
function limpiarCachesObsoletas() {
  try {
    if (typeof window === 'undefined') return
    for (let indice = window.localStorage.length - 1; indice >= 0; indice -= 1) {
      const clave = window.localStorage.key(indice)
      if (!clave?.startsWith(PREFIJO_CACHE)) continue
      try {
        const registro = JSON.parse(window.localStorage.getItem(clave) || 'null')
        if (registro?.version !== VERSION_CACHE) window.localStorage.removeItem(clave)
      } catch {
        window.localStorage.removeItem(clave)
      }
    }
  } catch {
    // La aplicación sigue funcionando si el navegador bloquea localStorage.
  }
}

limpiarCachesObsoletas()

// Evita guardar secretos del formulario de juegos o cuentas de pago en almacenamiento persistente.
function quitarDatosSensibles(valor) {
  if (Array.isArray(valor)) return valor.map(quitarDatosSensibles)
  if (!valor || typeof valor !== 'object') return valor
  return Object.fromEntries(Object.entries(valor)
    .filter(([clave]) => !/(password|contrasena|payaccount|cuentapago|hash|phone|telefono)/i.test(clave))
    .map(([clave, dato]) => [clave, quitarDatosSensibles(dato)]))
}

// Produce un espacio por rol y cuenta sin incluir el nombre de usuario en la clave.
function huellaCuenta(valor) {
  let huella = 2166136261
  for (const caracter of String(valor || '').trim().toLocaleLowerCase()) {
    huella ^= caracter.codePointAt(0)
    huella = Math.imul(huella, 16777619)
  }
  return (huella >>> 0).toString(16)
}

export function crearClaveCache(tipo, rol, usuario = '') {
  const cuenta = rol === 'admin' ? 'admin' : `client-${huellaCuenta(usuario)}`
  return `${PREFIJO_CACHE}${tipo}:${cuenta}`
}

function leerRegistroCache(clave) {
  try {
    if (typeof window === 'undefined') return null
    const guardado = window.localStorage.getItem(clave)
    if (!guardado) return null
    const registro = JSON.parse(guardado)
    if (registro?.version !== VERSION_CACHE || !Object.hasOwn(registro, 'datos')) {
      window.localStorage.removeItem(clave)
      return null
    }
    return registro
  } catch {
    return null
  }
}

function leerArreglo(clave) {
  const registro = leerRegistroCache(clave)
  return Array.isArray(registro?.datos) ? registro.datos : null
}

export function leerArregloCache(clave) {
  return leerArreglo(clave)
}

// Invalida una copia local cuando una operación elimina o cambia sus datos de origen.
export function invalidarCache(clave) {
  try {
    if (typeof window !== 'undefined') window.localStorage.removeItem(clave)
  } catch {
    // El dato remoto sigue siendo la fuente de verdad si el navegador bloquea localStorage.
  }
}

export function leerValorCache(clave) {
  return leerRegistroCache(clave)?.datos ?? null
}

export function guardarValorCache(clave, valor) {
  try {
    if (typeof window === 'undefined') return
    const valorSeguro = quitarDatosSensibles(valor)
    const anterior = leerValorCache(clave)
    if (anterior !== null && JSON.stringify(anterior) === JSON.stringify(valorSeguro)) return
    window.localStorage.setItem(clave, JSON.stringify({
      version: VERSION_CACHE,
      actualizadoEn: Date.now(),
      datos: valorSeguro,
    }))
  } catch {
    // La caché es opcional; una cuota llena no debe interrumpir el Dashboard.
  }
}

function guardarArreglo(clave, datos) {
  try {
    if (typeof window === 'undefined' || !Array.isArray(datos)) return
    const datosSeguros = quitarDatosSensibles(datos)
    const arregloPrevio = leerArreglo(clave)
    // Mantiene el mismo valor almacenado si Firebase notificó un snapshot sin cambios.
    if (arregloPrevio && JSON.stringify(arregloPrevio) === JSON.stringify(datosSeguros)) return
    window.localStorage.setItem(clave, JSON.stringify({
      version: VERSION_CACHE,
      actualizadoEn: Date.now(),
      datos: datosSeguros,
    }))
  } catch {
    // La aplicación sigue funcionando si el navegador bloquea el almacenamiento o no tiene espacio.
  }
}

// Entrega el último arreglo guardado de inmediato y después retransmite datos vivos de Firebase.
export function observarArregloConCache({ clave, observar, alCambiar, alFallar, alLeerCache = (datos) => datos, usarCacheInicial = true }) {
  const cache = leerArreglo(clave)
  if (cache && usarCacheInicial) alCambiar(alLeerCache(cache), { desdeCache: true })
  return observar((datos) => {
    guardarArreglo(clave, datos)
    alCambiar(datos, { desdeCache: false })
  }, alFallar)
}

// Descarta datos de cuentas anteriores cuando la persona cierra sesión en este dispositivo.
export function limpiarCacheAplicacion() {
  try {
    if (typeof window === 'undefined') return
    for (let indice = window.localStorage.length - 1; indice >= 0; indice -= 1) {
      const clave = window.localStorage.key(indice)
      if (clave?.startsWith(PREFIJO_CACHE)) window.localStorage.removeItem(clave)
    }
  } catch {
    // El cierre de sesión no debe depender del acceso a localStorage.
  }
}
