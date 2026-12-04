import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import DialogoConfirmacion from './DialogoConfirmacion.jsx'
import { JUEGOS } from '../../servicios/juegos.js'

function datosIniciales(juegoGuardado) {
  return {
    juego: juegoGuardado?.juego || '',
    idJugador: juegoGuardado?.idJugador || '',
    telefonoContacto: juegoGuardado?.telefonoContacto || '',
  }
}

export default function DialogoJuego({ abierta, juegoGuardado, telefonoRobloxGuardado = '', guardando, error, alGuardar, alCerrar }) {
  const referencia = useRef(null)
  const [datos, setDatos] = useState(() => datosIniciales(juegoGuardado))
  const [confirmacion, setConfirmacion] = useState(null)
  const opcionJuego = JUEGOS.find((item) => item.nombre === datos.juego)
  const editando = Boolean(juegoGuardado)
  const editandoTelefono = datos.juego === 'Roblox' && Boolean(telefonoRobloxGuardado)
  const editandoActual = editando || editandoTelefono

  useEffect(() => {
    if (abierta && referencia.current && !referencia.current.open) referencia.current.showModal()
    if (!abierta && referencia.current?.open) referencia.current.close()
  }, [abierta])

  function cambiarJuego(evento) {
    const juego = evento.target.value
    setDatos((actual) => ({ ...actual, juego, idJugador: '', telefonoContacto: juego === 'Roblox' ? telefonoRobloxGuardado : '' }))
  }

  function enviar(evento) {
    evento.preventDefault()
    setConfirmacion({
      titulo: editandoActual ? '¿Guardar los cambios?' : '¿Agregar este dato?',
      descripcion: `${datos.juego}. ${opcionJuego?.nombre === 'Roblox' ? 'Se guardará el teléfono para coordinar códigos QR.' : 'Se guardará el ID de jugador.'}`,
      textoConfirmar: editando ? 'Guardar cambios' : 'Agregar juego',
      tono: 'success',
      confirmar: () => alGuardar({ ...datos }),
    })
  }

  return <>
    <dialog ref={referencia} className="game-dialog" aria-labelledby="game-dialog-title" onClose={alCerrar} onCancel={(evento) => { if (guardando) evento.preventDefault() }}>
      <form className="game-dialog-content" aria-labelledby="game-dialog-title" onSubmit={enviar}>
        <header className="game-dialog-heading">
          <div><span className="form-kicker">DATOS DE JUEGO</span><h1 id="game-dialog-title">{editandoActual ? 'Editar juego' : 'Agregar juego'}</h1></div>
          <button className="game-dialog-close" type="button" aria-label="Cerrar formulario" onClick={() => referencia.current?.close()} disabled={guardando}><X size={19} /></button>
        </header>

        <label className="game-field" htmlFor="juego-seleccionado">Juego
          <select id="juego-seleccionado" name="juego" value={datos.juego} onChange={cambiarJuego} required>
            <option value="" disabled>Selecciona un juego</option>
            {JUEGOS.map((juego) => <option key={juego.carpeta} value={juego.nombre}>{juego.nombre}</option>)}
          </select>
        </label>

        {opcionJuego?.nombre === 'Roblox' ? <label className="game-field" htmlFor="juego-telefono-contacto">Teléfono para coordinar el código QR
          <input id="juego-telefono-contacto" name="telefonoContacto" type="tel" inputMode="tel" autoComplete="tel" value={datos.telefonoContacto} onChange={(evento) => setDatos((actual) => ({ ...actual, telefonoContacto: evento.target.value }))} placeholder="Ej. +505 8888 8888" required autoFocus />
          <small>Este número puede usarse para coordinar códigos QR de varias cuentas.</small>
        </label> : opcionJuego?.tipoDato === 'id' ? <label className="game-field" htmlFor="juego-id-jugador">ID de {opcionJuego.nombre}
          <input id="juego-id-jugador" name="idJugador" type="text" inputMode="numeric" autoComplete="off" autoCapitalize="none" spellCheck="false" value={datos.idJugador} onChange={(evento) => setDatos((actual) => ({ ...actual, idJugador: evento.target.value }))} placeholder="Escribe el ID del jugador" required autoFocus />
        </label> : null}

        {error && <p className="client-error" role="alert">{error}</p>}
        <footer className="dialog-actions">
          <button type="button" className="button button-outline" onClick={() => referencia.current?.close()} disabled={guardando}>Cancelar</button>
          <button type="submit" className="button button-primary" disabled={guardando}>{guardando ? 'Guardando…' : editandoActual ? 'Guardar cambios' : 'Agregar juego'}</button>
        </footer>
      </form>
    </dialog>
    <DialogoConfirmacion confirmacion={confirmacion} alCerrar={() => setConfirmacion(null)} />
  </>
}
