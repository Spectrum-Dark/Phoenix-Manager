import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ChartNoAxesCombined, CircleDollarSign, ClipboardCheck, LayoutDashboard, Wallet } from 'lucide-react'
import ControlesPaginacion from '../../componentes/aplicacion/ControlesPaginacion.jsx'
import RotuloModulo from '../../componentes/aplicacion/RotuloModulo.jsx'
import { formatoCordobas } from '../../servicios/formatoMoneda.js'
import { crearClaveCache, leerArregloCache } from '../../servicios/cacheLocal.js'
import {
  calcularCorteFinancieroDiario,
  fechaFinancieraManagua,
  guardarCorteFinancieroDiario,
  leerTipoCambioCacheado,
  observarDatosFinancieros,
  TASA_DOLAR_INICIAL,
  obtenerTipoCambioDiario,
} from '../../servicios/dashboardFinanciero.js'

const FECHA_LOCALIZADA = new Intl.DateTimeFormat('es-NI', {
  dateStyle: 'full', timeZone: 'America/Managua',
})
const HORA_LOCALIZADA = new Intl.DateTimeFormat('es-NI', {
  timeStyle: 'short', timeZone: 'America/Managua',
})
const formatoNumero = new Intl.NumberFormat('es-NI')
const TAMANO_PAGINA = 10
const formatoTipoCambio = new Intl.NumberFormat('es-NI', { minimumFractionDigits: 4, maximumFractionDigits: 4 })
const FECHA_TIPO_CAMBIO = new Intl.DateTimeFormat('es-NI', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Managua',
})
const CLAVE_CACHE_SOLICITUDES_ADMIN = crearClaveCache('solicitudes', 'admin')

