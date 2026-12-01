import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, KeyRound, Search, ToggleLeft, ToggleRight, Trash2, UsersRound } from 'lucide-react'
import DialogoEliminarCliente from '../../componentes/aplicacion/DialogoEliminarCliente.jsx'
import DialogoRestablecerContrasenaCliente from '../../componentes/aplicacion/DialogoRestablecerContrasenaCliente.jsx'
import DialogoConfirmacion from '../../componentes/aplicacion/DialogoConfirmacion.jsx'
import RotuloModulo from '../../componentes/aplicacion/RotuloModulo.jsx'
import { actualizarEstadoCliente, eliminarCliente, observarClientes } from '../../servicios/clientes.js'

const TAMANO_PAGINA = 10

// Gestiona el listado de clientes, los filtros y las acciones de cuenta.
export default function Clientes() {
  const [clientes, setClientes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('todos')
  const [pagina, setPagina] = useState(1)
  const [usuarioOcupado, setUsuarioOcupado] = useState('')
  const [clienteAEliminar, setClienteAEliminar] = useState(null)
  const [clienteContrasena, setClienteContrasena] = useState(null)
  const [avisoContrasena, setAvisoContrasena] = useState('')
  const [confirmacionEstado, setConfirmacionEstado] = useState(null)
  const [errorEliminar, setErrorEliminar] = useState('')

  // Mantiene la lista sincronizada con los perfiles de clientes en Firebase.
  useEffect(() => {
    let activo = true
    let detener = () => {}
    try {
      detener = observarClientes((lista) => {
        setClientes(lista)
        setCargando(false)
        setError('')
      }, () => {
        setError('No se pudieron cargar los clientes. Revisa tu conexión y los permisos de Realtime Database.')
        setCargando(false)
      })
    } catch {
      queueMicrotask(() => {
        if (!activo) return
        setError('No se pudieron conectar los clientes con Realtime Database.')
        setCargando(false)
      })
    }
    return () => { activo = false; detener() }
  }, [])

  // Busca por nombre, usuario o ID y aplica el filtro de estado seleccionado.
  const consulta = busqueda.trim().toLocaleLowerCase()
  const visibles = clientes.filter((cliente) => {
    const coincideTexto = `${cliente.nombre || ''} ${cliente.usuario || ''} ${cliente.userId || ''}`.toLocaleLowerCase().includes(consulta)
    const estado = cliente.estado === 'inactivo' ? 'inactivo' : 'activo'
    return coincideTexto && (filtroEstado === 'todos' || estado === filtroEstado)
  })
  const totalPaginas = Math.max(1, Math.ceil(visibles.length / TAMANO_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas)
  const inicio = visibles.length ? (paginaActual - 1) * TAMANO_PAGINA : 0
  const fin = Math.min(inicio + TAMANO_PAGINA, visibles.length)
  const clientesDePagina = visibles.slice(inicio, fin)
  const activos = clientes.filter((cliente) => cliente.estado !== 'inactivo').length
  const inactivos = clientes.length - activos

  // Cambia el estado en el perfil y en la credencial de acceso del cliente.
  async function cambiarEstado(cliente) {
    const nuevoEstado = cliente.estado === 'inactivo' ? 'activo' : 'inactivo'
    setUsuarioOcupado(cliente.usuario)
    setError('')
    try { await actualizarEstadoCliente(cliente.usuario, nuevoEstado) }
    finally { setUsuarioOcupado('') }
  }

  // Elimina solo después de confirmar el perfil seleccionado en el diálogo.
  async function confirmarEliminacion() {
    if (!clienteAEliminar) return
    const usuario = clienteAEliminar.usuario
    setUsuarioOcupado(usuario)
    setErrorEliminar('')
    try {
      await eliminarCliente(usuario)
      setClienteAEliminar(null)
    } catch {
      setErrorEliminar(`No se pudo eliminar a @${usuario}. Inténtalo de nuevo.`)
    } finally {
      setUsuarioOcupado('')
    }
  }

  return <section className="clients-page" aria-labelledby="clients-title">
    <header className="clients-heading">
      <div className="clients-title-block"><div><RotuloModulo icono={UsersRound}>CLIENTES</RotuloModulo><h1 id="clients-title">Clientes</h1><p>Consulta cuentas y administra su acceso.</p></div></div>
      <span className="clients-total"><UsersRound size={17} /> {clientes.length} {clientes.length === 1 ? 'cliente' : 'clientes'}</span>
    </header>

    <div className="client-stats" aria-label="Resumen de clientes">
      <article><span>Total de clientes</span><strong>{clientes.length}</strong></article>
      <article><span>Cuentas activas</span><strong>{activos}</strong></article>
      <article><span>Cuentas inactivas</span><strong>{inactivos}</strong></article>
    </div>
    {avisoContrasena && <p className="client-password-notice" role="status">{avisoContrasena}</p>}

    <div className="client-toolbar">
      <label className="client-search"><Search size={17} /><span className="sr-only">Buscar clientes</span><input type="search" value={busqueda} onChange={(evento) => { setBusqueda(evento.target.value); setPagina(1) }} placeholder="Buscar por nombre, usuario o ID" /></label>
      <label className="client-filter"><span>Estado</span><select value={filtroEstado} onChange={(evento) => { setFiltroEstado(evento.target.value); setPagina(1) }}><option value="todos">Todos</option><option value="activo">Activos</option><option value="inactivo">Inactivos</option></select></label>
    </div>

    {error && <p className="client-error" role="alert">{error}</p>}
    {cargando ? <p className="client-loading" role="status">Cargando clientes…</p> : visibles.length ? <div className="client-grid" aria-live="polite">
      {clientesDePagina.map((cliente) => {
        const inactivo = cliente.estado === 'inactivo'
        const ocupado = usuarioOcupado === cliente.usuario
        const iniciales = (cliente.nombre || cliente.usuario || 'CL').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((parte) => parte[0]).join('').toUpperCase()
        return <article className="client-card" key={cliente.userId || cliente.usuario}>
          <div className="client-card-head">
          <span className={`client-card-icon ${inactivo ? 'client-card-icon-inactive' : 'tono-icono-azul'}`} aria-hidden="true">{iniciales}</span>
          <div className="client-identity"><h2>{cliente.nombre || 'Sin nombre'}</h2><p>@{cliente.usuario}</p></div>
            <span className={`client-status ${inactivo ? 'is-inactive' : 'is-active'}`}><i />{inactivo ? 'Inactivo' : 'Activo'}</span>
          </div>
          <div className="client-card-id"><span>ID de cuenta</span><strong>{cliente.userId || '—'}</strong></div>
          <footer className="client-card-actions">
            <button className="client-action-button" type="button" aria-label={`Cambiar contraseña de ${cliente.nombre || cliente.usuario}`} title="Cambiar contraseña" onClick={() => { setAvisoContrasena(''); setClienteContrasena(cliente) }} disabled={ocupado}>
              <KeyRound size={17} /><span>Contraseña</span>
            </button>
            <button className="client-action-button" type="button" aria-label={inactivo ? `Activar cuenta de ${cliente.nombre || cliente.usuario}` : `Desactivar cuenta de ${cliente.nombre || cliente.usuario}`} title={inactivo ? 'Activar cuenta' : 'Desactivar cuenta'} onClick={() => setConfirmacionEstado({
              titulo: inactivo ? '¿Activar esta cuenta?' : '¿Desactivar esta cuenta?',
              descripcion: inactivo ? `@${cliente.usuario} podrá volver a iniciar sesión y sus solicitudes volverán a aparecer.` : `@${cliente.usuario} perderá temporalmente el acceso y sus solicitudes se ocultarán hasta que reactives la cuenta.`,
              textoConfirmar: inactivo ? 'Activar cuenta' : 'Desactivar cuenta',
              tono: inactivo ? 'success' : 'warning',
              confirmar: () => cambiarEstado(cliente),
            })} disabled={ocupado}>
              {inactivo ? <ToggleLeft size={17} /> : <ToggleRight size={17} />}<span>{inactivo ? 'Activar' : 'Desactivar'}</span>
            </button>
            <button className="client-action-button client-action-delete" type="button" aria-label={`Eliminar a ${cliente.nombre || cliente.usuario}`} title="Eliminar cliente" disabled={ocupado} onClick={() => { setErrorEliminar(''); setClienteAEliminar(cliente) }}><Trash2 size={17} /><span>Eliminar</span></button>
          </footer>
        </article>
      })}
    </div> : <div className="client-empty"><UsersRound size={24} /><strong>{clientes.length ? 'No hay coincidencias' : 'Aún no hay clientes'}</strong><p>{clientes.length ? 'Prueba con otro nombre, usuario o estado.' : 'Las cuentas con rol client aparecerán aquí.'}</p></div>}

    {!cargando && visibles.length > 0 && <nav className="client-pagination" aria-label="Paginación de clientes">
      <p aria-live="polite">Mostrando <strong>{inicio + 1}–{fin}</strong> de <strong>{visibles.length}</strong> clientes</p>
      <div className="client-pagination-controls">
        <button type="button" aria-label="Página anterior" onClick={() => setPagina(paginaActual - 1)} disabled={paginaActual <= 1}><ChevronLeft size={17} /></button>
        <span>Página {paginaActual} de {totalPaginas}</span>
        <button type="button" aria-label="Página siguiente" onClick={() => setPagina(paginaActual + 1)} disabled={paginaActual >= totalPaginas}><ChevronRight size={17} /></button>
      </div>
    </nav>}

    <DialogoEliminarCliente cliente={clienteAEliminar} ocupado={Boolean(clienteAEliminar && usuarioOcupado === clienteAEliminar.usuario)} error={errorEliminar} alConfirmar={confirmarEliminacion} alCerrar={() => setClienteAEliminar(null)} />
    <DialogoRestablecerContrasenaCliente cliente={clienteContrasena} alCerrar={() => setClienteContrasena(null)} alCompletar={setAvisoContrasena} />
    <DialogoConfirmacion confirmacion={confirmacionEstado} alCerrar={() => setConfirmacionEstado(null)} />
  </section>
}
