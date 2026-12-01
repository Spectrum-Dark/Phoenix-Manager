import bcrypt from 'bcryptjs'
import { get, ref, runTransaction } from 'firebase/database'
import { requerirBaseDatos } from '../firebase/config.js'

const ALFABETO_ID = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%&*_+-'

// Codifica puntos para que cada usuario pueda convertirse en una clave RTDB válida.
function claveDeUsuario(usuario) {
  return encodeURIComponent(usuario.trim().toLowerCase()).replaceAll('.', '%2E')
}

// Crea un identificador aleatorio de seis caracteres compatible con los perfiles existentes.
function crearIdUnico(idsUsados) {
  for (let intento = 0; intento < 100; intento += 1) {
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    let id = ''
    for (const byte of bytes) {
      if (byte >= Math.floor(256 / ALFABETO_ID.length) * ALFABETO_ID.length) continue
      id += ALFABETO_ID[byte % ALFABETO_ID.length]
      if (id.length === 6) break
    }
    if (id.length === 6 && !idsUsados.has(id)) return id
  }
  throw new Error('No pudimos crear la cuenta. Inténtalo de nuevo.')
}

// Convierte los fallos de Firebase en mensajes útiles para las pantallas.
function traducirError(error) {
  if (error?.code === 'PERMISSION_DENIED' || error?.code === 'database/permission-denied') {
    return new Error('Firebase rechazó el acceso. Revisa las reglas de Realtime Database.')
  }
  if (error?.code === 'NETWORK_ERROR' || error?.code === 'unavailable') {
    return new Error('No hay conexión con Realtime Database. Comprueba tu internet e inténtalo otra vez.')
  }
  if (error?.message?.includes('Falta configurar Firebase')) return error
  return new Error('No pudimos conectar con el servicio. Inténtalo de nuevo.')
}

// Busca el perfil por usuario y verifica la contraseña bcrypt guardada en Auth/login.
export async function iniciarSesion({ usuario, contrasena }) {
  try {
    const base = requerirBaseDatos()
    const instantanea = await get(ref(base, `Auth/login/${claveDeUsuario(usuario)}`))
    if (!instantanea.exists()) throw new Error('USUARIO_O_CLAVE')
    const perfil = instantanea.val()
    const coincide = await bcrypt.compare(contrasena, perfil.contrasena)
    if (!coincide) throw new Error('USUARIO_O_CLAVE')
    if (perfil.estado !== 'activo') throw new Error('CUENTA_INACTIVA')
    return { nombre: perfil.nombre, rol: perfil.rol === 'admin' ? 'admin' : 'client', userId: perfil.userId, usuario: perfil.usuario, testing: perfil.testing === true }
  } catch (error) {
    if (error.message === 'USUARIO_O_CLAVE') throw new Error('Usuario o contraseña incorrectos.', { cause: error })
    if (error.message === 'CUENTA_INACTIVA') throw new Error('Esta cuenta está inactiva. Contacta al administrador.', { cause: error })
    if (error.message?.includes('Falta configurar Firebase')) throw error
    throw traducirError(error)
  }
}

