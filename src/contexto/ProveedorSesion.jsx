import { useEffect, useMemo, useState } from 'react'
import { SesionContexto } from './sesion.js'
import { limpiarCacheAplicacion } from '../servicios/cacheLocal.js'
import { observarEstadoCuenta } from '../servicios/estadoCuenta.js'

const CLAVE_SESION = 'phoenix-manager-session'

// Recupera solo perfiles con la forma recibida desde Auth/login.
function leerSesion() {
  try {
    const perfil = JSON.parse(localStorage.getItem(CLAVE_SESION) || 'null')
    if (perfil?.usuario && perfil?.nombre && ['admin', 'client'].includes(perfil.rol)) return perfil
    localStorage.removeItem(CLAVE_SESION)
  } catch {
    localStorage.removeItem(CLAVE_SESION)
  }
  return null
}

// Conserva el perfil autenticado en este navegador para proteger las rutas privadas.
export function ProveedorSesion({ children }) {
  const [usuario, setUsuario] = useState(leerSesion)
  useEffect(() => {
    if (!usuario || usuario.rol !== 'client') return undefined
    let activo = true
    let detener = () => {}
    const cerrarSesion = () => {
      if (!activo) return
      limpiarCacheAplicacion()
      localStorage.removeItem(CLAVE_SESION)
      setUsuario(null)
    }
    try {
      detener = observarEstadoCuenta(usuario.usuario, (estado) => {
        if (!estado.activo) { cerrarSesion(); return }
        if (estado.testing !== (usuario.testing === true)) {
          setUsuario((actual) => {
            if (!actual || actual.testing === estado.testing) return actual
            const actualizado = { ...actual, testing: estado.testing }
            localStorage.setItem(CLAVE_SESION, JSON.stringify(actualizado))
            return actualizado
          })
        }
      }, () => {})
    } catch {
      // Un fallo momentáneo de red no termina la sesión; Firebase reintentará la escucha.
    }
    return () => { activo = false; detener() }
  }, [usuario])

  const valor = useMemo(() => ({
    usuario,
    entrar(perfil) { localStorage.setItem(CLAVE_SESION, JSON.stringify(perfil)); setUsuario(perfil) },
    salir() { limpiarCacheAplicacion(); localStorage.removeItem(CLAVE_SESION); setUsuario(null) },
  }), [usuario])
  return <SesionContexto.Provider value={valor}>{children}</SesionContexto.Provider>
}
