import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './contexto/useAuth.js'
import Login from './paginas/autenticacion/Login.jsx'
import Registro from './paginas/autenticacion/Registro.jsx'
import Panel from './paginas/aplicacion/Panel.jsx'

// Define las rutas públicas y protege la aplicación según la sesión activa.
export default function App() {
  const { usuario } = useAuth()
  return <Routes>
    <Route path="/" element={<Navigate to={usuario ? '/app' : '/login'} replace />} />
    <Route path="/login" element={usuario ? <Navigate to="/app" replace /> : <Login />} />
    <Route path="/registro" element={usuario ? <Navigate to="/app" replace /> : <Registro />} />
    <Route path="/app/*" element={usuario ? <Panel /> : <Navigate to="/login" replace />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}
