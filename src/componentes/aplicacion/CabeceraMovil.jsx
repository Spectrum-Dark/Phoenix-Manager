import { Menu } from 'lucide-react'

// Cabecera compacta exclusiva de móvil con menú y título de la vista actual.
export default function CabeceraMovil({ titulo, menuAbierto, alAbrirMenu }) {
  return <header className="mobile-app-header">
    <button className="mobile-app-menu" type="button" onClick={alAbrirMenu} aria-controls="app-sidebar" aria-expanded={menuAbierto} aria-label="Abrir navegación">
      <Menu size={20} />
    </button>
    <span className="mobile-app-divider" aria-hidden="true" />
    <h1>{titulo}</h1>
  </header>
}
