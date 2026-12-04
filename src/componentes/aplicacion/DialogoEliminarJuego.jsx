import { useEffect, useRef } from 'react'
import { AlertTriangle } from 'lucide-react'

// Confirma la eliminación del ID o cuenta seleccionados.
export default function DialogoEliminarJuego({ juego, eliminando, error, alConfirmar, alCerrar }) {
  const referencia = useRef(null)

  // Usa el diálogo nativo para administrar foco y cierre con Escape.
  useEffect(() => {
    if (juego && referencia.current && !referencia.current.open) referencia.current.showModal()
    if (!juego && referencia.current?.open) referencia.current.close()
  }, [juego])

  const descripcion = juego?.tipoDato === 'id'
    ? `Se eliminará el ID ${juego.idJugador} de ${juego.juego}.`
    : juego?.tipoDato === 'telefono'
      ? 'Se eliminará el teléfono guardado para coordinar códigos QR de Roblox.'
    : juego?.tipoDato === 'qr'
      ? `Se eliminará el perfil QR con teléfono ${juego.telefonoContacto}.`
      : `Se eliminará el perfil de cuenta Roblox.`

  return <dialog ref={referencia} className="delete-dialog" aria-labelledby="delete-game-title" aria-describedby="delete-game-description" onClose={alCerrar} onCancel={(evento) => { if (eliminando) evento.preventDefault() }}>
    {juego && <div className="delete-dialog-content">
      <span className="delete-dialog-icon"><AlertTriangle size={22} /></span>
      <p className="dialog-eyebrow">Acción permanente</p>
      <h1 id="delete-game-title">Eliminar dato de juego</h1>
      <p id="delete-game-description" className="dialog-copy">{descripcion} Esta acción no se puede deshacer.</p>
      {error && <p className="client-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="button button-outline" onClick={() => referencia.current?.close()} disabled={eliminando} autoFocus>Cancelar</button>
        <button type="button" className="button button-danger" onClick={alConfirmar} disabled={eliminando}>{eliminando ? 'Eliminando…' : 'Eliminar dato'}</button>
      </div>
    </div>}
  </dialog>
}
