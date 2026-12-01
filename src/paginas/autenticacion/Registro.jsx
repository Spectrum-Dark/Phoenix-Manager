import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import MarcoAutenticacion from '../../componentes/autenticacion/MarcoAutenticacion.jsx'
import Campo from '../../componentes/interfaz/Campo.jsx'
import Boton from '../../componentes/interfaz/Boton.jsx'
import { sileo } from 'sileo'
import { limpiarUsuario, validarRegistro } from '../../esquemas/autenticacion.js'
import { registrarCuenta } from '../../servicios/autenticacion.js'
import DialogoConfirmacion from '../../componentes/aplicacion/DialogoConfirmacion.jsx'

// Captura los datos mínimos y deja la asignación del rol cliente en el servicio.
export default function Registro() {
  const navegar = useNavigate()
  const [datos, setDatos] = useState({ nombre: '', usuario: '', contrasena: '', confirmarContrasena: '' })
  const [errores, setErrores] = useState({})
  const [cargando, setCargando] = useState(false)
  const [confirmacion, setConfirmacion] = useState(null)

  // Valida los campos y abre el paso final antes de crear la cuenta.
  function enviar(evento) {
    evento.preventDefault()
    const validacion = validarRegistro(datos)
    if (Object.keys(validacion).length) { setErrores(validacion); return }
    setErrores({})
    setConfirmacion({
      titulo: '¿Crear esta cuenta?',
      descripcion: `Se registrará a ${datos.nombre.trim()} con el usuario @${datos.usuario}. La cuenta tendrá acceso de cliente.`,
      textoConfirmar: 'Crear cuenta',
      tono: 'success',
      confirmar: crearCuenta,
    })
  }

  // Crea el perfil como cliente después de aceptar el diálogo de confirmación.
  async function crearCuenta() {
    setCargando(true)
    try {
      await registrarCuenta(datos)
      sileo.success({ title: 'Cuenta creada', description: `Ya puedes iniciar sesión como @${datos.usuario}.` })
      navegar('/login', { replace: true })
    }
    catch (error) {
      setErrores({ general: error.message })
      throw new Error(error.message, { cause: error })
    } finally { setCargando(false) }
  }

  // Limpia el nombre de usuario y borra el mensaje asociado al campo editado.
  function cambiar(evento) {
    const { name, value } = evento.target
    setDatos((actual) => ({ ...actual, [name]: name === 'usuario' ? limpiarUsuario(value) : value }))
    setErrores((actual) => ({ ...actual, [name]: '', general: '' }))
  }

  return <MarcoAutenticacion modo="registro">
    <form className="auth-form" onSubmit={enviar} noValidate>
      <Campo etiqueta="Nombre completo" nombre="nombre" autoComplete="name" placeholder="Tu nombre" value={datos.nombre} onChange={cambiar} error={errores.nombre} required />
      <Campo etiqueta="Nombre de usuario" nombre="usuario" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Elige un usuario" value={datos.usuario} onChange={cambiar} error={errores.usuario} required />
      <Campo etiqueta="Contraseña" nombre="contrasena" type="password" permitirMostrar autoComplete="new-password" placeholder="Al menos 8 caracteres" value={datos.contrasena} onChange={cambiar} error={errores.contrasena} required />
      <Campo etiqueta="Confirmar contraseña" nombre="confirmarContrasena" type="password" permitirMostrar autoComplete="new-password" placeholder="Escribe tu contraseña otra vez" value={datos.confirmarContrasena} onChange={cambiar} error={errores.confirmarContrasena} required />
      {errores.general && <p className="form-notice" role="alert">{errores.general}</p>}
      <Boton type="submit" disabled={cargando}>{cargando ? 'Creando cuenta…' : 'Crear cuenta'}</Boton>
      <p className="auth-switch">¿Ya tienes cuenta? <Link to="/login">Iniciar sesión</Link></p>
    </form>
    <DialogoConfirmacion confirmacion={confirmacion} alCerrar={() => setConfirmacion(null)} />
  </MarcoAutenticacion>
}
