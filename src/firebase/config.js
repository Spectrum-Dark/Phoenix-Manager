import { getApp, getApps, initializeApp } from 'firebase/app'
import { getDatabase } from 'firebase/database'

// Lee la configuración local sin colocar credenciales en el código fuente.
const configuracion = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

// Espera las variables requeridas antes de inicializar el SDK de Firebase.
const configuracionLista = Object.values(configuracion).every((valor) => typeof valor === 'string' && valor.trim())
const aplicacion = configuracionLista ? (getApps().length ? getApp() : initializeApp(configuracion)) : null
export const baseDatos = aplicacion ? getDatabase(aplicacion, configuracion.databaseURL) : null

// Devuelve un mensaje claro si la configuración local está incompleta.
export function requerirBaseDatos() {
  if (!baseDatos) throw new Error('Falta configurar Firebase. Revisa .env.local y reinicia la aplicación.')
  return baseDatos
}
