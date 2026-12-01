import { get, push, ref, update } from 'firebase/database'
import { requerirBaseDatos } from '../firebase/config.js'

// Convierte el usuario al formato de clave que ya usan Juegos y el panel admin.
function claveUsuario(usuario) {
  return encodeURIComponent(String(usuario || '').trim().toLowerCase()).replaceAll('.', '%2E')
}

// Guarda una copia operativa y otra de respaldo en una sola actualización RTDB.
export async function crearSolicitud(usuario, solicitud) {
  const base = requerirBaseDatos()
  const clave = claveUsuario(usuario.usuario)
  const estaEnTesting = usuario.testing === true || (await get(ref(base, `Auth/login/${clave}/testing`))).val() === true
  const juegoClave = { 'Free Fire': 'FreeFire', Roblox: 'Roblox', 'Blood Strike': 'BloodStrike' }[solicitud.juego]
  if (!juegoClave) throw new Error('Selecciona un juego válido.')
  const nodo = ref(base, estaEnTesting
    ? `App/Testing/Users/${clave}/Requests`
    : `Service/Users/${clave}/${juegoClave}/Data`)
  const solicitudId = push(nodo).key
  const marcaTiempo = Date.now()
  const registro = {
    clientId: usuario.userId || '',
    name: usuario.nombre || usuario.usuario,
    user: usuario.usuario,
    status: 'En espera',
    paymethod: solicitud.metodoPago,
    payaccount: solicitud.cuentaPago,
    createAt: marcaTiempo,
    game: solicitud.juego,
    ids: solicitud.destinos.map((destino) => ({
      idPlayer: destino.identificador,
      NIO: destino.cordobas,
      USD: Number((destino.cordobas / 50).toFixed(2)),
      ...(destino.tipoCuenta ? { accountType: destino.tipoCuenta } : {}),
      ...(destino.tipoRecarga ? { rechargeType: destino.tipoRecarga } : {}),
      ...(destino.nivelesPase ? { passLevels: destino.nivelesPase } : {}),
      ...(destino.usuarioRoblox ? { username: destino.usuarioRoblox } : {}),
      ...(destino.contrasenaRoblox ? { password: destino.contrasenaRoblox } : {}),
      ...(destino.telefono ? { phone: destino.telefono } : {}),
    })),
    nio: solicitud.totalCordobas,
    usd: Number((solicitud.totalCordobas / 50).toFixed(2)),
    ...(solicitud.telefono ? { contactPhone: solicitud.telefono } : {}),
  }
  const rutaServicio = `App/Service/Users/${clave}/${juegoClave}/Data/${solicitudId}`
  const rutaRespaldo = `App/Backup/Users/${clave}/Data/${solicitudId}`
  if (estaEnTesting) {
    await update(ref(base), { [`App/Testing/Users/${clave}/Requests/${solicitudId}`]: registro })
    return solicitudId
  }
  await update(ref(base), { [rutaServicio]: registro, [rutaRespaldo]: registro })
  return solicitudId
}
