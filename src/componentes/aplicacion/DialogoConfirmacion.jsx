import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, BadgeCheck, CircleHelp } from 'lucide-react'

// Confirma una acción de negocio antes de ejecutarla y conserva errores en el modal.
export default function DialogoConfirmacion({ confirmacion, alCerrar }) {
  const referencia = useRef(null)
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')

  // El diálogo nativo gestiona el foco, Escape y la capa modal de la app.
  useEffect(() => {
    if (confirmacion && referencia.current && !referencia.current.open) referencia.current.showModal()
    if (!confirmacion && referencia.current?.open) referencia.current.close()
  }, [confirmacion])

  async function ejecutar() {
    setOcupado(true)
    setError('')
    try {
      await confirmacion.confirmar()
      referencia.current?.close()
    } catch (errorAccion) {
      setError(errorAccion.message || 'No se pudo completar la acción. Inténtalo de nuevo.')
    } finally {
      setOcupado(false)
    }
  }

  const tono = confirmacion?.tono || 'normal'
  const claseBoton = tono === 'danger' ? 'button-danger' : tono === 'warning' ? 'button-warning' : 'button-primary'
  const IconoConfirmacion = tono === 'success' ? BadgeCheck : tono === 'normal' ? CircleHelp : AlertTriangle

  return <dialog ref={referencia} className="confirm-dialog" aria-labelledby="confirm-dialog-title" aria-describedby="confirm-dialog-description" onClose={() => { setError(''); alCerrar() }} onCancel={(evento) => { if (ocupado) evento.preventDefault() }}>
    {confirmacion && <div className="confirm-dialog-content">
      <span className={`confirm-dialog-icon is-${tono}`}><IconoConfirmacion size={21} /></span>
      <p className="dialog-eyebrow">Confirma esta acción</p>
      <h1 id="confirm-dialog-title">{confirmacion.titulo}</h1>
      <p id="confirm-dialog-description" className="dialog-copy">{confirmacion.descripcion}</p>
      {error && <p className="confirm-dialog-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="button button-outline" onClick={() => referencia.current?.close()} disabled={ocupado} autoFocus>Cancelar</button>
        <button type="button" className={`button ${claseBoton}`} onClick={ejecutar} disabled={ocupado}>{ocupado ? 'Procesando…' : confirmacion.textoConfirmar || 'Confirmar'}</button>
      </div>
    </div>}
  </dialog>
}
