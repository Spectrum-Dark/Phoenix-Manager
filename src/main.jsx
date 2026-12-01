import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sileo'
import { ProveedorSesion } from './contexto/ProveedorSesion.jsx'
import App from './App.jsx'
import './index.css'

// Punto de entrada: enrutamiento y sesión rodean toda la aplicación.
createRoot(document.getElementById('root')).render(
  <StrictMode><BrowserRouter><ProveedorSesion><App /><Toaster position="top-right" offset={{ top: 'calc(76px + env(safe-area-inset-top, 0px))', right: 14 }} theme="dark" options={{ fill: '#191b19', roundness: 10, duration: 6000 }} /></ProveedorSesion></BrowserRouter></StrictMode>,
)
