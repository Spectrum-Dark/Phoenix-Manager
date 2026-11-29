import { useEffect, useRef, useState } from 'react'
import { Check, ClipboardList, Copy, X } from 'lucide-react'
import RotuloModulo from './RotuloModulo.jsx'
import { calcularDiamantes } from '../../servicios/diamantes.js'
import { calcularRobux } from '../../servicios/robux.js'
import { copiarTexto } from '../../servicios/portapapeles.js'
import { NIVELES_PASE_FREE_FIRE, resumirPaseFreeFire } from '../../servicios/paseFreeFire.js'

const formatoCordobas = new Intl.NumberFormat('es-NI', { style: 'currency', currency: 'NIO' })
const formatoDolares = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const formatoNumero = new Intl.NumberFormat('es-NI')

// Presenta el detalle del pago y el importe individual que corresponde a cada ID.
export default function DialogoSolicitud({ solicitud, alCerrar, mostrarCalculos = true }) {
  const referencia = useRef(null)
  const [datoCopiado, setDatoCopiado] = useState('')
  const [errorCopia, setErrorCopia] = useState('')

  // Usa el diálogo nativo para conservar el manejo de foco y Escape del navegador.
  useEffect(() => {
    if (solicitud && referencia.current && !referencia.current.open) referencia.current.showModal()
  }, [solicitud])

  if (!solicitud) return null
  const esFreeFire = solicitud.juego.toLocaleLowerCase().includes('free fire')
  const esRoblox = solicitud.juego.toLocaleLowerCase() === 'roblox'
  const fecha = solicitud.creadaEn ? new Date(solicitud.creadaEn).toLocaleString('es-NI', { dateStyle: 'medium', timeStyle: 'short' }) : 'Fecha no disponible'

  // Copia únicamente el identificador de la fila seleccionada.
  async function copiarDato(valor) {
    setErrorCopia('')
    try {
      await copiarTexto(valor)
      setDatoCopiado(valor)
      window.setTimeout(() => setDatoCopiado((actual) => actual === valor ? '' : actual), 1800)
    } catch (error) {
      setErrorCopia(error.message || 'No se pudo copiar el ID.')
    }
  }

  return <dialog ref={referencia} className="request-dialog" aria-labelledby="request-dialog-title" onClose={alCerrar}>
    <div className="request-dialog-content">
      <header className="request-dialog-header">
        <div><RotuloModulo icono={ClipboardList}>DETALLE DE SOLICITUD</RotuloModulo><h2 id="request-dialog-title">{solicitud.juego}</h2><p>{solicitud.clienteNombre} · @{solicitud.clienteUsuario}</p></div>
        <button className="request-dialog-close" type="button" aria-label="Cerrar detalles" onClick={() => referencia.current?.close()}><X size={19} /></button>
      </header>

      <dl className="request-detail-summary">
        <div><dt>Total en córdobas</dt><dd>{formatoCordobas.format(solicitud.montoCordobas)}</dd></div>
        {mostrarCalculos && <div><dt>Equivalente en dólares</dt><dd>{formatoDolares.format(solicitud.montoDolares)}</dd></div>}
        <div><dt>Método de pago</dt><dd>{solicitud.metodoPago || 'No indicado'}</dd></div>
        <div><dt>Cuenta receptora</dt><dd>{solicitud.cuentaPago || 'No indicada'}</dd></div>
        <div><dt>Estado</dt><dd>{solicitud.estado}</dd></div>
        <div><dt>Fecha</dt><dd>{fecha}</dd></div>
      </dl>

      <section className="request-ids-section" aria-labelledby="request-ids-title">
        <div className="request-ids-heading"><h3 id="request-ids-title">{esRoblox ? 'Cuentas y solicitudes' : 'IDs de jugador'}</h3><span>{solicitud.destinos.length} {solicitud.destinos.length === 1 ? 'dato' : 'datos'}</span></div>
        {solicitud.destinos.length ? <div className="request-ids-list">{solicitud.destinos.map((destino, indice) => {
          const esPase = (destino.tipoRecarga ?? destino.rechargeType) === 'pase'
          const nivelesPase = destino.nivelesPase ?? destino.passLevels ?? []
          const estimacion = mostrarCalculos
            ? esFreeFire && !esPase
              ? calcularDiamantes(destino.montoCordobas)
              : esRoblox ? calcularRobux(destino.montoCordobas) : null
            : null
          const cantidadEstimacion = esFreeFire ? estimacion?.diamantes : estimacion?.robux
          const nombreEstimacion = esFreeFire ? 'diamantes' : 'Robux'
          const tipoRecarga = destino.tipoRecarga ?? destino.rechargeType
          let etiquetaTipo = solicitud.juego
          if (esPase) etiquetaTipo = 'Pase de nivel'
          else if (esFreeFire && (!mostrarCalculos || tipoRecarga === 'diamantes')) etiquetaTipo = 'Diamantes'
          else if (mostrarCalculos && cantidadEstimacion) etiquetaTipo = `${formatoNumero.format(cantidadEstimacion)} ${nombreEstimacion}`
          const esSolicitudQr = esRoblox && (destino.accountType === 'qr' || destino.idJugador?.toLocaleLowerCase() === 'solicitud de qr')
          const telefonoContacto = destino.phone || (esSolicitudQr ? solicitud.contactPhone : '')
          const resumenPase = esPase ? resumirPaseFreeFire(nivelesPase) : null
          return <article className="request-id-card" key={`${destino.idJugador}-${indice}`}>
            <div className="request-id-top"><div className="request-id-name"><span>{esRoblox ? `Cuenta ${indice + 1}` : `Jugador ${indice + 1}`}</span><div className={`request-id-copy-row ${!esRoblox ? 'is-game-id' : ''}`}><strong>{destino.idJugador || 'Sin identificador'}</strong>{!esRoblox && <button className={`request-copy-button request-copy-id-button ${datoCopiado === destino.idJugador ? 'is-copied' : ''}`} type="button" onClick={() => copiarDato(destino.idJugador)} disabled={!destino.idJugador} aria-label={datoCopiado === destino.idJugador ? `ID ${destino.idJugador} copiado` : `Copiar ID ${destino.idJugador}`} title={datoCopiado === destino.idJugador ? 'ID copiado' : 'Copiar ID'}>{datoCopiado === destino.idJugador ? <Check size={17} /> : <Copy size={16} />}<span>{datoCopiado === destino.idJugador ? 'Copiado' : 'Copiar ID'}</span></button>}</div></div><span className="request-diamond-count">{etiquetaTipo}</span></div>
            {esPase && mostrarCalculos && <p className="request-id-estimate">Niveles {resumenPase.niveles.join(', ')} · {formatoNumero.format(resumenPase.diamantes)} diamantes · Costo: {formatoCordobas.format(resumenPase.costoCordobas)} · Ganancia: {formatoCordobas.format(destino.montoCordobas - resumenPase.costoCordobas)}</p>}
            {solicitud.juego === 'Roblox' && <div className="request-roblox-credentials">
              {destino.password && <div><span>Contraseña</span><strong>{destino.password}</strong></div>}
              {telefonoContacto && <div><span>Teléfono de contacto</span><span className="request-roblox-phone"><strong>{telefonoContacto}</strong><button className={`request-copy-button request-copy-phone-button ${datoCopiado === telefonoContacto ? 'is-copied' : ''}`} type="button" onClick={() => copiarDato(telefonoContacto)} aria-label={datoCopiado === telefonoContacto ? 'Teléfono copiado' : `Copiar teléfono ${telefonoContacto}`} title={datoCopiado === telefonoContacto ? 'Teléfono copiado' : 'Copiar teléfono'}>{datoCopiado === telefonoContacto ? <Check size={17} /> : <Copy size={16} />}<span>{datoCopiado === telefonoContacto ? 'Copiado' : 'Copiar'}</span></button></span></div>}
            </div>}
            <div className="request-id-money"><span>{formatoCordobas.format(destino.montoCordobas)}</span>{mostrarCalculos && <span>{formatoDolares.format(destino.montoDolares)}</span>}</div>
            {esPase && <p className="request-id-estimate">Contenido del pase: {resumenPase.niveles.length === NIVELES_PASE_FREE_FIRE.length ? 'Pase completo' : `Niveles ${resumenPase.niveles.join(', ')}`}</p>}
            {mostrarCalculos && !esPase && estimacion?.compras.length > 0 && <p className="request-id-estimate">Paquetes estimados: {estimacion.compras.map((paquete) => `(${esRoblox ? paquete.robux : paquete.diamantes} x ${paquete.cantidad})`).join(' + ')} {esRoblox ? 'Robux' : 'diamantes'}</p>}
          </article>
        })}</div> : <p className="request-no-ids">No hay IDs guardados en esta solicitud.</p>}
        {errorCopia && <p className="request-copy-error" role="alert">{errorCopia}</p>}
      </section>
    </div>
  </dialog>
}
