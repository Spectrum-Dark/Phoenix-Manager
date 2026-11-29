import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ChartNoAxesCombined, CircleDollarSign, ClipboardCheck, LayoutDashboard, Wallet } from 'lucide-react'
import ControlesPaginacion from '../../componentes/aplicacion/ControlesPaginacion.jsx'
import RotuloModulo from '../../componentes/aplicacion/RotuloModulo.jsx'
import { formatoCordobas } from '../../servicios/formatoMoneda.js'
import {
  fechaFinancieraManagua,
  guardarCorteFinancieroDiario,
  observarDatosFinancieros,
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

// Resume las operaciones aprobadas de hoy y persiste un corte separado por fecha.
export default function Dashboard() {
  const [tasa, setTasa] = useState(null)
  const [corte, setCorte] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [paginaDetalle, setPaginaDetalle] = useState(1)

  // Sincroniza solicitudes aprobadas y guarda una sola suma por día de Managua.
  useEffect(() => {
    let activa = true
    let detener = () => {}
    let temporizador = 0
    let temporizadorDiario = 0
    let temporizadorTasa = 0
    let solicitudesActuales = []
    let tasaActual = null
    let fechaGuardada = ''

    async function iniciar() {
      try {
        tasaActual = await obtenerTipoCambioDiario()
        if (!activa) return
        setTasa(tasaActual)
        detener = observarDatosFinancieros((solicitudes) => {
          solicitudesActuales = solicitudes
          window.clearTimeout(temporizador)
          temporizador = window.setTimeout(async () => {
            if (!activa) return
            try {
              const resumen = await guardarCorteFinancieroDiario(solicitudesActuales, tasaActual)
              if (!activa) return
              setCorte(resumen)
              fechaGuardada = resumen.date
              setAviso('')
              setError('')
            } catch {
              if (!activa) return
              setAviso('Los datos cargaron, pero no se pudo guardar el corte diario en Firebase.')
            } finally {
              if (activa) setCargando(false)
            }
          }, 300)
        }, () => {
          if (!activa) return
          setError('No se pudieron cargar los movimientos financieros. Revisa Firebase y sus permisos.')
          setCargando(false)
        })
        // Refresca el tipo de cambio cada hora, al ritmo de publicación de la API.
        async function refrescarTasa() {
          try {
            const tasaNueva = await obtenerTipoCambioDiario({ prioridadBaja: true })
            if (!activa) return
            tasaActual = tasaNueva
            setTasa(tasaNueva)
            const resumen = await guardarCorteFinancieroDiario(solicitudesActuales, tasaActual)
            if (!activa) return
            fechaGuardada = resumen.date
            setCorte(resumen)
            setError('')
            setAviso(tasaNueva.stale ? 'No se pudo consultar la API; se conserva la última tasa guardada.' : '')
          } catch {
            if (activa) setAviso('No se pudo actualizar el tipo de cambio. Se conserva el valor mostrado.')
          }
        }
        temporizadorTasa = window.setInterval(refrescarTasa, 60 * 60 * 1000)
        // Si el panel sigue abierto a medianoche, abre automáticamente el corte nuevo.
        temporizadorDiario = window.setInterval(async () => {
          if (!activa || fechaGuardada === fechaFinancieraManagua()) return
          try {
            tasaActual = await obtenerTipoCambioDiario({ prioridadBaja: true })
            const resumen = await guardarCorteFinancieroDiario(solicitudesActuales, tasaActual)
            if (!activa) return
            fechaGuardada = resumen.date
            setTasa(tasaActual)
            setCorte(resumen)
          } catch {
            if (activa) setAviso('No se pudo abrir el nuevo corte diario. Se intentará de nuevo.')
          }
        }, 60_000)
      } catch (errorInicio) {
        if (!activa) return
        setError(errorInicio.message || 'No se pudo cargar el tipo de cambio diario.')
        setCargando(false)
      }
    }
    iniciar()
    return () => {
      activa = false
      window.clearTimeout(temporizador)
      window.clearInterval(temporizadorDiario)
      window.clearInterval(temporizadorTasa)
      detener()
    }
  }, [])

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

    {tasa && <div className={`finance-rate ${tasa.stale ? 'is-stale' : ''}`} aria-live="polite"><span className="finance-rate-dot" /><span>Tipo de cambio actual</span><strong>US$1 = C${formatoTipoCambio.format(tasa.rate)}</strong><span className="finance-rate-updated">{tasa.stale ? 'Mostrando última tasa guardada' : `Actualizado ${FECHA_TIPO_CAMBIO.format(new Date(tasa.capturedAt))}`}</span></div>}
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
          {ventasPagina.map((venta) => <tr key={venta.id}><td data-label="Cliente"><strong>{venta.customerName}</strong><small>@{venta.customerUser}</small></td><td data-label="Juego">{venta.game}</td><td data-label="Hora">{HORA_LOCALIZADA.format(new Date(venta.confirmedAt))}</td><td data-label="Venta">{formatoCordobas.format(venta.saleNIO)}</td><td data-label="Costo">{venta.costConfigured ? formatoCordobas.format(venta.costNIO) : <span className="finance-unconfigured">Costo pendiente</span>}</td><td data-label="Ganancia">{venta.costConfigured ? <strong className={venta.profitNIO >= 0 ? 'finance-profit' : 'finance-loss'}>{formatoCordobas.format(venta.profitNIO)}</strong> : '—'}</td></tr>)}
        </tbody></table>
      </div> : <div className="finance-empty"><CircleDollarSign size={24} /><strong>{error ? 'No se pudo cargar el detalle' : 'Todavía no hay ventas confirmadas hoy'}</strong><p>Las solicitudes se contabilizan cuando el administrador las aprueba.</p></div>}
    </section>
    {!cargando && ventas.length > 0 && <ControlesPaginacion pagina={paginaActual} totalPaginas={paginasDetalle} inicio={inicioDetalle} fin={finDetalle} total={ventas.length} entidad="ventas" alCambiar={setPaginaDetalle} />}
  </section>
}
