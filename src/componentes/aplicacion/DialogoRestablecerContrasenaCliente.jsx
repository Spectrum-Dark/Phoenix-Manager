import { useEffect, useRef, useState } from 'react'
import { KeyRound } from 'lucide-react'
import Campo from '../interfaz/Campo.jsx'
import { restablecerContrasenaCliente } from '../../servicios/autenticacion.js'

// Permite al administrador asignar una nueva clave al cliente seleccionado.
export default function DialogoRestablecerContrasenaCliente({ cliente, alCerrar, alCompletar }) {
  const referencia = useRef(null)
  const [contrasena, setContrasena] = useState('')
  const [confirmacion, setConfirmacion] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (cliente && referencia.current && !referencia.current.open) referencia.current.showModal()
    if (!cliente && referencia.current?.open) referencia.current.close()
  }, [cliente])

  function limpiarAlCerrar() {
    setContrasena('')
    setConfirmacion('')
    setError('')
    alCerrar()
  }

  async function guardar(evento) {
    evento.preventDefault()
    setError('')
    if (contrasena.length < 8) { setError('La contraseña debe tener al menos 8 caracteres.'); return }
    if (new TextEncoder().encode(contrasena).length > 72) { setError('La contraseña supera el límite permitido por el cifrado.'); return }
    if (confirmacion !== contrasena) { setError('Las contraseñas no coinciden.'); return }
    setGuardando(true)
    try {
      await restablecerContrasenaCliente({ usuario: cliente.usuario, nuevaContrasena: contrasena })
      referencia.current?.close()
      alCompletar(`La contraseña de @${cliente.usuario} se actualizó.`)
    } catch (errorGuardar) {
      setError(errorGuardar.message || 'No se pudo cambiar la contraseña.')
    } finally {
      setGuardando(false)
    }
  }

  return <dialog ref={referencia} className="confirm-dialog" aria-labelledby="reset-client-password-title" aria-describedby="reset-client-password-description" onClose={limpiarAlCerrar} onCancel={(evento) => { if (guardando) evento.preventDefault() }}>
    {cliente && <form className="confirm-dialog-content client-password-reset" onSubmit={guardar}>
      <span className="confirm-dialog-icon"><KeyRound size={21} /></span>
      <p className="dialog-eyebrow">Acceso del cliente</p>
      <h1 id="reset-client-password-title">Cambiar contraseña</h1>
      <p id="reset-client-password-description" className="dialog-copy">Asigna una contraseña nueva para @{cliente.usuario}. No necesitas conocer la contraseña anterior.</p>
      <Campo etiqueta="Nueva contraseña" nombre="nueva-clave-cliente" type="password" permitirMostrar autoComplete="new-password" minLength={8} maxLength={72} value={contrasena} onChange={(evento) => setContrasena(evento.target.value)} placeholder="Al menos 8 caracteres" required />
      <Campo etiqueta="Confirmar contraseña" nombre="confirmar-clave-cliente" type="password" permitirMostrar autoComplete="new-password" minLength={8} maxLength={72} value={confirmacion} onChange={(evento) => setConfirmacion(evento.target.value)} placeholder="Escribe la contraseña otra vez" required />
      {error && <p className="confirm-dialog-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="button button-outline" onClick={() => referencia.current?.close()} disabled={guardando} autoFocus>Cancelar</button>
        <button type="submit" className="button button-primary" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar contraseña'}</button>
      </div>
    </form>}
  </dialog>
}
