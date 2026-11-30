import { onValue, ref } from 'firebase/database'
import { requerirBaseDatos } from '../firebase/config.js'

// Mantiene el mismo esquema de claves que la autenticación y el listado de clientes.
function claveDeUsuario(usuario) {
  return encodeURIComponent(String(usuario || '').trim().toLowerCase()).replaceAll('.', '%2E')
}

// Vigila el estado de acceso para cerrar sesiones existentes al desactivar una cuenta.
export function observarEstadoCuenta(usuario, alCambiar, alFallar) {
  const base = requerirBaseDatos()
  return onValue(ref(base, `Auth/login/${claveDeUsuario(usuario)}/estado`), (instantanea) => {
    alCambiar(instantanea.val() === 'activo')
  }, alFallar)
}
