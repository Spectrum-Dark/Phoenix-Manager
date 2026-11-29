import { useState } from 'react'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { validarCambioContrasena } from '../../esquemas/autenticacion.js'
import { cambiarContrasena } from '../../servicios/autenticacion.js'
import Boton from '../interfaz/Boton.jsx'
import Campo from '../interfaz/Campo.jsx'

const FORMULARIO_VACIO = { contrasenaActual: '', nuevaContrasena: '', confirmarContrasena: '' }

// Gestiona la validación y actualización de la contraseña de la sesión activa.
export default function FormularioCambioContrasena({ usuario }) {
  const [datos, setDatos] = useState(FORMULARIO_VACIO)
  const [errores, setErrores] = useState({})
  const [errorGeneral, setErrorGeneral] = useState('')
  const [aviso, setAviso] = useState('')
  const [guardando, setGuardando] = useState(false)

  function cambiarCampo(evento) {
    const { name, value } = evento.target
    setDatos((actuales) => ({ ...actuales, [name]: value }))
    setErrores((actuales) => ({ ...actuales, [name]: '' }))
    setErrorGeneral('')
    setAviso('')
  }

  async function enviarFormulario(evento) {
    evento.preventDefault()
    setAviso('')
    setErrorGeneral('')
    const validacion = validarCambioContrasena(datos)
    setErrores(validacion)
    if (Object.keys(validacion).length) return

    setGuardando(true)
    try {
      await cambiarContrasena({
        usuario: usuario.usuario,
        contrasenaActual: datos.contrasenaActual,
        nuevaContrasena: datos.nuevaContrasena,
      })
      setDatos(FORMULARIO_VACIO)
      setErrores({})
      setAviso('Tu contraseña se actualizó correctamente.')
    } catch (error) {
      setErrorGeneral(error.message || 'No se pudo actualizar la contraseña.')
    } finally {
      setGuardando(false)
    }
  }

  return <section className="panel-card profile-password-panel" aria-labelledby="profile-password-title">
    <header className="profile-section-heading">
      <span className="profile-section-icon"><KeyRound size={19} /></span>
      <div><p>SEGURIDAD</p><h2 id="profile-password-title">Cambiar contraseña</h2><span>Confirma tu contraseña actual para guardar una nueva.</span></div>
    </header>
    <form className="profile-password-form" onSubmit={enviarFormulario} noValidate>
      <Campo etiqueta="Contraseña actual" nombre="contrasenaActual" type="password" autoComplete="current-password" placeholder="Escribe tu contraseña actual" value={datos.contrasenaActual} onChange={cambiarCampo} error={errores.contrasenaActual} required />
      <Campo etiqueta="Nueva contraseña" nombre="nuevaContrasena" type="password" autoComplete="new-password" placeholder="Al menos 8 caracteres" minLength={8} maxLength={72} value={datos.nuevaContrasena} onChange={cambiarCampo} error={errores.nuevaContrasena} ayuda="Usa al menos 8 caracteres." required />
      <Campo etiqueta="Confirmar contraseña" nombre="confirmarContrasena" type="password" autoComplete="new-password" placeholder="Repite la nueva contraseña" minLength={8} maxLength={72} value={datos.confirmarContrasena} onChange={cambiarCampo} error={errores.confirmarContrasena} required />
      {(errorGeneral || aviso) && <p className={`profile-password-message ${errorGeneral ? 'is-error' : 'is-success'}`} role={errorGeneral ? 'alert' : 'status'}>{errorGeneral || aviso}</p>}
      <div className="profile-password-actions"><p><ShieldCheck size={16} />La contraseña actual se verifica antes de guardar.</p><Boton type="submit" disabled={guardando}>{guardando ? 'Actualizando…' : 'Actualizar contraseña'}</Boton></div>
    </form>
  </section>
}
