import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './contexto/useAuth.js'
const Portada = lazy(() => import('./paginas/publicas/Portada.jsx'))
const Login = lazy(() => import('./paginas/autenticacion/Login.jsx'))
const Registro = lazy(() => import('./paginas/autenticacion/Registro.jsx'))
const Panel = lazy(() => import('./paginas/aplicacion/Panel.jsx'))

// Define las rutas públicas y protege la aplicación según la sesión activa.
export default function App() {
  const { usuario } = useAuth()
  return <Routes>
    <Route path="/" element={<Suspense fallback={null}><Portada /></Suspense>} />
    <Route path="/login" element={usuario ? <Navigate to="/app" replace /> : <Suspense fallback={null}><Login /></Suspense>} />
    <Route path="/registro" element={usuario ? <Navigate to="/app" replace /> : <Suspense fallback={null}><Registro /></Suspense>} />
    <Route path="/app/*" element={usuario ? <Suspense fallback={null}><Panel /></Suspense> : <Navigate to="/login" replace />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}
