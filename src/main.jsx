import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ProveedorSesion } from './contexto/ProveedorSesion.jsx'
import App from './App.jsx'
import './index.css'

// Punto de entrada: enrutamiento y sesión rodean toda la aplicación.
createRoot(document.getElementById('root')).render(
  <StrictMode><BrowserRouter><ProveedorSesion><App /></ProveedorSesion></BrowserRouter></StrictMode>,
)
