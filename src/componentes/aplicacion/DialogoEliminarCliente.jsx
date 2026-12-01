import { useEffect, useRef } from 'react'
import { AlertTriangle } from 'lucide-react'

// Pide confirmación y muestra el cliente afectado antes de borrar su cuenta.
export default function DialogoEliminarCliente({ cliente, ocupado, error, alConfirmar, alCerrar }) {
  const referencia = useRef(null)

  // El diálogo nativo gestiona el foco, Escape y el fondo modal.
  useEffect(() => {
    const dialogo = referencia.current
    if (cliente && dialogo && !dialogo.open) dialogo.showModal()
    if (!cliente && dialogo?.open) dialogo.close()
  }, [cliente])

  return <dialog ref={referencia} className="delete-dialog" aria-labelledby="delete-title" aria-describedby="delete-description" onClose={alCerrar} onCancel={(evento) => { if (ocupado) evento.preventDefault() }}>
    {cliente && <div className="delete-dialog-content">
      <span className="delete-dialog-icon"><AlertTriangle size={22} /></span>
      <p className="dialog-eyebrow">Acción permanente</p>
      <h1 id="delete-title">Eliminar cliente</h1>
      <p id="delete-description" className="dialog-copy">{ocupado ? 'Estamos eliminando la cuenta. Espera a que termine el proceso.' : 'Se eliminarán el perfil, los accesos guardados y las solicitudes no completadas. Las recargas completadas se conservarán sin datos personales para mantener los totales del Dashboard.'}</p>
      <div className="dialog-client"><strong>{cliente.nombre || 'Sin nombre'}</strong><span>@{cliente.usuario} · ID {cliente.userId || '—'}</span></div>
      {error && <p className="client-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="button button-outline" onClick={() => referencia.current?.close()} disabled={ocupado} autoFocus>Cancelar</button>
        <button type="button" className="button button-danger" onClick={alConfirmar} disabled={ocupado}>{ocupado ? 'Eliminando…' : 'Eliminar cliente'}</button>
      </div>
    </div>}
  </dialog>
}
