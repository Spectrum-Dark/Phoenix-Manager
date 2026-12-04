import { useEffect, useMemo, useState } from 'react'
import { BadgeCheck, CalendarDays, FlaskConical, UserRound } from 'lucide-react'
import ControlesPaginacion from '../../componentes/aplicacion/ControlesPaginacion.jsx'
import DialogoSolicitud from '../../componentes/aplicacion/DialogoSolicitud.jsx'
import RotuloModulo from '../../componentes/aplicacion/RotuloModulo.jsx'
import { observarClientes, observarClientesTesting } from '../../servicios/clientes.js'
import { actualizarEstadoSolicitudTesting, observarSolicitudesCliente, obtenerEstadosSolicitudTesting, obtenerSolicitudesDeCliente } from '../../servicios/solicitudes.js'

const TAMANO_PAGINA = 6
const ESTADOS = ['En espera', 'Procesando', 'Completado', 'Rechazada']
const CLAVE_USUARIO_TESTING = 'phoenix-manager-testing-usuario-seleccionado'
const formatoCordobas = new Intl.NumberFormat('es-NI', { style: 'currency', currency: 'NIO' })
const formatoDolares = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

// Previsualiza las solicitudes originales del usuario seleccionado sin modificarlas.
export default function Testing() {
  const [clientes, setClientes] = useState([])
  const [clientesTesting, setClientesTesting] = useState([])
  const [clienteId, setClienteId] = useState(() => {
    try { return window.localStorage.getItem(CLAVE_USUARIO_TESTING) || '' } catch { return '' }
  })
  const [solicitudesDelCliente, setSolicitudesDelCliente] = useState({ usuario: '', lista: [] })
  const [solicitudesPrueba, setSolicitudesPrueba] = useState({ usuario: '', lista: [] })
  const [estadosVista, setEstadosVista] = useState({ usuario: '', datos: {} })
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [solicitudDetalle, setSolicitudDetalle] = useState(null)
  const [pagina, setPagina] = useState(1)

  useEffect(() => {
    const detenerClientes = observarClientes(setClientes, () => {})
    const detenerTesting = observarClientesTesting(setClientesTesting, () => {})
    return () => { detenerClientes(); detenerTesting() }
  }, [])

  const clientesDisponibles = useMemo(() => {
    const unicos = new Map()
    ;[...clientes, ...clientesTesting].forEach((cliente) => unicos.set(cliente.usuario, cliente))
    return [...unicos.values()].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'))
  }, [clientes, clientesTesting])
  const clienteActivo = clientesDisponibles.find((cliente) => cliente.usuario === clienteId)

  useEffect(() => {
    if (!clienteId) {
      setSolicitudesDelCliente({ usuario: '', lista: [] })
      setSolicitudesPrueba({ usuario: '', lista: [] })
      setEstadosVista({ usuario: '', datos: {} })
      setCargando(false)
      setError('')
      return undefined
    }
    let activa = true
    setCargando(true)
    setError('')
    setSolicitudesDelCliente({ usuario: clienteId, lista: [] })
    setSolicitudesPrueba({ usuario: clienteId, lista: [] })
    setEstadosVista({ usuario: clienteId, datos: {} })
    let detenerPruebas = () => {}
    try {
      detenerPruebas = observarSolicitudesCliente(clienteId, (lista) => {
        if (activa) setSolicitudesPrueba({ usuario: clienteId, lista })
      }, () => {
        if (activa) setError('No se pudieron cargar las solicitudes enviadas en Testing.')
      }, true)
    } catch {
      setError('No se pudieron cargar las solicitudes enviadas en Testing.')
    }
    Promise.all([obtenerSolicitudesDeCliente(clienteId), obtenerEstadosSolicitudTesting(clienteId)]).then(([lista, estados]) => {
      if (!activa) return
      setSolicitudesDelCliente({ usuario: clienteId, lista })
      setEstadosVista({ usuario: clienteId, datos: estados })
    }).catch(() => {
      if (!activa) return
      setError('No se pudieron cargar las solicitudes originales de este usuario.')
    }).finally(() => {
      if (activa) setCargando(false)
    })
    return () => { activa = false; detenerPruebas() }
  }, [clienteId])

  async function cambiarEstadoVista(solicitud, estado) {
    if (!clienteActivo || ocupado || solicitud.estado === estado) return
    setOcupado(true)
    setError('')
    setAviso('')
    try {
      await actualizarEstadoSolicitudTesting(clienteActivo.usuario, solicitud.id, estado)
      setEstadosVista((actual) => ({
        ...actual,
        usuario: clienteActivo.usuario,
        datos: { ...actual.datos, [solicitud.id]: { status: estado } },
      }))
      setSolicitudDetalle((actual) => actual?.id === solicitud.id
        ? { ...actual, estado, estadoPrevisualizado: estado !== actual.estadoOriginal }
        : actual)
      setAviso('Estado de previsualización actualizado. La solicitud original no cambió.')
    } catch (errorEstado) {
      setError(errorEstado.message || 'No se pudo guardar el estado de previsualización.')
    } finally {
      setOcupado(false)
    }
  }

  const solicitudes = useMemo(() => {
    const originales = solicitudesDelCliente.usuario === clienteId ? solicitudesDelCliente.lista : []
    const enviadasEnTesting = solicitudesPrueba.usuario === clienteId ? solicitudesPrueba.lista : []
    const porId = new Map(originales.map((item) => [item.id, item]))
    enviadasEnTesting.forEach((item) => {
      if (!porId.has(item.id)) porId.set(item.id, { ...item, solicitudPrueba: true })
    })
    const estados = estadosVista.usuario === clienteId ? estadosVista.datos : {}
    return [...porId.values()].map((item) => {
      const estadoOriginal = item.estadoOriginal || item.estado
      const estado = estados[item.id]?.status || item.estado
      return { ...item, estadoOriginal, estado, estadoPrevisualizado: estado !== estadoOriginal }
    }).sort((a, b) => b.creadaEn - a.creadaEn)
  }, [clienteId, estadosVista, solicitudesDelCliente, solicitudesPrueba])
  const totalPaginas = Math.max(1, Math.ceil(solicitudes.length / TAMANO_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas)
  const inicio = solicitudes.length ? (paginaActual - 1) * TAMANO_PAGINA : 0
  const fin = Math.min(inicio + TAMANO_PAGINA, solicitudes.length)
  const solicitudesPagina = solicitudes.slice(inicio, fin)

  function seleccionarCliente(usuarioSeleccionado) {
    setClienteId(usuarioSeleccionado)
    setPagina(1)
    try {
      if (usuarioSeleccionado) window.localStorage.setItem(CLAVE_USUARIO_TESTING, usuarioSeleccionado)
      else window.localStorage.removeItem(CLAVE_USUARIO_TESTING)
    } catch { /* La selección permanece activa aunque el navegador no permita guardarla. */ }
  }

  return <section className="testing-page" aria-labelledby="testing-title">
    <header className="requests-heading">
      <div><RotuloModulo icono={FlaskConical}>VISTA PREVIA</RotuloModulo><h1 id="testing-title">Testing</h1><p>Revisa solicitudes reales sin modificar los datos originales.</p></div>
      <span className="testing-safe"><BadgeCheck size={16} /> Previsualización aislada</span>
    </header>

    <div className="testing-notice"><FlaskConical size={19} /><div><strong>Solicitudes originales</strong><p>Los detalles vienen de la solicitud real. Los cambios de estado se guardan solo en Testing; la solicitud original permanece intacta.</p></div></div>

    <div className="testing-layout">
      <aside className="testing-client-panel">
        <label htmlFor="testing-client">Usuario</label>
        <div className="testing-select-wrap"><UserRound size={17} /><select id="testing-client" value={clienteId} onChange={(evento) => seleccionarCliente(evento.target.value)}><option value="">Selecciona un usuario</option>{clientesDisponibles.map((cliente) => <option key={cliente.usuario} value={cliente.usuario}>@{cliente.usuario}</option>)}</select></div>
        {clienteActivo && <div className="testing-selected-client"><span className="avatar avatar-green">{clienteId.slice(0, 2).toUpperCase()}</span><div><strong>@{clienteActivo.usuario}</strong><small>Solicitudes originales</small></div></div>}
      </aside>

      <div className="testing-workspace">
        <div className="testing-list-heading"><div><h2>Solicitudes de @{clienteId || 'usuario'}</h2><p>{solicitudes.length} {solicitudes.length === 1 ? 'solicitud' : 'solicitudes'} · originales y enviadas en Testing</p></div></div>

        {error && <p className="client-error" role="alert">{error}</p>}
        {aviso && <p className="games-notice" role="status">{aviso}</p>}
        {cargando ? <p className="client-loading" role="status">Cargando solicitudes originales…</p> : !clienteActivo ? <div className="requests-empty"><UserRound size={24} /><strong>Selecciona un usuario</strong><p>Verás aquí sus solicitudes originales.</p></div> : solicitudesPagina.length ? <div className="testing-cases">{solicitudesPagina.map((item) => {
          const fecha = item.creadaEn ? new Date(item.creadaEn).toLocaleString('es-NI', { dateStyle: 'medium', timeStyle: 'short' }) : 'Fecha no disponible'
          const claseEstado = item.estado === 'En espera' ? 'is-pending' : item.estado === 'Procesando' ? 'is-processing' : item.estado === 'Completado' ? 'is-completed' : 'is-rejected'
          return <article className="testing-case" key={item.id}>
            <header className="testing-case-top"><div><span className="testing-case-game">{item.juego}</span><small>{item.solicitudPrueba ? 'Enviada en Testing' : 'Solicitud original'} · {formatoCordobas.format(item.montoCordobas)} · {formatoDolares.format(item.montoDolares)}</small></div><span className={`request-status ${claseEstado}`}><i />{item.estado}</span></header>
            <p className="testing-original-date"><CalendarDays size={14} />{fecha}</p>
            <ul className="testing-original-destinations">{item.destinos.map((destino, indice) => <li key={`${destino.idJugador}-${indice}`}><span>{destino.idJugador || 'Sin identificador'}</span><small>{formatoCordobas.format(destino.montoCordobas)} · {formatoDolares.format(destino.montoDolares)}</small></li>)}</ul>
            <footer className="testing-original-payment"><span>{item.metodoPago || 'Sin método de pago'}</span>{item.cuentaPago && <small>{item.cuentaPago}</small>}</footer>
            {item.estadoPrevisualizado && <p className="testing-preview-state-note">Vista: {item.estado} · Original: {item.estadoOriginal}</p>}
            <div className="testing-case-actions"><button type="button" className="button button-outline" onClick={() => setSolicitudDetalle(item)}>Ver detalles</button><label className="testing-state-label" htmlFor={`testing-preview-state-${item.id}`}>Estado de previsualización<select id={`testing-preview-state-${item.id}`} value={item.estado} disabled={ocupado} onChange={(evento) => cambiarEstadoVista(item, evento.target.value)}>{ESTADOS.map((estado) => <option key={estado}>{estado}</option>)}</select></label></div>
          </article>
        })}</div> : <div className="requests-empty"><FlaskConical size={24} /><strong>No hay solicitudes</strong><p>Este usuario todavía no tiene solicitudes originales ni enviadas en Testing.</p></div>}

        {clienteActivo && solicitudes.length > 0 && <ControlesPaginacion pagina={paginaActual} totalPaginas={totalPaginas} inicio={inicio} fin={fin} total={solicitudes.length} entidad="solicitudes" alCambiar={setPagina} />}
      </div>
    </div>
    <DialogoSolicitud solicitud={solicitudDetalle} alCerrar={() => setSolicitudDetalle(null)} />
  </section>
}
