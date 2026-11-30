const PREFIJO_CACHE = 'phoenix-manager-cache:v1:'
const VERSION_CACHE = 1

// Evita guardar secretos del formulario de juegos o cuentas de pago en almacenamiento persistente.
function quitarDatosSensibles(valor) {
  if (Array.isArray(valor)) return valor.map(quitarDatosSensibles)
  if (!valor || typeof valor !== 'object') return valor
  return Object.fromEntries(Object.entries(valor)
    .filter(([clave]) => !/(password|contrasena|payaccount|cuentapago|hash)/i.test(clave))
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

function leerArreglo(clave) {
  try {
    if (typeof window === 'undefined') return null
    const guardado = window.localStorage.getItem(clave)
    if (!guardado) return null
    const registro = JSON.parse(guardado)
    if (registro?.version !== VERSION_CACHE || !Array.isArray(registro.datos)) {
      window.localStorage.removeItem(clave)
      return null
    }
    return registro.datos
  } catch {
    return null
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
export function observarArregloConCache({ clave, observar, alCambiar, alFallar, alLeerCache = (datos) => datos }) {
  const cache = leerArreglo(clave)
  if (cache) alCambiar(alLeerCache(cache), { desdeCache: true })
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
