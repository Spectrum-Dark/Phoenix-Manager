import { get, onValue, push, ref, remove, set, update } from 'firebase/database'
import { requerirBaseDatos } from '../firebase/config.js'
import { crearClaveCache, observarArregloConCache } from './cacheLocal.js'

// Nodos y formularios de los juegos disponibles para la cuenta en sesión.
export const JUEGOS = [
  { nombre: 'Free Fire', carpeta: 'Freefire', coleccion: 'Ids', tipoDato: 'id' },
  { nombre: 'Roblox', carpeta: 'Roblox', coleccion: 'Accounts', tipoDato: 'cuenta' },
  { nombre: 'Blood Strike', carpeta: 'BloodStrike', coleccion: 'Ids', tipoDato: 'id' },
]

function claveUsuario(usuario) {
  return encodeURIComponent(usuario.trim().toLowerCase()).replaceAll('.', '%2E')
}

// Convierte IDs y cuentas guardadas en el formato que consume la vista.
function leerRegistrosDeJuego(carpeta, datosJuego) {
  const opcion = JUEGOS.find((juego) => juego.carpeta.toLowerCase() === carpeta.toLowerCase())
  if (!opcion) return []
  const datosGuardados = datosJuego?.[opcion.coleccion] || {}
  return Object.entries(datosGuardados).map(([id, datos]) => ({
    id,
    juego: opcion.nombre,
    carpetaJuego: carpeta,
    coleccion: opcion.coleccion,
    tipoDato: opcion.tipoDato,
    idJugador: datos?.idPlayer || (opcion.tipoDato === 'id' ? id : ''),
    usuarioRoblox: datos?.username || '',
    contrasenaRoblox: datos?.password || '',
    creadoEn: datos?.createAt || 0,
    original: datos,
  }))
}

// Escucha únicamente App/Users/{usuario} para no mezclar datos de otras cuentas.
export function observarJuegos(usuario, alCambiar, alFallar, rol = 'client') {
  const base = requerirBaseDatos()
  const ruta = `App/Users/${claveUsuario(usuario)}`
  return observarArregloConCache({
    clave: crearClaveCache('juegos', rol, usuario),
    alCambiar,
    alFallar,
    alLeerCache: (registros) => registros.map((registro) => registro.tipoDato === 'cuenta'
      ? { ...registro, cacheIncompleto: true }
      : registro),
    observar: (publicar, fallar) => onValue(ref(base, ruta), (instantanea) => {
      const juegos = instantanea.val() || {}
      const registros = Object.entries(juegos).flatMap(([carpeta, datosJuego]) => (
        leerRegistrosDeJuego(carpeta, datosJuego)
      )).sort((a, b) => b.creadoEn - a.creadoEn)
      publicar(registros)
    }, fallar),
  })
}

function obtenerRutaRegistro(usuarioKey, opcion, id) {
  return `App/Users/${usuarioKey}/${opcion.carpeta}/${opcion.coleccion}/${id}`
}

function validarDatos({ juego, idJugador, usuarioRoblox, contrasenaRoblox }) {
  const opcion = JUEGOS.find((item) => item.nombre === juego)
  if (!opcion) throw new Error('Selecciona un juego válido.')

  if (opcion.tipoDato === 'id') {
    const id = String(idJugador || '').trim()
    if (!/^\d+$/.test(id)) throw new Error(`Escribe un ID válido para ${opcion.nombre}.`)
    return { opcion, valor: { idPlayer: id, createAt: Date.now() }, id }
  }

  const nombreUsuario = String(usuarioRoblox || '').trim()
  const contrasena = String(contrasenaRoblox || '')
  if (!nombreUsuario || !contrasena) throw new Error('Escribe el usuario y la contraseña de Roblox.')
  return { opcion, valor: { username: nombreUsuario, password: contrasena, createAt: Date.now() }, nombreUsuario }
}

// Agrega un ID o una cuenta al perfil de juego del usuario conectado.
export async function crearDatoJuego(usuario, datos) {
  const base = requerirBaseDatos()
  const { opcion, valor, id, nombreUsuario } = validarDatos(datos)
  const usuarioKey = claveUsuario(usuario)
  const coleccion = ref(base, `App/Users/${usuarioKey}/${opcion.carpeta}/${opcion.coleccion}`)
  if (opcion.tipoDato === 'cuenta') {
    const existentes = (await get(coleccion)).val() || {}
    const duplicada = Object.values(existentes).some((cuenta) => cuenta?.username?.toLowerCase() === nombreUsuario.toLowerCase())
    if (duplicada) throw new Error(`La cuenta ${nombreUsuario} ya está registrada.`)
  }
  const clave = opcion.tipoDato === 'id' ? id : push(coleccion).key
  const destino = ref(base, obtenerRutaRegistro(usuarioKey, opcion, clave))
  if ((await get(destino)).exists()) {
    throw new Error(opcion.tipoDato === 'id' ? 'Ese ID ya está guardado.' : `La cuenta ${nombreUsuario} ya está registrada.`)
  }
  await set(destino, valor)
  return clave
}

// Edita un registro y lo mueve de nodo si cambia el juego o su identificador.
export async function actualizarDatoJuego(usuario, registro, datos) {
  const base = requerirBaseDatos()
  const { opcion, valor, id, nombreUsuario } = validarDatos(datos)
  const usuarioKey = claveUsuario(usuario)
  const mismaColeccion = registro.carpetaJuego === opcion.carpeta && registro.coleccion === opcion.coleccion
  const coleccionNueva = ref(base, `App/Users/${usuarioKey}/${opcion.carpeta}/${opcion.coleccion}`)

  if (opcion.tipoDato === 'cuenta') {
    const existentes = (await get(coleccionNueva)).val() || {}
    const duplicada = Object.entries(existentes).some(([clave, cuenta]) => (
      cuenta?.username?.toLowerCase() === nombreUsuario.toLowerCase() && !(mismaColeccion && clave === registro.id)
    ))
    if (duplicada) throw new Error(`La cuenta ${nombreUsuario} ya está registrada.`)
  }

  const claveNueva = opcion.tipoDato === 'id' ? id : mismaColeccion ? registro.id : push(coleccionNueva).key
  const rutaAnterior = obtenerRutaRegistro(usuarioKey, { carpeta: registro.carpetaJuego, coleccion: registro.coleccion }, registro.id)
  const rutaNueva = obtenerRutaRegistro(usuarioKey, opcion, claveNueva)
  const datosGuardados = { ...valor, createAt: registro.original.createAt || Date.now() }
  if (rutaAnterior !== rutaNueva && (await get(ref(base, rutaNueva))).exists()) {
    throw new Error(opcion.tipoDato === 'id' ? 'Ese ID ya está guardado.' : `La cuenta ${nombreUsuario} ya está registrada.`)
  }
  if (rutaAnterior === rutaNueva) return set(ref(base, rutaNueva), datosGuardados)
  return update(ref(base), { [rutaAnterior]: null, [rutaNueva]: datosGuardados })
}

// Elimina solo el ID o la cuenta seleccionados del usuario conectado.
export function eliminarDatoJuego(usuario, registro) {
  const ruta = obtenerRutaRegistro(claveUsuario(usuario), { carpeta: registro.carpetaJuego, coleccion: registro.coleccion }, registro.id)
  return remove(ref(requerirBaseDatos(), ruta))
}
