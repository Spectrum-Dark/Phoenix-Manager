import { get, onValue, push, ref, update } from 'firebase/database'
import { requerirBaseDatos } from '../firebase/config.js'
import { crearClaveCache, invalidarCache, observarArregloConCache } from './cacheLocal.js'
import { obtenerSolicitudesDeCliente } from './solicitudes.js'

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
    usarCacheInicial: false,
    observar: (publicar, fallar) => onValue(ref(base, 'Auth/register/users'), (instantanea) => {
      const datos = instantanea.val() || {}
      const clientes = Object.entries(datos)
        .map(([clave, perfil]) => ({ ...perfil, usuario: perfil.usuario || decodeURIComponent(clave.replaceAll('%2E', '.')) }))
        .filter((perfil) => perfil.rol === 'client' && perfil.testing !== true)
        .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'))
      publicar(clientes)
    }, fallar),
  })
}

// Lista las cuentas marcadas para el laboratorio; permanecen fuera del listado productivo.
export function observarClientesTesting(alCambiar, alFallar) {
  const base = requerirBaseDatos()
  let perfiles = {}
  let asignados = {}
  const publicar = () => {
    const lista = Object.entries(perfiles)
      .filter(([clave, perfil]) => perfil?.rol === 'client' && (perfil.testing === true || asignados[clave]))
      .map(([clave, perfil]) => ({ ...perfil, usuario: perfil.usuario || decodeURIComponent(clave.replaceAll('%2E', '.')) }))
      .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'))
    alCambiar(lista)
  }
  const detenerPerfiles = onValue(ref(base, 'Auth/register/users'), (snapshot) => { perfiles = snapshot.val() || {}; publicar() }, alFallar)
  const detenerAsignados = onValue(ref(base, 'App/Testing/Users'), (snapshot) => { asignados = snapshot.val() || {}; publicar() }, alFallar)
  return () => { detenerPerfiles(); detenerAsignados() }
}