// Resume las operaciones aprobadas de hoy y persiste un corte separado por fecha.
export default function Dashboard() {
  const [solicitudesIniciales] = useState(() => leerArregloCache(CLAVE_CACHE_SOLICITUDES_ADMIN))
  const [tasa, setTasa] = useState(() => leerTipoCambioCacheado() || {
    rate: TASA_DOLAR_INICIAL,
    source: 'Tasa de respaldo',
    stale: true,
  })
  const [solicitudes, setSolicitudes] = useState(solicitudesIniciales)
  const [cargando, setCargando] = useState(!solicitudesIniciales)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [paginaDetalle, setPaginaDetalle] = useState(1)

  // Muestra el arreglo cacheado al instante y actualiza la tasa y los cortes detrás de la vista.
  useEffect(() => {
    let activa = true
    let detener = () => {}
    let temporizadorGuardar = 0
    let temporizadorDiario = 0
    let temporizadorTasa = 0
    let solicitudesActuales = []
    let tasaActual = leerTipoCambioCacheado() || {
      rate: TASA_DOLAR_INICIAL,
      source: 'Tasa de respaldo',
      stale: true,
    }
    let fechaGuardada = fechaFinancieraManagua()
    let recibioDatosFirebase = false

    function programarGuardado() {
      window.clearTimeout(temporizadorGuardar)
      temporizadorGuardar = window.setTimeout(() => {
        if (!activa || !recibioDatosFirebase) return
        guardarCorteFinancieroDiario(solicitudesActuales, tasaActual)
          .then((resumen) => {
            if (!activa) return
            fechaGuardada = resumen.date
            setAviso(tasaActual.stale ? 'Se conserva la última tasa disponible.' : '')
          })
          .catch(() => {
            if (activa) setAviso('Los datos se muestran, pero no se pudo actualizar el corte guardado.')
          })
      }, 250)
    }

    function actualizarTasa() {
      obtenerTipoCambioDiario({ prioridadBaja: true }).then((tasaNueva) => {
        if (!activa) return
        tasaActual = tasaNueva
        setTasa(tasaNueva)
        if (recibioDatosFirebase) programarGuardado()
      }).catch(() => {
        if (activa) setAviso('No se pudo actualizar el tipo de cambio. Se conserva la tasa mostrada.')
      })
    }

    try {
      detener = observarDatosFinancieros((lista, fuente) => {
        if (!activa) return
        solicitudesActuales = lista
        setSolicitudes(lista)
        setCargando(false)
        if (!fuente?.desdeCache) {
          recibioDatosFirebase = true
          setError('')
          programarGuardado()
        }
      }, () => {
        if (!activa) return
        setError('No se pudieron cargar los movimientos financieros. Revisa Firebase y sus permisos.')
        setCargando(false)
      })
    } catch {
      queueMicrotask(() => {
        if (!activa) return
        setError('No se pudo conectar con Firebase para cargar las ventas.')
        setCargando(false)
      })
    }

    actualizarTasa()
    temporizadorTasa = window.setInterval(actualizarTasa, 60 * 60 * 1000)
    // Si el panel sigue abierto a medianoche, genera el corte de la nueva fecha.
    temporizadorDiario = window.setInterval(() => {
      const fechaHoy = fechaFinancieraManagua()
      if (fechaGuardada === fechaHoy) return
      fechaGuardada = fechaHoy
      actualizarTasa()
    }, 60_000)

    return () => {
      activa = false
      window.clearTimeout(temporizadorGuardar)
      window.clearInterval(temporizadorDiario)
      window.clearInterval(temporizadorTasa)
      detener()
    }
  }, [])

  const corte = useMemo(() => solicitudes
    ? calcularCorteFinancieroDiario(solicitudes, tasa)
    : null, [solicitudes, tasa])

  const ventas = useMemo(() => Object.entries(corte?.sales || {})
    .map(([id, venta]) => ({ id, ...venta }))
    .sort((a, b) => b.confirmedAt - a.confirmedAt), [corte])
  const paginasDetalle = Math.max(1, Math.ceil(ventas.length / TAMANO_PAGINA))
  const paginaActual = Math.min(paginaDetalle, paginasDetalle)
  const inicioDetalle = ventas.length ? (paginaActual - 1) * TAMANO_PAGINA : 0
  const finDetalle = Math.min(inicioDetalle + TAMANO_PAGINA, ventas.length)
  const ventasPagina = ventas.slice(inicioDetalle, finDetalle)
  const pendienteCosto = Number(corte?.costPendingCount || 0)
  const fecha = corte?.date ? new Date(`${corte.date}T12:00:00-06:00`) : new Date()
  const metricas = [
    { titulo: 'Ventas de hoy', valor: formatoCordobas.format(corte?.salesNIO || 0), icono: CircleDollarSign, tono: 'lime', pie: `${corte?.approvedCount || 0} aprobadas` },
    { titulo: 'Costo original', valor: formatoCordobas.format(corte?.costNIO || 0), icono: Wallet, tono: 'blue', pie: 'precio de compra' },
    { titulo: 'Ganancia calculada', valor: formatoCordobas.format(corte?.knownProfitNIO || 0), icono: ChartNoAxesCombined, tono: 'purple', pie: pendienteCosto ? `Falta costo en ${pendienteCosto} venta${pendienteCosto === 1 ? '' : 's'}` : 'costo descontado' },
    { titulo: 'Solicitudes aprobadas', valor: formatoNumero.format(corte?.approvedCount || 0), icono: ClipboardCheck, tono: 'amber', pie: 'cuentan al confirmar' },
  ]

  return <section className="finance-dashboard" aria-labelledby="finance-dashboard-title">
    <header className="finance-dashboard-heading">
      <div><RotuloModulo icono={LayoutDashboard}>DASHBOARD</RotuloModulo><h1 id="finance-dashboard-title">Resumen financiero</h1><p>Ventas confirmadas, costos de recarga y ganancia del día.</p></div>
      <div className="finance-date"><strong>{FECHA_LOCALIZADA.format(fecha)}</strong><span>El corte cambia con el día de Nicaragua.</span></div>
    </header>

    {tasa && <div className={`finance-rate ${tasa.stale ? 'is-stale' : ''}`} aria-live="polite"><span className="finance-rate-dot" /><span>Tipo de cambio actual</span><strong>US$1 = C${formatoTipoCambio.format(tasa.rate)}</strong><span className="finance-rate-updated">{tasa.stale ? tasa.source === 'Tasa de respaldo' ? 'Usando tasa de respaldo' : 'Mostrando última tasa guardada' : tasa.capturedAt ? `Actualizado ${FECHA_TIPO_CAMBIO.format(new Date(tasa.capturedAt))}` : 'Tasa actualizada'}</span></div>}
    {error && <p className="requests-error" role="alert">{error}</p>}
    {aviso && <p className="requests-notice" role="status">{aviso}</p>}
    {pendienteCosto > 0 && <p className="finance-warning"><AlertTriangle size={17} />La ganancia excluye {pendienteCosto} venta{pendienteCosto === 1 ? '' : 's'} de juegos sin costo de compra configurado.</p>}

    <div className="metric-grid finance-metric-grid" aria-label="Indicadores financieros del día">
      {metricas.map((dato) => { const Icono = dato.icono; return <article className="metric-card" key={dato.titulo}>
        <div className="metric-top"><span>{dato.titulo}</span><span className={`metric-symbol ${dato.tono}`}><Icono size={18} strokeWidth={1.8} /></span></div>
        <div className="metric-value">{cargando ? '—' : dato.valor}</div>
        <div className="metric-foot"><span>{dato.pie}</span></div>
      </article>})}
    </div>

    <section className="panel-card finance-sales-panel" aria-labelledby="finance-sales-title">
      <header className="finance-sales-heading"><div><h2 id="finance-sales-title">Detalle de ventas</h2><p>Solo solicitudes aprobadas hoy. Las pendientes no cuentan como venta.</p></div><span>{ventas.length} {ventas.length === 1 ? 'movimiento' : 'movimientos'}</span></header>
      {cargando ? <p className="client-loading" role="status">Cargando ventas del día…</p> : ventas.length ? <div className="finance-table-scroll" role="region" aria-label="Ventas confirmadas del día" tabIndex="0">
        <table className="finance-table"><thead><tr><th>Cliente</th><th>Juego</th><th>Hora</th><th>Venta</th><th>Costo</th><th>Ganancia</th></tr></thead><tbody>
          {ventasPagina.map((venta) => <tr key={venta.id}><td data-label="Cliente"><strong>{venta.customerName}</strong><small>{venta.clienteEliminado ? 'Registro financiero anonimizado' : `@${venta.customerUser}`}</small></td><td data-label="Juego">{venta.game}</td><td data-label="Hora">{HORA_LOCALIZADA.format(new Date(venta.confirmedAt))}</td><td data-label="Venta">{formatoCordobas.format(venta.saleNIO)}</td><td data-label="Costo">{venta.costConfigured ? formatoCordobas.format(venta.costNIO) : <span className="finance-unconfigured">Costo pendiente</span>}</td><td data-label="Ganancia">{venta.costConfigured ? <strong className={venta.profitNIO >= 0 ? 'finance-profit' : 'finance-loss'}>{formatoCordobas.format(venta.profitNIO)}</strong> : '—'}</td></tr>)}
        </tbody></table>
      </div> : <div className="finance-empty"><CircleDollarSign size={24} /><strong>{error ? 'No se pudo cargar el detalle' : 'Todavía no hay ventas confirmadas hoy'}</strong><p>Las solicitudes se contabilizan cuando el administrador las aprueba.</p></div>}
    </section>
    {!cargando && ventas.length > 0 && <ControlesPaginacion pagina={paginaActual} totalPaginas={paginasDetalle} inicio={inicioDetalle} fin={finDetalle} total={ventas.length} entidad="ventas" alCambiar={setPaginaDetalle} />}
  </section>
}
