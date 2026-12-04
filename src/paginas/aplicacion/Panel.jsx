import { useEffect, useRef, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { sileo } from 'sileo'
import { ChartNoAxesCombined, ClipboardList, History, Settings2, Sparkles } from 'lucide-react'
import { useAuth } from '../../contexto/useAuth.js'
import NavegacionInferior from '../../componentes/aplicacion/NavegacionInferior.jsx'
import CabeceraMovil from '../../componentes/aplicacion/CabeceraMovil.jsx'
import RotuloModulo from '../../componentes/aplicacion/RotuloModulo.jsx'
import DialogoConfirmacion from '../../componentes/aplicacion/DialogoConfirmacion.jsx'
import Clientes from './Clientes.jsx'
import Juegos from './Juegos.jsx'
import Solicitudes from './Solicitudes.jsx'
import SolicitudCliente from './SolicitudCliente.jsx'
import Movimientos from './Movimientos.jsx'
import Dashboard from './Dashboard.jsx'
import DashboardCliente from './DashboardCliente.jsx'
import Perfil from './Perfil.jsx'
import Testing from './Testing.jsx'
import Soporte from './Soporte.jsx'
import { observarSolicitudesCliente } from '../../servicios/solicitudes.js'

// Vista inicial para secciones cuya información llegará en iteraciones siguientes.
function VistaEnPreparacion({ titulo }) {
  const iconos = { Solicitudes: ClipboardList, Movimientos: History, Configuración: Settings2 }
  const Icono = iconos[titulo] || ChartNoAxesCombined
  return <section className="coming-card"><RotuloModulo icono={Icono}>{titulo.toLocaleUpperCase('es')}</RotuloModulo><span className="coming-icon"><Sparkles size={20} /></span><h1>{titulo}</h1><p>Esta vista ya tiene su propio espacio. Aquí conectaremos la gestión de {titulo.toLowerCase()}.</p><span className="coming-pill">En preparación <i /></span></section>
}

// Contenedor autenticado: provee barra lateral, cabecera y rutas independientes.
export default function Panel() {
  const { usuario, salir } = useAuth(); const navegar = useNavigate(); const [confirmacionSalir, setConfirmacionSalir] = useState(null)
  const ubicacion = useLocation()
  const estadosNotificados = useRef(null)
  useEffect(() => {
    if (usuario.rol !== 'client') return undefined
    let detener = () => {}
    estadosNotificados.current = null
    try {
      detener = observarSolicitudesCliente(usuario.usuario, (solicitudes) => {
        const anteriores = estadosNotificados.current
        const actuales = new Map(solicitudes.map((solicitud) => [solicitud.id, solicitud.estado]))
        if (anteriores) solicitudes.forEach((solicitud) => {
          const estadoAnterior = anteriores.get(solicitud.id)
          if (estadoAnterior === solicitud.estado) return
          if (solicitud.estado === 'En espera') sileo.info({ title: 'Solicitud recibida', description: `Tu solicitud de ${solicitud.juego} está en espera de atención.` })
          if (solicitud.estado === 'En espera') sileo.info({ title: 'Solicitud recibida', description: `Tu solicitud de ${solicitud.juego} está en espera de atención.` })
          if (solicitud.estado === 'Procesando') sileo.info({ title: 'Tu recarga está en proceso', description: `El administrador ya está trabajando en tu solicitud de ${solicitud.juego}.` })
          if (solicitud.estado === 'Completado') sileo.success({ title: '¡Recarga completada!', description: `Tu solicitud de ${solicitud.juego} ya fue completada.` })
          if (solicitud.estado === 'Rechazada') sileo.error({ title: 'Solicitud rechazada', description: `Tu solicitud de ${solicitud.juego} fue rechazada. Consulta Movimientos para ver su estado.` })
        })
        estadosNotificados.current = actuales
      }, () => {}, usuario.testing, true)
    } catch {
      // Las pantallas de solicitudes muestran sus propios errores de conexión.
    }
    return () => { detener(); estadosNotificados.current = null }
  }, [usuario.rol, usuario.usuario, usuario.testing])
  function cerrarSesion() { salir(); navegar('/login', { replace: true }) }
  function pedirCierreSesion() { setConfirmacionSalir({ titulo: '¿Cerrar sesión?', descripcion: 'Saldrás de Phoenix Manager en este dispositivo.', textoConfirmar: 'Cerrar sesión', tono: 'warning', confirmar: cerrarSesion }) }
  const titulos = { '/app': 'Dashboard', '/app/clientes': 'Clientes', '/app/juegos': 'Juegos', '/app/solicitudes': 'Solicitudes', '/app/movimientos': 'Movimientos', '/app/testing': 'Testing', '/app/soporte': 'Soporte', '/app/perfil': 'Mi perfil', '/app/configuracion': 'Configuración' }
  return <div className="app-shell"><NavegacionInferior usuario={usuario} alCerrarSesion={pedirCierreSesion} /><div className="app-main"><CabeceraMovil titulo={titulos[ubicacion.pathname] || 'Dashboard'} usuario={usuario} alCerrarSesion={pedirCierreSesion} /><main className="dashboard-content"><Routes><Route index element={usuario.rol === 'admin' ? <Dashboard /> : <DashboardCliente usuario={usuario} />} /><Route path="solicitudes" element={usuario.rol === 'admin' ? <Solicitudes usuario={usuario} /> : <SolicitudCliente usuario={usuario} />} /><Route path="clientes" element={usuario.rol === 'admin' ? <Clientes /> : <Navigate to="/app" replace />} /><Route path="juegos" element={<Juegos usuario={usuario} />} /><Route path="movimientos" element={<Movimientos usuario={usuario} />} /><Route path="testing" element={usuario.rol === 'admin' ? <Testing /> : <Navigate to="/app" replace />} /><Route path="soporte" element={usuario.rol === 'client' ? <Soporte /> : <Navigate to="/app" replace />} /><Route path="perfil" element={<Perfil usuario={usuario} />} /><Route path="configuracion" element={<VistaEnPreparacion titulo="Configuración" />} /></Routes></main></div><DialogoConfirmacion confirmacion={confirmacionSalir} alCerrar={() => setConfirmacionSalir(null)} /></div>
}
