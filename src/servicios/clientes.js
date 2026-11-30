import { onValue, ref, update } from 'firebase/database'
import { requerirBaseDatos } from '../firebase/config.js'
import { crearClaveCache, observarArregloConCache } from './cacheLocal.js'

// Mantiene compatibles las claves de usuario usadas en Realtime Database.
function crearClaveUsuario(usuario) {
  return encodeURIComponent(usuario.trim().toLowerCase()).replaceAll('.', '%2E')
}

// Escucha perfiles y entrega solo cuentas client, excluyendo a los administradores.
export function observarClientes(alCambiar, alFallar) {
  const base = requerirBaseDatos()
  return observarArregloConCache({
    clave: crearClaveCache('clientes', 'admin'),
    alCambiar,
    alFallar,
    observar: (publicar, fallar) => onValue(ref(base, 'Auth/register/users'), (instantanea) => {
      const datos = instantanea.val() || {}
      const clientes = Object.entries(datos)
        .map(([clave, perfil]) => ({ ...perfil, usuario: perfil.usuario || decodeURIComponent(clave.replaceAll('%2E', '.')) }))
        .filter((perfil) => perfil.rol === 'client')
        .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'))
      publicar(clientes)
    }, fallar),
  })
}

// Actualiza el estado del perfil y del acceso en una sola escritura multipath.
export function actualizarEstadoCliente(usuario, estado) {
  if (!['activo', 'inactivo'].includes(estado)) throw new Error('El estado seleccionado no es válido.')
  const base = requerirBaseDatos()
  const clave = crearClaveUsuario(usuario)
  return update(ref(base), {
    [`Auth/register/users/${clave}/estado`]: estado,
    [`Auth/login/${clave}/estado`]: estado,
  })
}

// Elimina perfil y credencial, conservando el historial de solicitudes asociado.
export function eliminarCliente(usuario) {
  const base = requerirBaseDatos()
  const clave = crearClaveUsuario(usuario)
  return update(ref(base), {
    [`Auth/register/users/${clave}`]: null,
    [`Auth/login/${clave}`]: null,
  })
}
