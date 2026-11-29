import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, CircleDollarSign, Clock3, Gem, Gamepad2, History, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import ControlesPaginacion from '../../componentes/aplicacion/ControlesPaginacion.jsx'
import RotuloModulo from '../../componentes/aplicacion/RotuloModulo.jsx'
import { formatoCordobas } from '../../servicios/formatoMoneda.js'
import { observarSolicitudesCliente } from '../../servicios/solicitudes.js'
import { resumirActividadCliente } from '../../servicios/resumenCliente.js'

const formatoNumero = new Intl.NumberFormat('es-NI')
const TAMANO_PAGINA = 10

// Muestra al cliente sus compras aprobadas, recompensas estimadas e historial reciente.
export default function DashboardCliente({ usuario }) {
  const [solicitudes, setSolicitudes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [paginaActividad, setPaginaActividad] = useState(1)

  // La escucha se limita a las rutas de solicitudes del usuario autenticado.
  useEffect(() => {
    let activa = true
    let detener = () => {}
    try {
      detener = observarSolicitudesCliente(usuario.usuario, (lista) => {
        if (!activa) return
        setSolicitudes(lista)
        setCargando(false)
        setError('')
      }, () => {
        if (!activa) return
        setError('No se pudo cargar tu actividad. Revisa la conexión con Realtime Database.')
        setCargando(false)
      })
    } catch {
      queueMicrotask(() => {
        if (!activa) return
        setError('No se pudo conectar con Realtime Database.')
        setCargando(false)
      })
    }
    return () => { activa = false; detener() }
  }, [usuario.usuario])

  const resumen = useMemo(() => resumirActividadCliente(solicitudes), [solicitudes])
  const paginasActividad = Math.max(1, Math.ceil(resumen.recientes.length / TAMANO_PAGINA))
  const paginaActual = Math.min(paginaActividad, paginasActividad)
  const inicioActividad = resumen.recientes.length ? (paginaActual - 1) * TAMANO_PAGINA : 0
  const finActividad = Math.min(inicioActividad + TAMANO_PAGINA, resumen.recientes.length)
  const actividadPagina = resumen.recientes.slice(inicioActividad, finActividad)
  const metricas = [
    { titulo: 'Total invertido', valor: formatoCordobas.format(resumen.invertido), nota: 'Solicitudes aprobadas', icono: CircleDollarSign, tono: 'lime' },
    { titulo: 'Diamantes recibidos', valor: formatoNumero.format(resumen.diamantes), nota: 'Free Fire · estimado', icono: Gem, tono: 'blue' },
    { titulo: 'Robux recibidos', valor: formatoNumero.format(resumen.robux), nota: 'Roblox · estimado', icono: Sparkles, tono: 'purple' },
    { titulo: 'Por revisar', valor: formatoNumero.format(resumen.pendientes), nota: 'Solicitudes en espera', icono: Clock3, tono: 'amber' },
  ]

  return <section className="finance-dashboard client-dashboard" aria-labelledby="client-dashboard-title">
    <header className="finance-dashboard-heading">
      <div><RotuloModulo icono={Gamepad2}>DASHBOARD</RotuloModulo><h1 id="client-dashboard-title">Hola, {usuario.nombre.split(' ')[0]}</h1><p>Aquí puedes revisar tus recargas y lo que has recibido.</p></div>
      <Link className="client-dashboard-action" to="/app/solicitudes">Nueva solicitud <ArrowUpRight size={17} /></Link>
    </header>

    {error && <p className="requests-error" role="alert">{error}</p>}
    <div className="metric-grid finance-metric-grid client-dashboard-metrics" aria-label="Resumen de actividad personal">
      {metricas.map((dato) => { const Icono = dato.icono; return <article className="metric-card" key={dato.titulo}>
        <div className="metric-top"><span>{dato.titulo}</span><span className={`metric-symbol ${dato.tono}`}><Icono size={18} strokeWidth={1.8} /></span></div>
        <div className="metric-value">{cargando ? '—' : dato.valor}</div>
        <div className="metric-foot"><span>{dato.nota}</span></div>
      </article>})}
    </div>

    <section className="panel-card client-dashboard-games" aria-labelledby="client-dashboard-games-title">
      <header className="finance-sales-heading"><div><h2 id="client-dashboard-games-title">Tu actividad por juego</h2><p>Montos de solicitudes aprobadas y recompensas estimadas.</p></div></header>
      <div className="client-dashboard-game-grid">
        {Object.entries(resumen.porJuego).map(([juego, datos]) => <article key={juego}>
          <div className="client-dashboard-game-head"><span className={`metric-symbol ${juego === 'Free Fire' ? 'blue' : juego === 'Roblox' ? 'purple' : 'amber'}`}><Gamepad2 size={18} /></span><h3>{juego}</h3></div>
          <div className="client-dashboard-game-info"><span>Invertido</span><strong>{formatoCordobas.format(datos.invertido)}</strong></div>
          <div className="client-dashboard-game-info"><span>Solicitudes aprobadas</span><strong>{datos.solicitudes}</strong></div>
          {juego === 'Free Fire' && <div className="client-dashboard-game-reward"><Gem size={16} /><span>{formatoNumero.format(datos.diamantes)} diamantes estimados</span></div>}
          {juego === 'Roblox' && <div className="client-dashboard-game-reward"><Sparkles size={16} /><span>{formatoNumero.format(datos.robux)} Robux estimados</span></div>}
          {juego === 'Blood Strike' && <div className="client-dashboard-game-reward is-pending"><span>Las recompensas se mostrarán al definir su tarifa.</span></div>}
        </article>)}
      </div>
    </section>

    <section className="panel-card finance-sales-panel client-dashboard-recent" aria-labelledby="client-dashboard-recent-title">
      <header className="finance-sales-heading"><div><h2 id="client-dashboard-recent-title">Actividad de solicitudes</h2><p>Consulta su estado y el monto de cada recarga.</p></div><Link to="/app/movimientos">Ver movimientos <ArrowUpRight size={15} /></Link></header>
      {cargando ? <p className="client-loading" role="status">Cargando tu actividad…</p> : resumen.recientes.length ? <div className="client-dashboard-activity-table-wrap" role="region" aria-label="Actividad reciente de solicitudes" tabIndex="0"><table className="client-dashboard-activity-table">
        <caption className="sr-only">Actividad reciente de solicitudes</caption>
        <thead><tr><th scope="col">Juego</th><th scope="col">Fecha</th><th scope="col">Destinos</th><th scope="col">Estado</th><th scope="col" className="client-dashboard-activity-amount-heading">Monto</th></tr></thead>
        <tbody>
        {actividadPagina.map((solicitud) => {
          const estado = solicitud.estado === 'Confirmada' ? 'Aprobada' : solicitud.estado === 'Rechazada' ? 'Rechazada' : 'En espera'
          const fecha = solicitud.creadaEn ? new Date(solicitud.creadaEn).toLocaleDateString('es-NI', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Fecha sin dato'
          const cantidadDatos = solicitud.destinos.length
          return <tr key={`${solicitud.clienteUsuario}-${solicitud.id}`}>
            <th scope="row" data-label="Juego"><span className="client-dashboard-activity-game"><span className="client-dashboard-recent-icon"><History size={17} /></span><strong>{solicitud.juego}</strong></span></th>
            <td data-label="Fecha">{fecha}</td>
            <td data-label="Destinos">{cantidadDatos} {cantidadDatos === 1 ? 'destino' : 'destinos'}</td>
            <td data-label="Estado"><span className={`client-dashboard-status ${solicitud.estado === 'Confirmada' ? 'is-approved' : solicitud.estado === 'Rechazada' ? 'is-rejected' : 'is-pending'}`}><i />{estado}</span></td>
            <td data-label="Monto" className="client-dashboard-activity-amount">{formatoCordobas.format(solicitud.montoCordobas)}</td>
          </tr>
        })}
        </tbody>
      </table></div> : <div className="finance-empty"><History size={24} /><strong>{error ? 'No pudimos cargar tu historial' : 'Aún no tienes solicitudes'}</strong><p>Tus recargas y su estado aparecerán aquí.</p></div>}
    </section>
    {!cargando && resumen.recientes.length > 0 && <ControlesPaginacion pagina={paginaActual} totalPaginas={paginasActividad} inicio={inicioActividad} fin={finActividad} total={resumen.recientes.length} entidad="solicitudes" alCambiar={setPaginaActividad} />}
  </section>
}
