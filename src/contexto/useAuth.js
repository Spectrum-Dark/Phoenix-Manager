import { useContext } from 'react'
import { SesionContexto } from './sesion.js'

// Hook de acceso uniforme para páginas y componentes con sesión.
export function useAuth() {
  const contexto = useContext(SesionContexto)
  if (!contexto) throw new Error('useAuth debe usarse dentro de ProveedorSesion')
  return contexto
}
