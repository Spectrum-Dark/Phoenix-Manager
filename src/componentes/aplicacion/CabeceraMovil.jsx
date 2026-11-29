import { Link, NavLink } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import Logotipo from '../marca/Logotipo.jsx'

// Cabecera superior con acceso al perfil y cierre de sesión.
export default function CabeceraMovil({ titulo, usuario, alCerrarSesion }) {
  const iniciales = usuario.nombre?.split(' ').map((parte) => parte[0]).slice(0, 2).join('').toUpperCase() || 'PM'

  return <header className="app-header">
    <div className="app-header-inner">
      <Link className="app-header-brand" to="/app" aria-label="Phoenix Manager, inicio"><Logotipo /></Link>
      <span className="app-header-divider" aria-hidden="true" />
      <h1>{titulo}</h1>
      <div className="app-header-actions">
        <NavLink className="app-header-profile" to="/app/perfil" aria-label={`Abrir perfil de ${usuario.nombre}`} title="Mi perfil">
        <span className="app-header-avatar" aria-hidden="true">{iniciales}</span>
        <span className="app-header-user-name">{usuario.nombre}</span>
        </NavLink>
        <button className="app-header-logout" type="button" onClick={alCerrarSesion} aria-label="Cerrar sesión" title="Cerrar sesión">
          <LogOut size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  </header>
}
