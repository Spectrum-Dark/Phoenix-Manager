import { get, onValue, ref, update } from 'firebase/database'
import { requerirBaseDatos } from '../firebase/config.js'
import { crearClaveCache, observarArregloConCache } from './cacheLocal.js'

// Estados y conversión compartidos por la vista administrativa.
export const ESTADOS_SOLICITUD = ['En espera', 'Confirmada', 'Rechazada']
export const CORDOBAS_POR_DOLAR = 50

// Convierte una clave Firebase de usuario al texto visible si no hay alias guardado.
function decodificarUsuario(clave) {
  try { return decodeURIComponent(clave.replaceAll('%2E', '.')) } catch { return clave }
}

function crearClaveUsuario(usuario) {
  return encodeURIComponent(String(usuario || '').trim().toLowerCase()).replaceAll('.', '%2E')
}

// Normaliza nombres de carpetas de juego como FreeFire para mostrarlos en español.
function nombreJuego(clave, valor) {
  if (valor) return valor
  const nombres = { FreeFire: 'Free Fire', BloodStrike: 'Blood Strike', Roblox: 'Roblox' }
  return nombres[clave] || clave
}

// Interpreta un registro y conserva cada ubicación real para sincronizar el estado.
function normalizarSolicitud({ id, usuarioClave, juegoClave, datos, ruta }) {
  const ids = Array.isArray(datos?.ids) ? datos.ids : Object.values(datos?.ids || {})
  const montoCordobas = Number(datos?.nio ?? datos?.montoCordobas) || 0
  const idsGuardados = ids.filter(Boolean).map((item) => ({
    ...item,
    idJugador: String(item.idPlayer ?? item.idJugador ?? item.username ?? item.usuario ?? '').trim(),
    montoCordobas: Number(item.NIO ?? item.nio ?? item.montoCordobas) || 0,
    montoDolares: Number(item.USD ?? item.usd ?? item.montoDolares) || 0,
    tipoRecarga: item.rechargeType ?? item.tipoRecarga ?? '',
    nivelesPase: Array.isArray(item.passLevels ?? item.nivelesPase) ? (item.passLevels ?? item.nivelesPase).map(Number) : [],
  }))
  // Admite solicitudes antiguas que guardaban el ID en un solo campo de texto.
  const idsAnteriores = String(datos?.idJugador ?? '').split(',').map((valor) => valor.trim()).filter(Boolean)
  const destinos = idsGuardados.length ? idsGuardados : idsAnteriores.map((idJugador) => ({
    idJugador,
    montoCordobas: idsAnteriores.length === 1 ? montoCordobas : 0,
    montoDolares: idsAnteriores.length === 1 ? Number(datos?.usd ?? datos?.montoDolares) || Number((montoCordobas / CORDOBAS_POR_DOLAR).toFixed(2)) : 0,
  }))
  const usuario = String(datos?.user ?? datos?.clienteUsuario ?? decodificarUsuario(usuarioClave))
  const juego = nombreJuego(juegoClave, datos?.game ?? datos?.juego)
  return {
    ...datos,
    id,
    clienteId: datos?.clientId ?? datos?.clienteId ?? '',
    clienteNombre: datos?.name ?? datos?.clienteNombre ?? 'Cliente sin nombre',
    clienteUsuario: usuario,
    juego,
    destinos,
    idsJugadores: destinos.map((item) => item.idJugador).filter(Boolean),
    idJugador: destinos.map((item) => item.idJugador).filter(Boolean).join(', '),
    montoCordobas: montoCordobas || destinos.reduce((suma, item) => suma + item.montoCordobas, 0),
    montoDolares: Number(datos?.usd ?? datos?.montoDolares) || Number((montoCordobas / CORDOBAS_POR_DOLAR).toFixed(2)),
    metodoPago: datos?.paymethod ?? datos?.metodoPago ?? '',
    cuentaPago: datos?.payaccount ?? datos?.cuentaPago ?? '',
    clienteEliminado: datos?.deletedClient === true,
    estado: datos?.status ?? datos?.estado ?? 'En espera',
    creadaEn: Number(datos?.createAt ?? datos?.creadaEn) || 0,
    confirmadaEn: Number(datos?.confirmedAt ?? datos?.confirmadaEn) || 0,
    origenes: [ruta],
  }
}

