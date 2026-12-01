import { useEffect, useMemo, useState } from 'react'
import { BadgeCheck, CircleX, Clock3, History, LoaderCircle, Search } from 'lucide-react'
import ControlesPaginacion from '../../componentes/aplicacion/ControlesPaginacion.jsx'
import DialogoSolicitud from '../../componentes/aplicacion/DialogoSolicitud.jsx'
import RotuloModulo from '../../componentes/aplicacion/RotuloModulo.jsx'
import { claseEstadoSolicitud, observarSolicitudesClientesActivos, observarSolicitudesCliente } from '../../servicios/solicitudes.js'

const TAMANO_PAGINA = 10
const ESTADOS_MOVIMIENTO_CLIENTE = ['Todos', 'En espera', 'Procesando', 'Completado', 'Rechazada']
const ESTADOS_MOVIMIENTO_ADMIN = ESTADOS_MOVIMIENTO_CLIENTE
const formatoCordobas = new Intl.NumberFormat('es-NI', { style: 'currency', currency: 'NIO' })
const formatoDolares = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

// Consulta los cuatro estados de solicitud para clientes y administradores.
export default function Movimientos({ usuario }) {
  const [solicitudes, setSolicitudes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('Todos')
  const [pagina, setPagina] = useState(1)
  const [solicitudSeleccionada, setSolicitudSeleccionada] = useState(null)
  const esAdmin = usuario.rol === 'admin'
  const estadosFiltro = esAdmin ? ESTADOS_MOVIMIENTO_ADMIN : ESTADOS_MOVIMIENTO_CLIENTE

  // El admin escucha todas las solicitudes; el cliente solo las rutas de su cuenta.
  useEffect(() => {
    let activa = true
    let detener = () => {}
    try {
      const observar = usuario.rol === 'admin'
        ? observarSolicitudesClientesActivos
        : (alCambiar, alFallar) => observarSolicitudesCliente(usuario.usuario, alCambiar, alFallar, usuario.testing)
      detener = observar((lista) => {
        if (!activa) return
        setSolicitudes(lista)
        setCargando(false)
        setError('')
      }, () => {
        if (!activa) return
        setError('No se pudieron cargar los movimientos. Revisa la conexión y los permisos de Realtime Database.')
        setCargando(false)
      })
    } catch {
      queueMicrotask(() => {
        if (!activa) return
        setError('No se pudo conectar con Realtime Database. Revisa la configuración de Firebase.')
        setCargando(false)
      })
    }
    return () => { activa = false; detener() }
  }, [usuario.rol, usuario.usuario, usuario.testing])

  const movimientos = useMemo(() => solicitudes.filter((item) => ['En espera', 'Procesando', 'Completado', 'Rechazada'].includes(item.estado)), [solicitudes])
  const conteos = {
    Todos: movimientos.length,
    'En espera': movimientos.filter((item) => item.estado === 'En espera').length,
    Procesando: movimientos.filter((item) => item.estado === 'Procesando').length,
    Completado: movimientos.filter((item) => item.estado === 'Completado').length,
    Rechazada: movimientos.filter((item) => item.estado === 'Rechazada').length,
  }
  const visibles = useMemo(() => {
    const consulta = busqueda.trim().toLocaleLowerCase()
    return movimientos.filter((item) => {
      const coincideEstado = filtroEstado === 'Todos' || item.estado === filtroEstado
      const contenido = `${item.clienteNombre} ${item.clienteUsuario} ${item.juego} ${item.idJugador} ${item.metodoPago} ${item.id}`.toLocaleLowerCase()
      return coincideEstado && contenido.includes(consulta)
    })
  }, [busqueda, filtroEstado, movimientos])
  const totalPaginas = Math.max(1, Math.ceil(visibles.length / TAMANO_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas)
  const inicio = visibles.length ? (paginaActual - 1) * TAMANO_PAGINA : 0
  const fin = Math.min(inicio + TAMANO_PAGINA, visibles.length)
  const movimientosPagina = visibles.slice(inicio, fin)

  const resumen = [
    { etiqueta: 'En espera', valor: conteos['En espera'], icono: Clock3, tono: 'is-pending tono-ambar' },
    { etiqueta: 'Procesando', valor: conteos.Procesando, icono: LoaderCircle, tono: 'is-processing tono-azul' },
    { etiqueta: 'Completado', valor: conteos.Completado, icono: BadgeCheck, tono: 'is-completed tono-lima' },
    { etiqueta: 'Rechazada', valor: conteos.Rechazada, icono: CircleX, tono: 'is-rejected tono-ambar' },
  ]

  return <section className="movements-page" aria-labelledby="movements-title">
    <header className="requests-heading"><div><RotuloModulo icono={History}>MOVIMIENTOS</RotuloModulo><h1 id="movements-title">Movimientos</h1><p>{esAdmin ? 'Historial de solicitudes en sus cuatro estados.' : 'Consulta el estado y los detalles de tus solicitudes.'}</p></div><span className="requests-total"><History size={17} />{movimientos.length} {movimientos.length === 1 ? 'movimiento' : 'movimientos'}</span></header>

    <div className="requests-stats movement-stats" aria-label="Resumen de movimientos">
      {resumen.map(({ etiqueta, valor, icono: Icono, tono }) => <article className={`requests-stat ${tono}`} key={etiqueta}><span><Icono size={16} />{etiqueta}</span><strong>{valor}</strong></article>)}
    </div>

    <div className="requests-toolbar"><label className="requests-search"><Search size={18} /><span className="sr-only">Buscar movimientos</span><input type="search" value={busqueda} onChange={(evento) => { setBusqueda(evento.target.value); setPagina(1) }} placeholder={esAdmin ? 'Buscar cliente, juego o ID' : 'Buscar juego o ID'} /></label><div className="requests-filters" role="group" aria-label="Filtrar movimientos por resultado">{estadosFiltro.map((estado) => <button type="button" key={estado} aria-pressed={filtroEstado === estado} className={filtroEstado === estado ? 'is-selected' : ''} onClick={() => { setFiltroEstado(estado); setPagina(1) }}>{estado}<span>{conteos[estado]}</span></button>)}</div></div>

    {error && <p className="requests-error" role="alert">{error}</p>}
    {cargando ? <p className="requests-loading" role="status">Cargando movimientos…</p> : movimientosPagina.length ? <div className="requests-grid movement-grid" aria-live="polite">
      {movimientosPagina.map((movimiento) => {
        const clave = `${movimiento.clienteUsuario}-${movimiento.id}`
        const claseEstado = claseEstadoSolicitud(movimiento.estado)
        const fecha = movimiento.creadaEn ? new Date(movimiento.creadaEn).toLocaleDateString('es-NI', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Fecha sin dato'
        const destinosVisibles = movimiento.destinos.slice(0, 2).map((destino, indice) => {
          const tipoRecarga = destino.tipoRecarga ?? destino.rechargeType
          const niveles = destino.nivelesPase ?? destino.passLevels ?? []
          const esSolicitudQr = destino.accountType === 'qr' || destino.tipoCuenta === 'qr' || destino.idJugador?.toLocaleLowerCase() === 'solicitud de qr'
          const detalle = tipoRecarga === 'pase'
            ? `Pase · Niveles ${niveles.join(', ') || 'seleccionados'}`
            : movimiento.juego === 'Free Fire'
              ? 'Diamantes'
              : movimiento.juego === 'Roblox'
                ? esSolicitudQr ? 'Solicitud de QR' : 'Cuenta de Roblox'
                : 'ID de jugador'
          return {
            clave: `${destino.idJugador || destino.usuarioRoblox || indice}-${indice}`,
            identificador: destino.idJugador || destino.usuarioRoblox || 'Sin identificador',
            detalle,
            indice,
          }
        })
        const referencia = String(movimiento.id || 'sin referencia').slice(-8).toLocaleUpperCase()
        return <article className={`request-card movement-card ${esAdmin ? '' : 'is-client'}`} key={clave}>
          <header className="request-card-head"><span className="request-card-icon tono-icono-ambar"><History size={20} /></span><div className="request-card-client"><h2>{esAdmin ? movimiento.clienteNombre : movimiento.juego}</h2><p>{esAdmin ? `@${movimiento.clienteUsuario}` : `${movimiento.destinos.length} ${movimiento.destinos.length === 1 ? 'dato' : 'datos'} · ${fecha}`}</p></div>{esAdmin && <span className={`request-status ${claseEstado}`}><i />{movimiento.estado}</span>}</header>
          {esAdmin ? <div className="request-card-data"><div><span>Juego</span><strong>{movimiento.juego}</strong></div><div><span>IDs de jugador</span><strong>{movimiento.destinos.length || 'Sin IDs'}</strong></div><div><span>Total en córdobas</span><strong>{formatoCordobas.format(movimiento.montoCordobas)}</strong></div><div><span>Equivalente en dólares</span><strong>{formatoDolares.format(movimiento.montoDolares)}</strong></div><div><span>Método de pago</span><strong>{movimiento.metodoPago || 'No indicado'}</strong></div><div><span>Fecha recibida</span><strong>{fecha}</strong></div></div> : <>
            <div className="client-movement-summary"><span className={`client-dashboard-status ${claseEstado}`}><i />{movimiento.estado}</span><span className="client-movement-payment">{movimiento.metodoPago || 'Sin método'} · {movimiento.destinos.length} {movimiento.destinos.length === 1 ? 'dato' : 'datos'}</span><strong>{formatoCordobas.format(movimiento.montoCordobas)}</strong></div>
            <div className="client-movement-destinations" aria-label="Destinos de la solicitud">
              {destinosVisibles.map((destino) => <div key={destino.clave}><span>{destino.indice === 0 ? 'Destino 1' : 'Destino 2'}</span><strong>{destino.identificador}</strong><small>{destino.detalle}</small></div>)}
              {movimiento.destinos.length > destinosVisibles.length && <p>+ {movimiento.destinos.length - destinosVisibles.length} {movimiento.destinos.length - destinosVisibles.length === 1 ? 'destino más' : 'destinos más'}</p>}
            </div>
            <p className="client-movement-reference"><span>Referencia</span><strong>#{referencia}</strong></p>
          </>}
          <button className="request-details-button" type="button" onClick={() => setSolicitudSeleccionada(movimiento)}>{esAdmin ? 'Ver IDs y detalles' : 'Ver detalles'}</button>
        </article>
      })}
    </div> : <div className="requests-empty"><History size={25} /><strong>{error ? 'No se pudo cargar el historial' : movimientos.length ? 'No hay movimientos en este filtro' : esAdmin ? 'El historial está vacío' : 'Aún no tienes movimientos'}</strong><p>{movimientos.length ? 'Prueba otra búsqueda o selecciona otro estado.' : esAdmin ? 'Todas las solicitudes activas e históricas aparecerán aquí.' : 'Las solicitudes que envíes aparecerán aquí con su estado y detalles.'}</p></div>}

    {!cargando && visibles.length > 0 && <ControlesPaginacion pagina={paginaActual} totalPaginas={totalPaginas} inicio={inicio} fin={fin} total={visibles.length} entidad="movimientos" alCambiar={setPagina} />}

    <DialogoSolicitud solicitud={solicitudSeleccionada} alCerrar={() => setSolicitudSeleccionada(null)} mostrarCalculos={esAdmin} />
  </section>
}
