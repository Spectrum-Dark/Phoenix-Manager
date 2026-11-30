import { useMemo, useState } from 'react'
import { SesionContexto } from './sesion.js'
import { limpiarCacheAplicacion } from '../servicios/cacheLocal.js'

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
  const valor = useMemo(() => ({
    usuario,
    entrar(perfil) { localStorage.setItem(CLAVE_SESION, JSON.stringify(perfil)); setUsuario(perfil) },
    salir() { limpiarCacheAplicacion(); localStorage.removeItem(CLAVE_SESION); setUsuario(null) },
  }), [usuario])
  return <SesionContexto.Provider value={valor}>{children}</SesionContexto.Provider>
}