// Lee registros anidados bajo Usuario/Juego/Data, como Service/Users.
function leerSolicitudesDeServicio(usuarios, prefijo) {
  return Object.entries(usuarios || {}).flatMap(([usuarioClave, juegos]) => (
    Object.entries(juegos || {}).flatMap(([juegoClave, nodoJuego]) => {
      const datos = nodoJuego?.Data
      if (!datos || typeof datos !== 'object') return []
      return Object.entries(datos).map(([id, solicitud]) => normalizarSolicitud({
        id, usuarioClave, juegoClave, datos: solicitud,
        ruta: `${prefijo}/${usuarioClave}/${juegoClave}/Data/${id}`,
      }))
    })
  ))
}

// Lee copias de respaldo que se guardan bajo Backup/Users/usuario/Data.
function leerSolicitudesDeRespaldo(usuarios) {
  return Object.entries(usuarios || {}).flatMap(([usuarioClave, usuarioDatos]) => {
    const datos = usuarioDatos?.Data
    if (!datos || typeof datos !== 'object') return []
    const registros = datos.clientId || datos.clientId === '' ? [['latest', datos]] : Object.entries(datos)
    return registros.map(([id, solicitud]) => normalizarSolicitud({
      id, usuarioClave, juegoClave: solicitud?.game ?? 'FreeFire', datos: solicitud,
      ruta: `App/Backup/Users/${usuarioClave}/Data/${id}`,
    }))
  })
}

// Lee solicitudes antiguas almacenadas directamente en Recargas.
function leerSolicitudesAntiguas(registros) {
  return Object.entries(registros || {}).map(([id, solicitud]) => normalizarSolicitud({
    id,
    usuarioClave: solicitud?.clienteUsuario ?? 'cliente',
    juegoClave: solicitud?.juego ?? 'FreeFire',
    datos: solicitud,
    ruta: `Recargas/${id}`,
  }))
}

// Unifica el nodo de servicio y su backup sin duplicar la misma solicitud.
function combinarSolicitudes(grupos) {
  const combinadas = new Map()
  grupos.flat().forEach((solicitud) => {
    const clave = `${solicitud.clienteUsuario.toLocaleLowerCase()}::${solicitud.id}`
    const anterior = combinadas.get(clave)
    combinadas.set(clave, anterior
      ? { ...anterior, ...solicitud, origenes: [...new Set([...anterior.origenes, ...solicitud.origenes])] }
      : solicitud)
  })
  return [...combinadas.values()].sort((a, b) => b.creadaEn - a.creadaEn || b.id.localeCompare(a.id))
}

// Escucha las estructuras actuales y heredadas para conservar el historial previo.
function observarSolicitudesAdmin(alCambiar, alFallar, soloClientesActivos = false) {
  const base = requerirBaseDatos()
  const datos = { servicio: [], servicioAnterior: [], respaldo: [], antiguas: [] }
  if (soloClientesActivos) datos.clientes = {}
  const esperado = Object.keys(datos).length
  return observarArregloConCache({
    clave: crearClaveCache(soloClientesActivos ? 'solicitudes-activos' : 'solicitudes', 'admin'),
    alCambiar,
    alFallar,
    usarCacheInicial: !soloClientesActivos,
    observar: (publicar, fallar) => {
      const recibidos = new Set()
      const publicarSiCompleto = (fuente) => {
        recibidos.add(fuente)
        if (recibidos.size !== esperado) return
        const solicitudes = combinarSolicitudes([datos.servicio, datos.servicioAnterior, datos.respaldo, datos.antiguas])
        if (!soloClientesActivos) {
          publicar(solicitudes)
          return
        }
        const usuariosActivos = new Set(Object.entries(datos.clientes || {})
          .filter(([, perfil]) => perfil?.rol === 'client' && perfil?.estado === 'activo')
          .map(([clave, perfil]) => String(perfil.usuario || decodificarUsuario(clave)).trim().toLocaleLowerCase()))
        publicar(solicitudes.filter((solicitud) => usuariosActivos.has(String(solicitud.clienteUsuario).trim().toLocaleLowerCase())))
      }
      const detener = [
        onValue(ref(base, 'Service/Users'), (snapshot) => { datos.servicio = leerSolicitudesDeServicio(snapshot.val(), 'Service/Users'); publicarSiCompleto('servicio') }, fallar),
        onValue(ref(base, 'App/Service/Users'), (snapshot) => { datos.servicioAnterior = leerSolicitudesDeServicio(snapshot.val(), 'App/Service/Users'); publicarSiCompleto('servicioAnterior') }, fallar),
        onValue(ref(base, 'App/Backup/Users'), (snapshot) => { datos.respaldo = leerSolicitudesDeRespaldo(snapshot.val()); publicarSiCompleto('respaldo') }, fallar),
        onValue(ref(base, 'Recargas'), (snapshot) => { datos.antiguas = leerSolicitudesAntiguas(snapshot.val()); publicarSiCompleto('antiguas') }, fallar),
      ]
      if (soloClientesActivos) detener.push(onValue(ref(base, 'Auth/register/users'), (snapshot) => {
        datos.clientes = snapshot.val() || {}
        publicarSiCompleto('clientes')
      }, fallar))
      return () => detener.forEach((parar) => parar())
    },
  })
}

