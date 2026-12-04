import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Ellipsis, LogOut } from 'lucide-react'
import { navegacion } from '../../datos/navegacion.js'
import Logotipo from '../marca/Logotipo.jsx'

// Navegación inferior persistente, adaptada a los módulos disponibles por rol.
export default function NavegacionInferior({ usuario, alCerrarSesion }) {
  const location = useLocation()
  const [masAbierto, setMasAbierto] = useState(false)
  const disponibles = navegacion.filter((item) => {
    if (item.etiqueta === 'Clientes' && usuario.rol !== 'admin') return false
    if (item.soloAdmin && usuario.rol !== 'admin') return false
    if (item.soloCliente && usuario.rol !== 'client') return false
    return true
  })
  const principales = ['Dashboard', 'Solicitudes', 'Juegos', 'Movimientos']
  const opciones = disponibles.filter((item) => principales.includes(item.etiqueta))
  const secundarias = disponibles.filter((item) => !principales.includes(item.etiqueta))
  const activaEnMas = secundarias.some((item) => location.pathname === item.ruta || location.pathname.startsWith(`${item.ruta}/`))
  const iniciales = usuario.nombre?.split(' ').map((parte) => parte[0]).slice(0, 2).join('').toUpperCase() || 'PM'

  useEffect(() => setMasAbierto(false), [location.pathname])
  useEffect(() => {
    if (!masAbierto) return undefined
    const cerrarConEscape = (event) => { if (event.key === 'Escape') setMasAbierto(false) }
    window.addEventListener('keydown', cerrarConEscape)
    return () => window.removeEventListener('keydown', cerrarConEscape)
  }, [masAbierto])

  return <>
    <aside className="app-sidebar" aria-label="Panel principal">
      <Link className="app-sidebar-brand" to="/app" aria-label="Phoenix Manager, inicio"><Logotipo /></Link>
      <span className="app-sidebar-section-label">MENÚ PRINCIPAL</span>
      <nav className="app-sidebar-links" aria-label="Navegación principal">
        {disponibles.map(({ etiqueta, ruta, icono: Icono, fin }) => <NavLink
          to={ruta}
          end={fin}
          key={ruta}
          className={({ isActive }) => `app-sidebar-link ${isActive ? 'is-active' : ''}`}
        >
          <Icono size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>{etiqueta}</span>
        </NavLink>)}
      </nav>
      <div className="app-sidebar-user">
        <NavLink className="app-sidebar-profile" to="/app/perfil" aria-label={`Abrir perfil de ${usuario.nombre}`} title="Mi perfil">
          <span className="app-sidebar-avatar" aria-hidden="true">{iniciales}</span>
          <span className="app-sidebar-user-copy"><strong>{usuario.nombre}</strong><small>@{usuario.usuario}</small></span>
        </NavLink>
        <button className="app-sidebar-logout" type="button" onClick={alCerrarSesion} aria-label="Cerrar sesión" title="Cerrar sesión"><LogOut size={17} aria-hidden="true" /></button>
      </div>
    </aside>
    <nav className="app-bottom-nav" aria-label="Navegación principal">
    <div className="app-bottom-nav-items">
      {opciones.map(({ etiqueta, ruta, icono: Icono, fin }) => <NavLink
        to={ruta}
        end={fin}
        key={ruta}
        className={({ isActive }) => `app-bottom-nav-link ${isActive ? 'is-active' : ''}`}
      >
        <Icono size={20} strokeWidth={1.8} aria-hidden="true" />
        <span>{etiqueta}</span>
      </NavLink>)}
      {secundarias.length > 0 && <div className="app-bottom-nav-more">
        {masAbierto && <>
          <button className="app-bottom-nav-backdrop" aria-label="Cerrar menú" onClick={() => setMasAbierto(false)} />
          <div className="app-bottom-nav-popup" role="menu" aria-label="Más opciones">
            {secundarias.map(({ etiqueta, ruta, icono: Icono, fin }) => <NavLink
              to={ruta}
              end={fin}
              key={ruta}
              role="menuitem"
              className={({ isActive }) => `app-bottom-nav-popup-link ${isActive ? 'is-active' : ''}`}
            >
              <Icono size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>{etiqueta}</span>
            </NavLink>)}
          </div>
        </>}
        <button
          type="button"
          className={`app-bottom-nav-link app-bottom-nav-more-button ${activaEnMas ? 'is-active' : ''}`}
          aria-expanded={masAbierto}
          aria-haspopup="menu"
          onClick={() => setMasAbierto((abierto) => !abierto)}
        >
          <Ellipsis size={20} strokeWidth={1.8} aria-hidden="true" />
          <span>Más</span>
        </button>
      </div>}
    </div>
    </nav>
  </>
}
