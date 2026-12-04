import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Gamepad2, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import DialogoEliminarJuego from '../../componentes/aplicacion/DialogoEliminarJuego.jsx'
import DialogoJuego from '../../componentes/aplicacion/DialogoJuego.jsx'
import RotuloModulo from '../../componentes/aplicacion/RotuloModulo.jsx'
import { actualizarDatoJuego, crearDatoJuego, eliminarDatoJuego, guardarTelefonoRoblox, JUEGOS, observarJuegos, observarTelefonoRoblox } from '../../servicios/juegos.js'

const TAMANO_PAGINA = 10

// Muestra los IDs o credenciales guardados en la cuenta actual.
function DatosDelJuego({ registro }) {
  if (registro.tipoDato === 'telefono') return <div><span>Teléfono para código QR</span><strong>{registro.telefonoContacto}</strong></div>
  return <div><span>ID del jugador</span><strong className="service-player-id">{registro.idJugador || 'Sin ID'}</strong></div>
}

// Administra los IDs y cuentas del usuario conectado dentro de App/Users.
export default function Juegos({ usuario }) {
  const [registros, setRegistros] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [filtroJuego, setFiltroJuego] = useState('todos')
  const [pagina, setPagina] = useState(1)
  const [dialogoAbierto, setDialogoAbierto] = useState(false)
  const [juegoEnEdicion, setJuegoEnEdicion] = useState(null)
  const [juegoAEliminar, setJuegoAEliminar] = useState(null)
  const [operacion, setOperacion] = useState('')
  const [errorEliminar, setErrorEliminar] = useState('')
  const [telefonoRoblox, setTelefonoRoblox] = useState('')

  // Mantiene esta vista sincronizada con el nodo del usuario autenticado.
  useEffect(() => {
    let activa = true
    let detener = () => {}
    try {
      detener = observarJuegos(usuario.usuario, (lista) => {
        if (!activa) return
        setRegistros(lista.filter((registro) => ['id', 'telefono'].includes(registro.tipoDato)))
        setCargando(false)
        setError('')
      }, () => {
        if (!activa) return
        setError('No se pudieron cargar tus juegos. Revisa la conexión y los permisos de Realtime Database.')
        setCargando(false)
      }, usuario.rol, usuario.testing, true)
    } catch {
      queueMicrotask(() => {
        if (!activa) return
        setError('No se pudo conectar con Realtime Database.')
        setCargando(false)
      })
    }
    return () => { activa = false; detener() }
  }, [usuario.rol, usuario.usuario, usuario.testing])

  useEffect(() => {
    let activa = true
    let detener = () => {}
    try {
      detener = observarTelefonoRoblox(usuario.usuario, (telefono) => {
        if (!activa) return
        setTelefonoRoblox(telefono)
      }, () => {
        if (!activa) return
        setError('No se pudo cargar el teléfono de contacto.')
      }, usuario.testing)
    } catch {
      queueMicrotask(() => {
        if (!activa) return
        setError('No se pudo conectar con tus datos de contacto.')
      })
    }
    return () => { activa = false; detener() }
  }, [usuario.usuario, usuario.testing])

  // Filtra por nombre, juego e identificador antes de paginar los resultados.
  const registrosConTelefono = useMemo(() => [
    ...registros.filter((registro) => registro.tipoDato !== 'telefono'),
    ...(telefonoRoblox ? [{ id: 'telefono-qr', juego: 'Roblox', carpetaJuego: 'Roblox', coleccion: 'Contact', tipoDato: 'telefono', telefonoContacto: telefonoRoblox }] : []),
  ], [registros, telefonoRoblox])
  const registrosVisibles = useMemo(() => {
    const consulta = busqueda.trim().toLocaleLowerCase()
    return registrosConTelefono.filter((registro) => {
      const contenido = `${registro.juego} ${registro.idJugador} ${registro.usuarioRoblox} ${registro.telefonoContacto}`.toLocaleLowerCase()
      return contenido.includes(consulta) && (filtroJuego === 'todos' || registro.juego === filtroJuego)
    })
  }, [busqueda, filtroJuego, registrosConTelefono])
  const totalPaginas = Math.max(1, Math.ceil(registrosVisibles.length / TAMANO_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas)
  const inicio = registrosVisibles.length ? (paginaActual - 1) * TAMANO_PAGINA : 0
  const fin = Math.min(inicio + TAMANO_PAGINA, registrosVisibles.length)
  const registrosDePagina = registrosVisibles.slice(inicio, fin)
  const cantidadesPorJuego = JUEGOS.map((juego) => ({
    ...juego,
    cantidad: registrosConTelefono.filter((registro) => registro.juego === juego.nombre).length,
  }))

  // Agrega o actualiza un dato del juego en el perfil del usuario activo.
  async function guardarJuego(datos) {
    setOperacion('guardar')
    setError('')
    setAviso('')
    try {
      if (datos.juego === 'Roblox') {
        await guardarTelefonoRoblox(usuario.usuario, datos.telefonoContacto, usuario.testing)
        setTelefonoRoblox(datos.telefonoContacto)
      } else if (juegoEnEdicion) await actualizarDatoJuego(usuario.usuario, juegoEnEdicion, datos, usuario.testing)
      else await crearDatoJuego(usuario.usuario, datos, usuario.testing)
      setAviso(datos.juego === 'Roblox' ? 'El teléfono para códigos QR se guardó.' : juegoEnEdicion ? 'Los datos del juego se actualizaron.' : 'El juego se agregó correctamente.')
      setDialogoAbierto(false)
      setJuegoEnEdicion(null)
    } catch (errorGuardar) {
      const mensaje = errorGuardar.message || 'No se pudieron guardar los datos del juego. Revisa los permisos de Firebase e inténtalo de nuevo.'
      setError(mensaje)
      throw new Error(mensaje, { cause: errorGuardar })
    } finally {
      setOperacion('')
    }
  }

  // Elimina solo el ID o la cuenta seleccionados.
  async function confirmarEliminacion() {
    if (!juegoAEliminar) return
    setOperacion('eliminar')
    setErrorEliminar('')
    try {
      await eliminarDatoJuego(usuario.usuario, juegoAEliminar, usuario.testing)
      setAviso(`Se eliminó el dato de ${juegoAEliminar.juego}.`)
      setJuegoAEliminar(null)
    } catch {
      setErrorEliminar('No se pudo eliminar este dato. Inténtalo de nuevo.')
    } finally {
      setOperacion('')
    }
  }

  function abrirNuevo() {
    setJuegoEnEdicion(null)
    setError('')
    setDialogoAbierto(true)
  }

  function abrirEdicion(registro) {
    setJuegoEnEdicion(registro)
    setError('')
    setDialogoAbierto(true)
  }

  return <section className="games-page" aria-labelledby="games-title">
    <header className="games-heading">
      <div><RotuloModulo icono={Gamepad2}>JUEGOS</RotuloModulo><h1 id="games-title">Juegos</h1><p>Administra tus IDs y el teléfono para coordinar recargas por QR.</p></div>
      <button className="button button-primary games-add-button" type="button" onClick={abrirNuevo} disabled={cargando}><Plus size={18} /> Agregar juego</button>
    </header>

    <div className="games-stats" aria-label="Resumen de juegos guardados">
      <article><span>Datos guardados</span><strong>{registrosConTelefono.length}</strong></article>
      {cantidadesPorJuego.map((juego) => <article key={juego.carpeta}><span>{juego.nombre}</span><strong>{juego.cantidad}</strong></article>)}
    </div>

    <div className="games-toolbar">
      <label className="games-search"><Search size={18} /><span className="sr-only">Buscar IDs o cuentas</span><input type="search" value={busqueda} onChange={(evento) => { setBusqueda(evento.target.value); setPagina(1) }} placeholder="Buscar por juego, usuario o ID" /></label>
      <label className="games-filter"><span>Juego</span><select value={filtroJuego} onChange={(evento) => { setFiltroJuego(evento.target.value); setPagina(1) }}><option value="todos">Todos</option>{JUEGOS.map((juego) => <option key={juego.carpeta} value={juego.nombre}>{juego.nombre}</option>)}</select></label>
    </div>

    {aviso && <p className="games-notice" role="status">{aviso}</p>}
    {error && <p className="client-error" role="alert">{error}</p>}
    {cargando ? <p className="client-loading" role="status">Cargando juegos…</p> : registrosVisibles.length ? <>
      <div className="games-grid" aria-live="polite">
        {registrosDePagina.map((registro) => <article className="game-card service-card" key={`${registro.carpetaJuego}-${registro.id}`}>
          <header className="game-card-header">
            <span className="game-card-icon tono-icono-morado"><Gamepad2 size={22} /></span>
          <div className="game-card-title service-card-title"><h2>{registro.juego}</h2><span className="game-status">{registro.tipoDato === 'telefono' ? 'Contacto QR guardado' : 'ID guardado'}</span></div>
          </header>
          <div className="service-card-data"><DatosDelJuego registro={registro} /></div>
          <footer className="game-card-actions service-card-actions">
            <button className="game-action game-edit-action" type="button" aria-label={`Editar dato de ${registro.juego}`} title={registro.cacheIncompleto ? 'Disponible al terminar la sincronización' : 'Editar juego'} onClick={() => abrirEdicion(registro)} disabled={Boolean(operacion) || Boolean(registro.cacheIncompleto)}><Pencil size={17} /><span>Editar</span></button>
            <button className="game-action game-remove-action" type="button" aria-label={`Eliminar dato de ${registro.juego}`} title="Eliminar dato" onClick={() => { setErrorEliminar(''); setJuegoAEliminar(registro) }} disabled={Boolean(operacion)}><Trash2 size={17} /><span>Eliminar</span></button>
          </footer>
        </article>)}
      </div>
      <nav className="client-pagination" aria-label="Paginación de juegos">
        <p aria-live="polite">Mostrando <strong>{inicio + 1}–{fin}</strong> de <strong>{registrosVisibles.length}</strong> datos</p>
        <div className="client-pagination-controls">
          <button type="button" aria-label="Página anterior" onClick={() => setPagina(paginaActual - 1)} disabled={paginaActual <= 1}><ChevronLeft size={18} /></button>
          <span>Página {paginaActual} de {totalPaginas}</span>
          <button type="button" aria-label="Página siguiente" onClick={() => setPagina(paginaActual + 1)} disabled={paginaActual >= totalPaginas}><ChevronRight size={18} /></button>
        </div>
      </nav>
    </> : <div className="games-empty"><Gamepad2 size={27} /><strong>{registrosConTelefono.length ? 'No hay coincidencias' : 'Todavía no hay datos de juego'}</strong><p>{registrosConTelefono.length ? 'Prueba otra búsqueda o selecciona otro juego.' : 'Agrega un ID o el teléfono que usarás para coordinar códigos QR.'}</p>{!registrosConTelefono.length && <button className="button button-primary" type="button" onClick={abrirNuevo}><Plus size={17} /> Agregar juego</button>}</div>}

    <DialogoJuego key={`${juegoEnEdicion?.carpetaJuego || 'nuevo'}-${juegoEnEdicion?.id || ''}-${dialogoAbierto}`} abierta={dialogoAbierto} juegoGuardado={juegoEnEdicion} telefonoRobloxGuardado={telefonoRoblox} guardando={operacion === 'guardar'} error={error} alGuardar={guardarJuego} alCerrar={() => { setDialogoAbierto(false); setJuegoEnEdicion(null) }} />
    <DialogoEliminarJuego juego={juegoAEliminar} eliminando={operacion === 'eliminar'} error={errorEliminar} alConfirmar={confirmarEliminacion} alCerrar={() => setJuegoAEliminar(null)} />
  </section>
}