// Crea un perfil y una credencial en una transacción, asignando siempre rol client.
export async function registrarCuenta({ nombre, usuario, contrasena }) {
  try {
    const base = requerirBaseDatos()
    const llave = claveDeUsuario(usuario)
    const hash = await bcrypt.hash(contrasena, 12)
    let perfilCreado = null
    let errorRegistro = 'USUARIO_EXISTE'
    const resultado = await runTransaction(ref(base, 'Auth'), (actual) => {
      const auth = actual || {}
      if (auth.testingReserved?.[llave]) { errorRegistro = 'USUARIO_RESERVADO_TESTING'; return undefined }
      const registro = auth.register || {}
      const usuarios = registro.users || {}
      const accesos = auth.login || {}
      if (usuarios[llave] || accesos[llave]) return undefined

      const idsUsados = new Set(Object.values(accesos).map((perfil) => perfil?.userId).filter(Boolean))
      const perfil = { nombre: nombre.trim(), rol: 'client', userId: crearIdUnico(idsUsados), usuario: usuario.trim(), estado: 'activo' }
      perfilCreado = perfil
      return {
        ...auth,
        register: { ...registro, users: { ...usuarios, [llave]: perfil } },
        login: { ...accesos, [llave]: { ...perfil, contrasena: hash } },
      }
    }, { applyLocally: false })
    if (!resultado.committed || !perfilCreado) throw new Error(errorRegistro)
    return perfilCreado
  } catch (error) {
    if (error.message === 'USUARIO_EXISTE') throw new Error('Ese nombre de usuario ya está registrado.', { cause: error })
    if (error.message === 'USUARIO_RESERVADO_TESTING') throw new Error('Este nombre de usuario está reservado para el entorno de pruebas.', { cause: error })
    if (error.message?.includes('Falta configurar Firebase')) throw error
    throw traducirError(error)
  }
}

// Cambia únicamente la credencial del usuario autenticado después de verificar su contraseña actual.
export async function cambiarContrasena({ usuario, contrasenaActual, nuevaContrasena }) {
  if (!usuario || !contrasenaActual || !nuevaContrasena) throw new Error('Completa los campos de contraseña.')
  if (nuevaContrasena.length < 8) throw new Error('La nueva contraseña debe tener al menos 8 caracteres.')
  if (new TextEncoder().encode(contrasenaActual).length > 72 || new TextEncoder().encode(nuevaContrasena).length > 72) {
    throw new Error('La contraseña supera el límite permitido por el cifrado.')
  }

  const base = requerirBaseDatos()
  const nodoCredencial = ref(base, `Auth/login/${claveDeUsuario(usuario)}`)
  let instantanea
  try {
    instantanea = await get(nodoCredencial)
  } catch (error) {
    throw traducirError(error)
  }
  const credencial = instantanea.val()
  if (!instantanea.exists() || !/^\$2[aby]\$/.test(credencial?.contrasena || '')) {
    throw new Error('No se encontró una credencial válida para esta cuenta.')
  }
  if (!await bcrypt.compare(contrasenaActual, credencial.contrasena)) {
    throw new Error('La contraseña actual no es correcta.')
  }
  if (await bcrypt.compare(nuevaContrasena, credencial.contrasena)) {
    throw new Error('La nueva contraseña debe ser diferente a la actual.')
  }

  const hashNuevo = await bcrypt.hash(nuevaContrasena, 12)
  let resultado
  try {
    resultado = await runTransaction(nodoCredencial, (valorActual) => {
      const valor = valorActual ?? credencial
      if (valor.contrasena !== credencial.contrasena) return undefined
      return { ...valor, contrasena: hashNuevo }
    }, { applyLocally: false })
  } catch (error) {
    throw traducirError(error)
  }
  if (!resultado.committed) throw new Error('La credencial cambió mientras se procesaba. Vuelve a intentarlo.')
}

// Permite al administrador asignar una contraseña nueva sin conocer la anterior.
export async function restablecerContrasenaCliente({ usuario, nuevaContrasena }) {
  if (!usuario || !nuevaContrasena) throw new Error('Escribe la nueva contraseña.')
  if (nuevaContrasena.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.')
  if (new TextEncoder().encode(nuevaContrasena).length > 72) throw new Error('La contraseña supera el límite permitido por el cifrado.')

  const base = requerirBaseDatos()
  const nodoCredencial = ref(base, `Auth/login/${claveDeUsuario(usuario)}`)
  const hashNuevo = await bcrypt.hash(nuevaContrasena, 12)
  let resultado
  try {
    resultado = await runTransaction(nodoCredencial, (valorActual) => {
      if (!valorActual || valorActual.rol !== 'client') return undefined
      return { ...valorActual, contrasena: hashNuevo }
    }, { applyLocally: false })
  } catch (error) {
    throw traducirError(error)
  }
  if (!resultado.committed) throw new Error('No se encontró la credencial de este cliente.')
}
