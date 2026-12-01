import { useEffect, useMemo, useState } from 'react'
import { ref, remove } from 'firebase/database'
import { BadgeCheck, FlaskConical, RotateCcw, Search, UserRound, X } from 'lucide-react'
import { sileo } from 'sileo'
import ControlesPaginacion from '../../componentes/aplicacion/ControlesPaginacion.jsx'
import RotuloModulo from '../../componentes/aplicacion/RotuloModulo.jsx'
import { observarClientes, observarClientesTesting, incorporarClienteTesting } from '../../servicios/clientes.js'
import { actualizarEstadoSolicitudTesting, crearSolicitudTesting, observarSolicitudesCliente } from '../../servicios/solicitudes.js'
import { requerirBaseDatos } from '../../firebase/config.js'

const TAMANO_PAGINA = 6
const ESTADOS = ['En espera', 'Procesando', 'Completado', 'Rechazada']
const JUEGOS = ['Free Fire', 'Roblox', 'Blood Strike']

// Panel de laboratorio conectado a datos aislados de Firebase y avisos Sileo en vivo.
export default function Testing() {
  const [clientes, setClientes] = useState([])
  const [clientesTesting, setClientesTesting] = useState([])
  const [clienteNuevo, setClienteNuevo] = useState('')
  const [clienteId, setClienteId] = useState('')
  const [solicitudesDelCliente, setSolicitudesDelCliente] = useState({ usuario: '', lista: [] })
  const [juego, setJuego] = useState(JUEGOS[0])
  const [monto, setMonto] = useState('100')
  const [consulta, setConsulta] = useState('')
  const [pagina, setPagina] = useState(1)
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    const detenerClientes = observarClientes(setClientes, () => {})
    const detenerTesting = observarClientesTesting(setClientesTesting, () => {})
    return () => { detenerClientes(); detenerTesting() }
  }, [])

  const clienteActivo = clientesTesting.find((cliente) => cliente.usuario === clienteId)
  useEffect(() => {
    if (!clienteId) return undefined
    return observarSolicitudesCliente(clienteId, (lista) => setSolicitudesDelCliente({ usuario: clienteId, lista }), () => {}, true)
  }, [clienteId])

  const solicitudes = useMemo(() => solicitudesDelCliente.usuario === clienteId ? solicitudesDelCliente.lista : [], [solicitudesDelCliente, clienteId])
  const visibles = useMemo(() => solicitudes.filter((item) => `${item.juego} ${item.estado} ${item.idJugador}`.toLocaleLowerCase().includes(consulta.toLocaleLowerCase())), [solicitudes, consulta])
  const totalPaginas = Math.max(1, Math.ceil(visibles.length / TAMANO_PAGINA))
  const paginaActual = Math.min(pagina, totalPaginas)
  const inicio = visibles.length ? (paginaActual - 1) * TAMANO_PAGINA : 0
  const fin = Math.min(inicio + TAMANO_PAGINA, visibles.length)
  const solicitudesPagina = visibles.slice(inicio, fin)

  async function agregarCliente(evento) {
    evento.preventDefault()
    const seleccionado = clientes.find((cliente) => cliente.usuario === clienteNuevo)
    if (!seleccionado || ocupado) return
    setOcupado(true)
    try {
      await incorporarClienteTesting(seleccionado)
      setClienteId(seleccionado.usuario)
      setClienteNuevo('')
      sileo.success({ title: 'Cliente incorporado a Testing', description: `@${seleccionado.usuario} quedó fuera de producción y sus pruebas ya están aisladas.` })
    } catch (error) {
      sileo.error({ title: 'No se pudo incorporar', description: error.message || 'Inténtalo de nuevo.' })
    } finally { setOcupado(false) }
  }

  async function crearSimulacion(evento) {
    evento.preventDefault()
    if (!clienteActivo || Number(monto) <= 0 || ocupado) return
    setOcupado(true)
    try {
      await crearSolicitudTesting(clienteActivo.usuario, juego, Number(monto))
      sileo.success({ title: 'Solicitud de prueba creada', description: `@${clienteActivo.usuario} recibirá la solicitud «${juego}» en su cuenta de Testing.` })
    } catch (error) {
      sileo.error({ title: 'No se pudo crear la prueba', description: error.message || 'Inténtalo de nuevo.' })
    } finally { setOcupado(false) }
  }

  async function cambiarEstado(solicitud, estado) {
    if (!clienteActivo || ocupado || solicitud.estado === estado) return
    setOcupado(true)
    try {
      await actualizarEstadoSolicitudTesting(clienteActivo.usuario, solicitud, estado)
      const aviso = {
        'En espera': ['Solicitud en espera', `La prueba de @${clienteActivo.usuario} volvió a En espera.`],
        Procesando: ['Recarga en proceso', `@${clienteActivo.usuario} verá el aviso de que su recarga está en proceso.`],
        Completado: ['Recarga completada', `@${clienteActivo.usuario} recibirá la notificación de finalización.`],
        Rechazada: ['Solicitud rechazada', `@${clienteActivo.usuario} verá la actualización en Movimientos.`],
      }[estado]
      if (estado === 'Completado') sileo.success({ title: aviso[0], description: aviso[1] })
      else if (estado === 'Rechazada') sileo.error({ title: aviso[0], description: aviso[1] })
      else sileo.info({ title: aviso[0], description: aviso[1] })
    } catch (error) {
      sileo.error({ title: 'No se pudo cambiar el estado', description: error.message || 'Inténtalo de nuevo.' })
    } finally { setOcupado(false) }
  }

  async function limpiarPruebas() {
    if (!clienteActivo || ocupado || !solicitudes.length) return
    setOcupado(true)
    try {
      const clave = encodeURIComponent(clienteActivo.usuario.trim().toLowerCase()).replaceAll('.', '%2E')
      await remove(ref(requerirBaseDatos(), `App/Testing/Users/${clave}/Requests`))
      sileo.success({ title: 'Pruebas limpiadas', description: `Se vació el historial de Testing de @${clienteActivo.usuario}.` })
    } catch {
      sileo.error({ title: 'No se pudieron limpiar las pruebas', description: 'Inténtalo de nuevo.' })
    } finally { setOcupado(false) }
  }

  return <section className="testing-page" aria-labelledby="testing-title">
    <header className="requests-heading"><div><RotuloModulo icono={FlaskConical}>LABORATORIO ADMIN</RotuloModulo><h1 id="testing-title">Testing</h1><p>Prueba el flujo real con una cuenta aislada y notificaciones en vivo.</p></div><span className="testing-safe"><BadgeCheck size={16}/> Datos separados de producción</span></header>
    <div className="testing-notice"><FlaskConical size={19}/><div><strong>Las cuentas de Testing quedan reservadas</strong><p>Al incorporarlas, dejan de aparecer en clientes, solicitudes y reportes de producción. Sus juegos y solicitudes usan rutas separadas; el usuario puede iniciar sesión y probar el flujo completo. Una cuenta incorporada no se puede volver a agregar ni registrar otra vez con ese nombre.</p></div></div>
    <div className="testing-layout">
      <aside className="testing-client-panel">
        <form className="testing-add-client" onSubmit={agregarCliente}>
          <label htmlFor="testing-client-add">Incorporar cliente</label><div className="testing-select-wrap"><UserRound size={17}/><select id="testing-client-add" value={clienteNuevo} onChange={(e) => setClienteNuevo(e.target.value)}><option value="">Selecciona un cliente</option>{clientes.map((cliente) => <option key={cliente.usuario} value={cliente.usuario}>{cliente.nombre} · @{cliente.usuario}</option>)}</select></div>
          <button type="submit" className="button button-primary" disabled={!clienteNuevo || ocupado}>Incorporar a Testing</button>
        </form>
        <label htmlFor="testing-client">Clientes reservados ({clientesTesting.length})</label><div className="testing-select-wrap"><UserRound size={17}/><select id="testing-client" value={clienteId} onChange={(e) => { setClienteId(e.target.value); setPagina(1) }}><option value="">Selecciona una cuenta de prueba</option>{clientesTesting.map((cliente) => <option key={cliente.usuario} value={cliente.usuario}>{cliente.nombre} · @{cliente.usuario}</option>)}</select></div>
        {clienteActivo && <div className="testing-selected-client"><span className="avatar avatar-green">{(clienteActivo.nombre || clienteId).split(' ').slice(0,2).map((p) => p[0]).join('').toUpperCase()}</span><div><strong>{clienteActivo.nombre}</strong><small>@{clienteActivo.usuario} · Entorno aislado</small></div></div>}
      </aside>
      <div className="testing-workspace">
        <form className="testing-create" onSubmit={crearSimulacion}><div><h2>Nueva solicitud simulada</h2><p>Se sincroniza con la cuenta de prueba seleccionada.</p></div><label>Juego<select value={juego} onChange={(e) => setJuego(e.target.value)}>{JUEGOS.map((item) => <option key={item}>{item}</option>)}</select></label><label>Monto C$<input type="number" min="1" step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} /></label><button className="button button-primary" type="submit" disabled={!clienteActivo || ocupado}>Crear simulación</button></form>
        <div className="testing-list-heading"><div><h2>Proceso del cliente</h2><p>{solicitudes.length} {solicitudes.length === 1 ? 'solicitud de prueba' : 'solicitudes de prueba'} · Los avisos llegan al cliente si tiene la app abierta</p></div><label className="requests-search"><Search size={17}/><span className="sr-only">Buscar simulaciones</span><input value={consulta} onChange={(e) => { setConsulta(e.target.value); setPagina(1) }} placeholder="Buscar juego, ID o estado" /></label></div>
        {!clienteActivo ? <div className="requests-empty"><UserRound size={24}/><strong>Selecciona una cuenta de prueba</strong><p>Incorpora un cliente o elige uno ya reservado.</p></div> : solicitudesPagina.length ? <div className="testing-cases">{solicitudesPagina.map((item) => <article className="testing-case" key={item.id}><div className="testing-case-top"><div><span className="testing-case-game">{item.juego}</span><small>Solicitud aislada · C$ {item.montoCordobas.toFixed(2)}</small></div><span className={`request-status ${item.estado === 'En espera' ? 'is-pending' : item.estado === 'Procesando' ? 'is-processing' : item.estado === 'Completado' ? 'is-completed' : 'is-rejected'}`}><i/>{item.estado}</span></div><label className="testing-state-label" htmlFor={`state-${item.id}`}>Cambiar estado y notificar</label><div className="testing-state-row"><select id={`state-${item.id}`} value={item.estado} disabled={ocupado} onChange={(e) => cambiarEstado(item, e.target.value)}>{ESTADOS.map((estado) => <option key={estado}>{estado}</option>)}</select><button type="button" className="testing-remove" disabled={ocupado} onClick={() => cambiarEstado(item, 'Rechazada')} aria-label="Rechazar solicitud de prueba"><X size={17}/></button></div></article>)}</div> : <div className="requests-empty"><FlaskConical size={24}/><strong>{solicitudes.length ? 'No encontramos coincidencias' : 'No hay solicitudes de prueba'}</strong><p>{solicitudes.length ? 'Prueba otra búsqueda.' : 'Crea una arriba; el cliente la verá en su app aislada.'}</p></div>}
        {clienteActivo && visibles.length > 0 && <ControlesPaginacion pagina={paginaActual} totalPaginas={totalPaginas} inicio={inicio} fin={fin} total={visibles.length} entidad="solicitudes de prueba" alCambiar={setPagina} />}
        {clienteActivo && solicitudes.length > 0 && <button className="testing-clear" type="button" disabled={ocupado} onClick={limpiarPruebas}><RotateCcw size={15}/> Limpiar solicitudes de @{clienteActivo.usuario}</button>}
      </div>
    </div>
  </section>
}
