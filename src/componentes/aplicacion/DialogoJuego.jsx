import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, X } from 'lucide-react'
import DialogoConfirmacion from './DialogoConfirmacion.jsx'
import { JUEGOS } from '../../servicios/juegos.js'

function datosIniciales(juegoGuardado) {
  return {
    juego: juegoGuardado?.juego || '',
    idJugador: juegoGuardado?.idJugador || '',
    usuarioRoblox: juegoGuardado?.usuarioRoblox || '',
    contrasenaRoblox: juegoGuardado?.contrasenaRoblox || '',
  }
}

// Formulario de juego que muestra los campos requeridos por la opción elegida.
export default function DialogoJuego({ abierta, juegoGuardado, guardando, error, alGuardar, alCerrar }) {
  const referencia = useRef(null)
  const [datos, setDatos] = useState(() => datosIniciales(juegoGuardado))
  const [mostrarContrasena, setMostrarContrasena] = useState(false)
  const [confirmacion, setConfirmacion] = useState(null)
  const opcionJuego = JUEGOS.find((item) => item.nombre === datos.juego)
  const editando = Boolean(juegoGuardado)

  // Abre el diálogo modal al agregar o editar datos.
  useEffect(() => {
    if (abierta && referencia.current && !referencia.current.open) referencia.current.showModal()
    if (!abierta && referencia.current?.open) referencia.current.close()
  }, [abierta])

  function cambiarJuego(evento) {
    setDatos((actual) => ({ ...actual, juego: evento.target.value, idJugador: '', usuarioRoblox: '', contrasenaRoblox: '' }))
  }

  function enviar(evento) {
    evento.preventDefault()
    setConfirmacion({
      titulo: editando ? '¿Guardar los cambios?' : '¿Agregar este dato?',
      descripcion: `${datos.juego}. ${opcionJuego?.tipoDato === 'cuenta' ? 'Se guardará la cuenta de Roblox.' : 'Se guardará el ID de jugador.'}`,
      textoConfirmar: editando ? 'Guardar cambios' : 'Agregar juego',
      tono: 'success',
      confirmar: () => alGuardar({ ...datos }),
    })
  }

  return <>
  <dialog ref={referencia} className="game-dialog" aria-labelledby="game-dialog-title" onClose={alCerrar} onCancel={(evento) => { if (guardando) evento.preventDefault() }}>
    <form className="game-dialog-content" aria-labelledby="game-dialog-title" onSubmit={enviar}>
      <header className="game-dialog-heading">
        <div><span className="form-kicker">DATOS DE JUEGO</span><h1 id="game-dialog-title">{editando ? 'Editar juego' : 'Agregar juego'}</h1></div>
        <button className="game-dialog-close" type="button" aria-label="Cerrar formulario" onClick={() => referencia.current?.close()} disabled={guardando}><X size={19} /></button>
      </header>

      <label className="game-field" htmlFor="juego-seleccionado">Juego
        <select id="juego-seleccionado" name="juego" value={datos.juego} onChange={cambiarJuego} required>
          <option value="" disabled>Selecciona un juego</option>
          {JUEGOS.map((juego) => <option key={juego.carpeta} value={juego.nombre}>{juego.nombre}</option>)}
        </select>
      </label>

      {opcionJuego?.tipoDato === 'id' ? <label className="game-field" htmlFor="juego-id-jugador">ID de {opcionJuego.nombre}
        <input id="juego-id-jugador" name="idJugador" type="text" inputMode="numeric" autoComplete="off" autoCapitalize="none" spellCheck="false" value={datos.idJugador} onChange={(evento) => setDatos((actual) => ({ ...actual, idJugador: evento.target.value }))} placeholder="Escribe el ID del jugador" required autoFocus />
      </label> : opcionJuego?.tipoDato === 'cuenta' ? <>
        <label className="game-field" htmlFor="juego-usuario-roblox">Usuario de Roblox
          <input id="juego-usuario-roblox" name="usuarioRoblox" type="text" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck="false" value={datos.usuarioRoblox} onChange={(evento) => setDatos((actual) => ({ ...actual, usuarioRoblox: evento.target.value }))} placeholder="Escribe el usuario de Roblox" required autoFocus />
        </label>
        <label className="game-field" htmlFor="juego-contrasena-roblox">Contraseña de Roblox
          <span className="service-password-input"><input id="juego-contrasena-roblox" name="contrasenaRoblox" type={mostrarContrasena ? 'text' : 'password'} autoComplete="new-password" value={datos.contrasenaRoblox} onChange={(evento) => setDatos((actual) => ({ ...actual, contrasenaRoblox: evento.target.value }))} placeholder="Escribe la contraseña" required /><button type="button" aria-label={mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={mostrarContrasena} onClick={() => setMostrarContrasena((visible) => !visible)}>{mostrarContrasena ? <EyeOff size={19} /> : <Eye size={19} />}</button></span>
        </label>
      </> : null}

      {error && <p className="client-error" role="alert">{error}</p>}
      <footer className="dialog-actions">
        <button type="button" className="button button-outline" onClick={() => referencia.current?.close()} disabled={guardando}>Cancelar</button>
        <button type="submit" className="button button-primary" disabled={guardando}>{guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Agregar juego'}</button>
      </footer>
    </form>
  </dialog>
  <DialogoConfirmacion confirmacion={confirmacion} alCerrar={() => setConfirmacion(null)} />
  </>
}