// Incorpora un cliente una sola vez al espacio aislado y lo marca fuera de producción.
export async function incorporarClienteTesting(cliente) {
  const base = requerirBaseDatos()
  const usuario = String(cliente?.usuario || '').trim()
  if (!usuario) throw new Error('Selecciona un cliente válido.')
  const clave = crearClaveUsuario(usuario)
  const registro = ref(base, `App/Testing/Users/${clave}`)
  const existente = await get(registro)
  if (existente.exists()) throw new Error('Este cliente ya está incorporado en Testing.')
  const [cortesSnapshot, juegosSnapshot, solicitudes] = await Promise.all([
    get(ref(base, 'App/Dashboard/Daily')),
    get(ref(base, `App/Users/${clave}`)),
    obtenerSolicitudesDeCliente(usuario),
  ])
  const fechaAsignacion = Date.now()
  const cambios = {
    [`Auth/register/users/${clave}/testing`]: true,
    [`Auth/login/${clave}/testing`]: true,
    [`Auth/testingReserved/${clave}`]: true,
    [`App/Testing/Users/${clave}/cliente`]: { usuario, nombre: cliente.nombre || usuario, userId: cliente.userId || '', asignadoEn: fechaAsignacion },
  }
  // Copia el catálogo y el historial para que el usuario pruebe la app con su contexto.
  if (juegosSnapshot.exists()) cambios[`App/Testing/Users/${clave}/Games`] = juegosSnapshot.val()
  const solicitudesDePrueba = Object.fromEntries(solicitudes.map((solicitud) => [solicitud.id, {
    clientId: solicitud.clienteId || cliente.userId || '',
    name: solicitud.clienteNombre || cliente.nombre || usuario,
    user: usuario,
    status: solicitud.estado,
    game: solicitud.juego,
    createAt: solicitud.creadaEn,
    confirmedAt: solicitud.confirmadaEn || 0,
    paymethod: solicitud.metodoPago || '',
    payaccount: solicitud.cuentaPago || '',
    nio: solicitud.montoCordobas,
    usd: solicitud.montoDolares,
    ids: solicitud.destinos.map((destino) => ({
      ...destino,
      idPlayer: destino.idJugador,
      NIO: destino.montoCordobas,
      USD: destino.montoDolares,
      ...(destino.tipoCuenta ? { accountType: destino.tipoCuenta } : {}),
      ...(destino.tipoRecarga ? { rechargeType: destino.tipoRecarga } : {}),
      ...(destino.nivelesPase ? { passLevels: destino.nivelesPase } : {}),
      ...(destino.usuarioRoblox ? { username: destino.usuarioRoblox } : {}),
      ...(destino.contrasenaRoblox ? { password: destino.contrasenaRoblox } : {}),
    })),
  }]))
  if (Object.keys(solicitudesDePrueba).length) cambios[`App/Testing/Users/${clave}/Requests`] = solicitudesDePrueba
  // Quita ventas anteriores del cliente de los cortes financieros históricos.
  Object.entries(cortesSnapshot.val() || {}).forEach(([fecha, corte]) => {
    const ventas = Object.fromEntries(Object.entries(corte.sales || {}).filter(([, venta]) => String(venta.customerUser || '').trim().toLocaleLowerCase() !== usuario.toLocaleLowerCase()))
    if (Object.keys(ventas).length === Object.keys(corte.sales || {}).length) return
    const filas = Object.values(ventas)
    const costoConocido = filas.filter((venta) => venta.costConfigured)
    cambios[`App/Dashboard/Daily/${fecha}`] = {
      ...corte,
      sales: ventas,
      salesNIO: Number(filas.reduce((sum, venta) => sum + (Number(venta.saleNIO) || 0), 0).toFixed(2)),
      costNIO: Number(costoConocido.reduce((sum, venta) => sum + (Number(venta.costNIO) || 0), 0).toFixed(2)),
      knownProfitNIO: Number(costoConocido.reduce((sum, venta) => sum + (Number(venta.profitNIO) || 0), 0).toFixed(2)),
      approvedCount: filas.length,
      costPendingCount: filas.length - costoConocido.length,
      updatedAt: Date.now(),
    }
  })
  await update(ref(base), cambios)
  invalidarCache(crearClaveCache('clientes', 'admin'))
  invalidarCache(crearClaveCache('solicitudes', 'admin'))
  invalidarCache(crearClaveCache('solicitudes-activos', 'admin'))
  return usuario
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

// Anonimiza ventas aprobadas y elimina el resto de datos operativos del cliente.
function crearRegistroFinancieroAnonimo(solicitud) {
  return {
    clientId: '',
    deletedClient: true,
    name: 'Cliente eliminado',
    user: '',
    status: 'Completado',
    createAt: solicitud.creadaEn,
    confirmedAt: solicitud.confirmadaEn || solicitud.creadaEn,
    game: solicitud.juego,
    ids: solicitud.destinos.map((destino) => ({
      NIO: destino.montoCordobas,
      USD: destino.montoDolares,
      ...(destino.tipoRecarga ? { rechargeType: destino.tipoRecarga } : {}),
      ...(destino.nivelesPase?.length ? { passLevels: destino.nivelesPase } : {}),
    })),
    nio: solicitud.montoCordobas,
    usd: solicitud.montoDolares,
  }
}

// Elimina perfil, credenciales, juegos y solicitudes; conserva solo las ventas aprobadas anonimizadas.
export async function eliminarCliente(usuario) {
  const base = requerirBaseDatos()
  const clave = crearClaveUsuario(usuario)
  const solicitudes = await obtenerSolicitudesDeCliente(usuario)
  const cambios = {
    [`Auth/register/users/${clave}`]: null,
    [`Auth/login/${clave}`]: null,
    [`App/Users/${clave}`]: null,
    [`Service/Users/${clave}`]: null,
    [`App/Service/Users/${clave}`]: null,
    [`App/Backup/Users/${clave}`]: null,
  }
  solicitudes.forEach((solicitud) => {
    solicitud.origenes.forEach((ruta) => {
      if (['Service/Users/', 'App/Service/Users/', 'App/Backup/Users/'].some((prefijo) => ruta.startsWith(`${prefijo}${clave}/`))) return
      cambios[ruta] = null
    })
    if (solicitud.estado !== 'Completado') return
    const rutaArchivo = `Recargas/${push(ref(base, 'Recargas')).key}`
    cambios[rutaArchivo] = crearRegistroFinancieroAnonimo(solicitud)
  })
  await update(ref(base), cambios)
  invalidarCache(crearClaveCache('clientes', 'admin'))
  invalidarCache(crearClaveCache('solicitudes', 'admin'))
  invalidarCache(crearClaveCache('solicitudes-activos', 'admin'))
}
