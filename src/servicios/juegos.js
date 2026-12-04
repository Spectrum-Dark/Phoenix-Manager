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

function rutaTelefonoRoblox(usuario, testing = false) {
  const clave = claveUsuario(usuario)
  const raiz = testing ? `App/Testing/Users/${clave}/Games` : `App/Users/${clave}`
  return `${raiz}/Roblox/Contact/phone`
}

export function observarTelefonoRoblox(usuario, alCambiar, alFallar, testing = false) {
  const base = requerirBaseDatos()
  return onValue(ref(base, rutaTelefonoRoblox(usuario, testing)), (snapshot) => {
    alCambiar(snapshot.val()?.phone || '')
  }, alFallar)
}

export function guardarTelefonoRoblox(usuario, telefono, testing = false) {
  const valor = String(telefono || '').trim()
  if (!valor) throw new Error('Escribe un número de contacto.')
  const base = requerirBaseDatos()
  return set(ref(base, rutaTelefonoRoblox(usuario, testing)), { phone: valor, updatedAt: Date.now() })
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
    tipoDato: datos?.accountType === 'qr' ? 'qr' : opcion.tipoDato,
    idJugador: datos?.idPlayer || (opcion.tipoDato === 'id' ? id : ''),
    usuarioRoblox: '',
    telefonoContacto: datos?.phone || '',
    creadoEn: datos?.createAt || 0,
    original: Object.fromEntries(Object.entries(datos || {}).filter(([campo]) => !['password', 'username'].includes(campo))),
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
    alLeerCache: (registros) => registros.map((registro) => {
      const limpio = { ...registro }
      delete limpio.contrasenaRoblox
      if (registro.original) limpio.original = Object.fromEntries(Object.entries(registro.original).filter(([campo]) => !['password', 'username'].includes(campo)))
      return ['cuenta', 'qr'].includes(registro.tipoDato) ? { ...limpio, cacheIncompleto: true } : limpio
    }),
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

function validarDatos({ juego, idJugador, tipoCuenta, telefonoContacto }) {
  const opcion = JUEGOS.find((item) => item.nombre === juego)
  if (!opcion) throw new Error('Selecciona un juego válido.')

  if (opcion.tipoDato === 'id') {
    const id = String(idJugador || '').trim()
    if (!/^\d+$/.test(id)) throw new Error(`Escribe un ID válido para ${opcion.nombre}.`)
    return { opcion, valor: { idPlayer: id, createAt: Date.now() }, id }
  }

  if (tipoCuenta === 'qr') {
    const telefono = String(telefonoContacto || '').trim()
    if (!telefono) throw new Error('Escribe un teléfono de contacto para el perfil QR.')
    return { opcion, valor: { accountType: 'qr', phone: telefono, createAt: Date.now() } }
  }
  return { opcion, valor: { accountType: 'account', createAt: Date.now() } }
}

// Agrega un ID o una cuenta al perfil de juego del usuario conectado.
export async function crearDatoJuego(usuario, datos, testing = false) {
  const base = requerirBaseDatos()
  const { opcion, valor, id } = validarDatos(datos)
  const usuarioKey = claveUsuario(usuario)
  const aislado = await cuentaEnTesting(base, usuarioKey, testing)
  const raiz = aislado ? `App/Testing/Users/${usuarioKey}/Games` : `App/Users/${usuarioKey}`
  const coleccion = ref(base, `${raiz}/${opcion.carpeta}/${opcion.coleccion}`)
  if (opcion.tipoDato === 'cuenta') {
    const existentes = (await get(coleccion)).val() || {}
    const duplicada = Object.values(existentes).some((cuenta) => valor.accountType === 'qr'
      ? cuenta?.accountType === 'qr' && cuenta?.phone === valor.phone
      : cuenta?.accountType !== 'qr' && (cuenta?.accountType === 'account' || cuenta?.username))
    if (duplicada) throw new Error(valor.accountType === 'qr' ? 'Ese teléfono ya está guardado en un perfil QR.' : 'Ya hay un perfil de cuenta Roblox guardado.')
  }
  const clave = opcion.tipoDato === 'id' ? id : push(coleccion).key
  const destino = ref(base, obtenerRutaRegistro(usuarioKey, opcion, clave, aislado))
  if ((await get(destino)).exists()) {
    throw new Error(opcion.tipoDato === 'id' ? 'Ese ID ya está guardado.' : 'Ese perfil ya está guardado.')
  }
  await set(destino, valor)
  return clave
}

// Edita un registro y lo mueve de nodo si cambia el juego o su identificador.
export async function actualizarDatoJuego(usuario, registro, datos, testing = false) {
  const base = requerirBaseDatos()
  const { opcion, valor, id } = validarDatos(datos)
  const usuarioKey = claveUsuario(usuario)
  const aislado = await cuentaEnTesting(base, usuarioKey, testing)
  const mismaColeccion = registro.carpetaJuego === opcion.carpeta && registro.coleccion === opcion.coleccion
  const raiz = aislado ? `App/Testing/Users/${usuarioKey}/Games` : `App/Users/${usuarioKey}`
  const coleccionNueva = ref(base, `${raiz}/${opcion.carpeta}/${opcion.coleccion}`)

  if (opcion.tipoDato === 'cuenta') {
    const existentes = (await get(coleccionNueva)).val() || {}
    const duplicada = Object.entries(existentes).some(([clave, cuenta]) => (
      (valor.accountType === 'qr'
        ? cuenta?.accountType === 'qr' && cuenta?.phone === valor.phone
        : cuenta?.accountType !== 'qr' && (cuenta?.accountType === 'account' || cuenta?.username)) && !(mismaColeccion && clave === registro.id)
    ))
    if (duplicada) throw new Error(valor.accountType === 'qr' ? 'Ese teléfono ya está guardado en otro perfil QR.' : 'Ya hay otro perfil de cuenta Roblox guardado.')
  }

  const claveNueva = opcion.tipoDato === 'id' ? id : mismaColeccion ? registro.id : push(coleccionNueva).key
  const rutaAnterior = obtenerRutaRegistro(usuarioKey, { carpeta: registro.carpetaJuego, coleccion: registro.coleccion }, registro.id, aislado)
  const rutaNueva = obtenerRutaRegistro(usuarioKey, opcion, claveNueva, aislado)
  const datosGuardados = { ...valor, createAt: registro.original.createAt || Date.now() }
  if (rutaAnterior !== rutaNueva && (await get(ref(base, rutaNueva))).exists()) {
    throw new Error(opcion.tipoDato === 'id' ? 'Ese ID ya está guardado.' : 'Ese perfil ya está guardado.')
  }
  if (rutaAnterior === rutaNueva) return set(ref(base, rutaNueva), datosGuardados)
  return update(ref(base), { [rutaAnterior]: null, [rutaNueva]: datosGuardados })
}

// Elimina solo el ID o la cuenta seleccionados del usuario conectado.
export async function eliminarDatoJuego(usuario, registro, testing = false) {
  const base = requerirBaseDatos()
  if (registro.tipoDato === 'telefono') return remove(ref(base, rutaTelefonoRoblox(usuario, testing)))
  const usuarioKey = claveUsuario(usuario)
  const aislado = await cuentaEnTesting(base, usuarioKey, testing)
  const ruta = obtenerRutaRegistro(usuarioKey, { carpeta: registro.carpetaJuego, coleccion: registro.coleccion }, registro.id, aislado)
  return remove(ref(base, ruta))
}
