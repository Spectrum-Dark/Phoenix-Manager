import { LogOut } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { navegacion } from '../../datos/navegacion.js'
import Logotipo from '../marca/Logotipo.jsx'

// Muestra únicamente el nombre del sistema, las operaciones y el cierre de sesión.
export default function BarraLateral({ usuario, salir, abierta, cerrar }) {
  return <>
    <button
      className={`sidebar-scrim ${abierta ? 'visible' : ''}`}
      onClick={cerrar}
      aria-label="Cerrar navegación"
    />
    <aside id="app-sidebar" className={`sidebar ${abierta ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand">
        <Logotipo />
      </div>
      <nav className="side-nav" aria-label="Navegación principal">
        <div className="nav-group">
          {navegacion.filter((item) => (!item.soloAdmin && item.etiqueta !== 'Clientes') || usuario.rol === 'admin').map(({ etiqueta, ruta, icono: Icono, fin }) => (
            <NavLink
              onClick={cerrar}
              to={ruta}
              end={fin}
              key={ruta}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-active' : ''}`}
            >
              <Icono size={18} strokeWidth={1.8} />
              <span>{etiqueta}</span>
            </NavLink>
          ))}
        </div>
      </nav>
      <div className="sidebar-bottom">
        <div className="profile-menu">
          <NavLink to="/app/perfil" onClick={cerrar} title="Ver mi perfil" aria-label="Abrir mi perfil" className={({ isActive }) => `profile-identity-link ${isActive ? 'is-active' : ''}`}>
            <span className="avatar avatar-green">
              {usuario.nombre?.split(' ').map((parte) => parte[0]).slice(0, 2).join('').toUpperCase() || 'PM'}
            </span>
            <span className="profile-copy">
              <strong>{usuario.nombre}</strong>
              <small>@{usuario.usuario}</small>
            </span>
          </NavLink>
          <button type="button" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={salir}>
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  </>
}
