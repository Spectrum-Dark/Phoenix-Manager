import { useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { ChartNoAxesCombined, ClipboardList, History, Settings2, Sparkles } from 'lucide-react'
import { useAuth } from '../../contexto/useAuth.js'
import BarraLateral from '../../componentes/aplicacion/BarraLateral.jsx'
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

// Vista inicial para secciones cuya información llegará en iteraciones siguientes.
function VistaEnPreparacion({ titulo }) {
  const iconos = { Solicitudes: ClipboardList, Movimientos: History, Configuración: Settings2 }
  const Icono = iconos[titulo] || ChartNoAxesCombined
  return <section className="coming-card"><RotuloModulo icono={Icono}>{titulo.toLocaleUpperCase('es')}</RotuloModulo><span className="coming-icon"><Sparkles size={20} /></span><h1>{titulo}</h1><p>Esta vista ya tiene su propio espacio. Aquí conectaremos la gestión de {titulo.toLowerCase()}.</p><span className="coming-pill">En preparación <i /></span></section>
}

// Contenedor autenticado: provee barra lateral, cabecera y rutas independientes.
export default function Panel() {
  const { usuario, salir } = useAuth(); const navegar = useNavigate(); const [menuAbierto, setMenuAbierto] = useState(false); const [confirmacionSalir, setConfirmacionSalir] = useState(null)
  const ubicacion = useLocation()
  function cerrarSesion() { salir(); navegar('/login', { replace: true }) }
  function pedirCierreSesion() { setConfirmacionSalir({ titulo: '¿Cerrar sesión?', descripcion: 'Saldrás de Phoenix Manager en este dispositivo.', textoConfirmar: 'Cerrar sesión', tono: 'warning', confirmar: cerrarSesion }) }
  const titulos = { '/app': 'Dashboard', '/app/clientes': 'Clientes', '/app/juegos': 'Juegos', '/app/solicitudes': 'Solicitudes', '/app/movimientos': 'Movimientos', '/app/perfil': 'Mi perfil', '/app/configuracion': 'Configuración' }
  return <div className="app-shell"><BarraLateral usuario={usuario} salir={pedirCierreSesion} abierta={menuAbierto} cerrar={() => setMenuAbierto(false)} /><div className="app-main"><CabeceraMovil titulo={titulos[ubicacion.pathname] || 'Dashboard'} menuAbierto={menuAbierto} alAbrirMenu={() => setMenuAbierto(true)} /><main className="dashboard-content"><Routes><Route index element={usuario.rol === 'admin' ? <Dashboard /> : <DashboardCliente usuario={usuario} />} /><Route path="solicitudes" element={usuario.rol === 'admin' ? <Solicitudes usuario={usuario} /> : <SolicitudCliente usuario={usuario} />} /><Route path="clientes" element={usuario.rol === 'admin' ? <Clientes /> : <Navigate to="/app" replace />} /><Route path="juegos" element={<Juegos usuario={usuario} />} /><Route path="movimientos" element={<Movimientos usuario={usuario} />} /><Route path="perfil" element={<Perfil usuario={usuario} />} /><Route path="configuracion" element={<VistaEnPreparacion titulo="Configuración" />} /></Routes></main></div><DialogoConfirmacion confirmacion={confirmacionSalir} alCerrar={() => setConfirmacionSalir(null)} /></div>
}
