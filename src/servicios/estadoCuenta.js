import { onValue, ref } from 'firebase/database'
import { requerirBaseDatos } from '../firebase/config.js'

// Mantiene el mismo esquema de claves que la autenticación y el listado de clientes.
function claveDeUsuario(usuario) {
  return encodeURIComponent(String(usuario || '').trim().toLowerCase()).replaceAll('.', '%2E')
}

// Vigila el estado de acceso para cerrar sesiones existentes al desactivar una cuenta.
export function observarEstadoCuenta(usuario, alCambiar, alFallar) {
  const base = requerirBaseDatos()
  const clave = claveDeUsuario(usuario)
  let activo = false
  let testing = false
  let estadoListo = false
  let testingListo = false
  const publicar = () => { if (estadoListo && testingListo) alCambiar({ activo, testing }) }
  const detenerEstado = onValue(ref(base, `Auth/login/${clave}/estado`), (snapshot) => {
    activo = snapshot.val() === 'activo'; estadoListo = true; publicar()
  }, alFallar)
  const detenerTesting = onValue(ref(base, `Auth/login/${clave}/testing`), (snapshot) => {
    testing = snapshot.val() === true; testingListo = true; publicar()
  }, alFallar)
  return () => { detenerEstado(); detenerTesting() }
}
