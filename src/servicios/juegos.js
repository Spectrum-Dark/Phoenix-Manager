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

async function cuentaEnTesting(base, usuarioKey, testing) {
  if (testing) return true
  return (await get(ref(base, `Auth/login/${usuarioKey}/testing`))).val() === true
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
export function observarJuegos(usuario, alCambiar, alFallar, rol = 'client', testing = false, marcadorResuelto = false) {
  const base = requerirBaseDatos()
  if (!testing && !marcadorResuelto) {
    const usuarioKey = claveUsuario(usuario)
    let cancelado = false
    let detener = () => {}
    get(ref(base, `Auth/login/${usuarioKey}/testing`)).then((snapshot) => {
      if (cancelado) return
      detener = observarJuegos(usuario, alCambiar, alFallar, rol, snapshot.val() === true, true)
    }).catch(alFallar)
    return () => { cancelado = true; detener() }
  }
  const ruta = testing ? `App/Testing/Users/${claveUsuario(usuario)}/Games` : `App/Users/${claveUsuario(usuario)}`
  return observarArregloConCache({
    clave: crearClaveCache(testing ? 'juegos-testing' : 'juegos', rol, usuario),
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

function obtenerRutaRegistro(usuarioKey, opcion, id, testing = false) {
  const raiz = testing ? `App/Testing/Users/${usuarioKey}/Games` : `App/Users/${usuarioKey}`
  return `${raiz}/${opcion.carpeta}/${opcion.coleccion}/${id}`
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
export async function crearDatoJuego(usuario, datos, testing = false) {
  const base = requerirBaseDatos()
  const { opcion, valor, id, nombreUsuario } = validarDatos(datos)
  const usuarioKey = claveUsuario(usuario)
  const aislado = await cuentaEnTesting(base, usuarioKey, testing)
  const raiz = aislado ? `App/Testing/Users/${usuarioKey}/Games` : `App/Users/${usuarioKey}`
  const coleccion = ref(base, `${raiz}/${opcion.carpeta}/${opcion.coleccion}`)
  if (opcion.tipoDato === 'cuenta') {
    const existentes = (await get(coleccion)).val() || {}
    const duplicada = Object.values(existentes).some((cuenta) => cuenta?.username?.toLowerCase() === nombreUsuario.toLowerCase())
    if (duplicada) throw new Error(`La cuenta ${nombreUsuario} ya está registrada.`)
  }
  const clave = opcion.tipoDato === 'id' ? id : push(coleccion).key
  const destino = ref(base, obtenerRutaRegistro(usuarioKey, opcion, clave, aislado))
  if ((await get(destino)).exists()) {
    throw new Error(opcion.tipoDato === 'id' ? 'Ese ID ya está guardado.' : `La cuenta ${nombreUsuario} ya está registrada.`)
  }
  await set(destino, valor)
  return clave
}

// Edita un registro y lo mueve de nodo si cambia el juego o su identificador.
export async function actualizarDatoJuego(usuario, registro, datos, testing = false) {
  const base = requerirBaseDatos()
  const { opcion, valor, id, nombreUsuario } = validarDatos(datos)
  const usuarioKey = claveUsuario(usuario)
  const aislado = await cuentaEnTesting(base, usuarioKey, testing)
  const mismaColeccion = registro.carpetaJuego === opcion.carpeta && registro.coleccion === opcion.coleccion
  const raiz = aislado ? `App/Testing/Users/${usuarioKey}/Games` : `App/Users/${usuarioKey}`
  const coleccionNueva = ref(base, `${raiz}/${opcion.carpeta}/${opcion.coleccion}`)

  if (opcion.tipoDato === 'cuenta') {
    const existentes = (await get(coleccionNueva)).val() || {}
    const duplicada = Object.entries(existentes).some(([clave, cuenta]) => (
      cuenta?.username?.toLowerCase() === nombreUsuario.toLowerCase() && !(mismaColeccion && clave === registro.id)
    ))
    if (duplicada) throw new Error(`La cuenta ${nombreUsuario} ya está registrada.`)
  }

  const claveNueva = opcion.tipoDato === 'id' ? id : mismaColeccion ? registro.id : push(coleccionNueva).key
  const rutaAnterior = obtenerRutaRegistro(usuarioKey, { carpeta: registro.carpetaJuego, coleccion: registro.coleccion }, registro.id, aislado)
  const rutaNueva = obtenerRutaRegistro(usuarioKey, opcion, claveNueva, aislado)
  const datosGuardados = { ...valor, createAt: registro.original.createAt || Date.now() }
  if (rutaAnterior !== rutaNueva && (await get(ref(base, rutaNueva))).exists()) {
    throw new Error(opcion.tipoDato === 'id' ? 'Ese ID ya está guardado.' : `La cuenta ${nombreUsuario} ya está registrada.`)
  }
  if (rutaAnterior === rutaNueva) return set(ref(base, rutaNueva), datosGuardados)
  return update(ref(base), { [rutaAnterior]: null, [rutaNueva]: datosGuardados })
}

// Elimina solo el ID o la cuenta seleccionados del usuario conectado.
export async function eliminarDatoJuego(usuario, registro, testing = false) {
  const base = requerirBaseDatos()
  const usuarioKey = claveUsuario(usuario)
  const aislado = await cuentaEnTesting(base, usuarioKey, testing)
  const ruta = obtenerRutaRegistro(usuarioKey, { carpeta: registro.carpetaJuego, coleccion: registro.coleccion }, registro.id, aislado)
  return remove(ref(base, ruta))
}
