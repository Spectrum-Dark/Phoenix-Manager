import { NavLink } from 'react-router-dom'
import { navegacion } from '../../datos/navegacion.js'

// Navegación inferior persistente, adaptada a los módulos disponibles por rol.
export default function NavegacionInferior({ usuario }) {
  const opciones = navegacion.filter((item) => item.etiqueta !== 'Clientes' || usuario.rol === 'admin')

  return <nav className="app-bottom-nav" aria-label="Navegación principal">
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
    </div>
  </nav>
}