// Observa todas las solicitudes para informes que conservan el historial financiero completo.
export function observarSolicitudes(alCambiar, alFallar) {
  return observarSolicitudesAdmin(alCambiar, alFallar)
}

// Oculta las solicitudes de clientes inactivos; se muestran de nuevo al reactivar su cuenta.
export function observarSolicitudesClientesActivos(alCambiar, alFallar) {
  return observarSolicitudesAdmin(alCambiar, alFallar, true)
}

// Reúne las copias de un cliente antes de eliminar sus datos personales y operativos.
export async function obtenerSolicitudesDeCliente(usuario) {
  const base = requerirBaseDatos()
  const clave = crearClaveUsuario(usuario)
  const rutas = [
    `Service/Users/${clave}`,
    `App/Service/Users/${clave}`,
    `App/Backup/Users/${clave}`,
    'Recargas',
  ]
  const instantaneas = await Promise.all(rutas.map((ruta) => get(ref(base, ruta))))
  const [servicio, servicioAnterior, respaldo, antiguas] = instantaneas
  const solicitudes = combinarSolicitudes([
    leerSolicitudesDeServicio({ [clave]: servicio.val() }, 'Service/Users'),
    leerSolicitudesDeServicio({ [clave]: servicioAnterior.val() }, 'App/Service/Users'),
    leerSolicitudesDeRespaldo({ [clave]: respaldo.val() }),
    leerSolicitudesAntiguas(antiguas.val()),
  ])
  const usuarioNormalizado = String(usuario || '').trim().toLocaleLowerCase()
  return solicitudes.filter((solicitud) => String(solicitud.clienteUsuario).trim().toLocaleLowerCase() === usuarioNormalizado)
}

// Observa solo las rutas del usuario conectado para su historial personal.
export function observarSolicitudesCliente(usuario, alCambiar, alFallar) {
  const base = requerirBaseDatos()
  const usuarioClave = encodeURIComponent(String(usuario || '').trim().toLowerCase()).replaceAll('.', '%2E')
  const datos = { servicio: [], servicioAnterior: [], respaldo: [] }
  const esperado = Object.keys(datos).length
  return observarArregloConCache({
    clave: crearClaveCache('solicitudes', 'client', usuario),
    alCambiar,
    alFallar,
    observar: (publicar, fallar) => {
      const recibidos = new Set()
      const publicarSiCompleto = (fuente) => {
        recibidos.add(fuente)
        if (recibidos.size === esperado) publicar(combinarSolicitudes(Object.values(datos)))
      }
      const detener = [
        onValue(ref(base, `Service/Users/${usuarioClave}`), (snapshot) => {
          datos.servicio = leerSolicitudesDeServicio({ [usuarioClave]: snapshot.val() }, 'Service/Users')
          publicarSiCompleto('servicio')
        }, fallar),
        onValue(ref(base, `App/Service/Users/${usuarioClave}`), (snapshot) => {
          datos.servicioAnterior = leerSolicitudesDeServicio({ [usuarioClave]: snapshot.val() }, 'App/Service/Users')
          publicarSiCompleto('servicioAnterior')
        }, fallar),
        onValue(ref(base, `App/Backup/Users/${usuarioClave}`), (snapshot) => {
          datos.respaldo = leerSolicitudesDeRespaldo({ [usuarioClave]: snapshot.val() })
          publicarSiCompleto('respaldo')
        }, fallar),
      ]
      return () => detener.forEach((parar) => parar())
    },
  })
}

// Actualiza el estado en cada copia para que servicio y backup no se desincronicen.
export function actualizarEstadoSolicitud(solicitud, estado) {
  if (!ESTADOS_SOLICITUD.includes(estado)) throw new Error('El estado seleccionado no es válido.')
  if (!solicitud?.origenes?.length) throw new Error('No se encontró la ubicación de esta solicitud.')
  const marcaConfirmacion = estado === 'Confirmada' ? Date.now() : null
  const cambios = Object.fromEntries(solicitud.origenes.flatMap((ruta) => {
    const prefijo = ruta.startsWith('Recargas/') ? 'estado' : 'status'
    return [
      [`${ruta}/${prefijo}`, estado],
      [`${ruta}/confirmedAt`, marcaConfirmacion],
    ]
  }))
  return update(ref(requerirBaseDatos()), cambios)
}
