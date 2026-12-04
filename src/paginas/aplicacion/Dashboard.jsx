import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ChartNoAxesCombined, CircleDollarSign, ClipboardCheck, Eye, LayoutDashboard, Wallet, X } from 'lucide-react'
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

// Resume las operaciones completadas de hoy y persiste un corte separado por fecha.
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
  const [ventaDetalle, setVentaDetalle] = useState(null)
  const dialogoVenta = useRef(null)

  useEffect(() => {
    if (ventaDetalle && dialogoVenta.current && !dialogoVenta.current.open) dialogoVenta.current.showModal()
  }, [ventaDetalle])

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
    { titulo: 'Ventas de hoy', valor: formatoCordobas.format(corte?.salesNIO || 0), icono: CircleDollarSign, tono: 'lime', pie: `${corte?.approvedCount || 0} completadas` },
    { titulo: 'Costo original', valor: formatoCordobas.format(corte?.costNIO || 0), icono: Wallet, tono: 'blue', pie: 'precio de compra' },
    { titulo: 'Ganancia calculada', valor: formatoCordobas.format(corte?.knownProfitNIO || 0), icono: ChartNoAxesCombined, tono: 'purple', pie: pendienteCosto ? `Falta costo en ${pendienteCosto} venta${pendienteCosto === 1 ? '' : 's'}` : 'costo descontado' },
    { titulo: 'Solicitudes completadas', valor: formatoNumero.format(corte?.approvedCount || 0), icono: ClipboardCheck, tono: 'amber', pie: 'cuentan al completar' },
  ]

  return <section className="finance-dashboard" aria-labelledby="finance-dashboard-title">
    <header className="finance-dashboard-heading">
      <div><RotuloModulo icono={LayoutDashboard}>DASHBOARD</RotuloModulo><h1 id="finance-dashboard-title">Resumen financiero</h1><p>Ventas completadas, costos de recarga y ganancia del día.</p></div>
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
      <header className="finance-sales-heading"><div><h2 id="finance-sales-title">Detalle de ventas</h2><p>Solo solicitudes completadas hoy. Las que siguen en proceso no cuentan como venta.</p></div><span>{ventas.length} {ventas.length === 1 ? 'movimiento' : 'movimientos'}</span></header>
      {cargando ? <p className="client-loading" role="status">Cargando ventas del día…</p> : ventas.length ? <div className="finance-table-scroll" role="region" aria-label="Ventas completadas del día" tabIndex="0">
        <table className="finance-table"><thead><tr><th scope="col">Cliente</th><th scope="col">Juego</th><th scope="col">Venta</th><th scope="col">Detalle</th></tr></thead><tbody>
          {ventasPagina.map((venta) => <tr className="finance-sales-row" key={venta.id}><td className="finance-sale-client" data-label="Cliente"><strong>{venta.customerName}</strong><small>{venta.clienteEliminado ? 'Registro financiero anonimizado' : `@${venta.customerUser}`}</small></td><td className="finance-sale-game" data-label="Juego">{venta.game}</td><td className="finance-sale-amount" data-label="Venta">{formatoCordobas.format(venta.saleNIO)}</td><td className="finance-sale-action" data-label="Detalle"><button className="finance-sale-view-button" type="button" aria-label={`Ver detalles de la venta de ${venta.customerName}`} title="Ver detalles" onClick={() => setVentaDetalle(venta)}><Eye size={17} /><span>Ver</span></button></td></tr>)}
        </tbody></table>
      </div> : <div className="finance-empty"><CircleDollarSign size={24} /><strong>{error ? 'No se pudo cargar el detalle' : 'Todavía no hay ventas completadas hoy'}</strong><p>Las solicitudes se contabilizan cuando el administrador marca la recarga como completada.</p></div>}
    </section>
    {!cargando && ventas.length > 0 && <ControlesPaginacion pagina={paginaActual} totalPaginas={paginasDetalle} inicio={inicioDetalle} fin={finDetalle} total={ventas.length} entidad="ventas" alCambiar={setPaginaDetalle} />}

    <dialog ref={dialogoVenta} className="request-dialog finance-sale-dialog" aria-labelledby="finance-sale-dialog-title" onClose={() => setVentaDetalle(null)}>
      {ventaDetalle && <div className="request-dialog-content">
        <header className="request-dialog-header"><div><RotuloModulo icono={CircleDollarSign}>DETALLE DE VENTA</RotuloModulo><h2 id="finance-sale-dialog-title">{ventaDetalle.game}</h2><p>{ventaDetalle.customerName} · {ventaDetalle.clienteEliminado ? 'Registro anonimizado' : `@${ventaDetalle.customerUser}`}</p></div><button className="request-dialog-close" type="button" aria-label="Cerrar detalles de venta" onClick={() => dialogoVenta.current?.close()}><X size={19} /></button></header>
        <dl className="finance-sale-detail-grid">
          <div><dt>Venta</dt><dd>{formatoCordobas.format(ventaDetalle.saleNIO)}</dd></div>
          <div><dt>Hora</dt><dd>{HORA_LOCALIZADA.format(new Date(ventaDetalle.confirmedAt))}</dd></div>
          <div><dt>Costo</dt><dd>{ventaDetalle.costConfigured ? formatoCordobas.format(ventaDetalle.costNIO) : 'Costo pendiente'}</dd></div>
          <div><dt>Ganancia</dt><dd>{ventaDetalle.costConfigured ? formatoCordobas.format(ventaDetalle.profitNIO) : 'No disponible'}</dd></div>
        </dl>
      </div>}
    </dialog>
  </section>
}
