import { ArrowRight, BadgeCheck, ClipboardList, CreditCard, Gamepad2, LifeBuoy, LoaderCircle, Send, ShieldCheck } from 'lucide-react'
import RotuloModulo from '../../componentes/aplicacion/RotuloModulo.jsx'

const pasos = [
  { icono: Gamepad2, titulo: 'Prepara tus datos', texto: 'En Juegos guarda tu ID de jugador y los datos que el juego necesita. Revisa que estén escritos correctamente antes de continuar.' },
  { icono: ClipboardList, titulo: 'Crea la solicitud', texto: 'En Solicitudes elige el juego, agrega uno o más destinos, selecciona el método de pago y revisa el total.' },
  { icono: CreditCard, titulo: 'Confirma y envía', texto: 'Verifica el resumen de la recarga y confirma el envío. Al terminar, encontrarás la solicitud en Movimientos.' },
  { icono: LoaderCircle, titulo: 'Sigue el progreso', texto: 'En espera: recibimos tu solicitud. Procesando: estamos realizando la recarga. Puedes consultar los cambios en Movimientos.' },
  { icono: BadgeCheck, titulo: 'Recarga completada', texto: 'Cuando el estado cambie a Completado, la recarga fue realizada. Revisa el juego y confirma que recibiste el saldo.' },
]

export default function Soporte() {
  return <section className="support-page" aria-labelledby="support-title">
    <header className="requests-heading support-heading"><div><RotuloModulo icono={LifeBuoy}>CENTRO DE AYUDA</RotuloModulo><h1 id="support-title">¿Cómo funciona una recarga?</h1><p>Sigue estos pasos para enviar tu solicitud y consultar su progreso.</p></div></header>
    <div className="support-intro"><span className="support-intro-icon"><ShieldCheck size={22}/></span><div><strong>Tu solicitud, paso a paso</strong><p>Prepara tu ID de jugador, envía los datos y sigue el estado desde Movimientos. Revisa siempre que el identificador corresponda a tu cuenta.</p></div></div>
    <ol className="support-steps">{pasos.map(({ icono: Icono, titulo, texto }, indice) => <li className="support-step" key={titulo}><span className="support-step-number">{String(indice + 1).padStart(2, '0')}</span><span className="support-step-icon"><Icono size={19}/></span><div><h2>{titulo}</h2><p>{texto}</p></div>{indice < pasos.length - 1 && <ArrowRight className="support-step-arrow" size={17}/>}</li>)}</ol>
    <section className="support-status-panel" aria-labelledby="support-status-title"><div><RotuloModulo icono={Send}>ESTADOS DE TU SOLICITUD</RotuloModulo><h2 id="support-status-title">Entiende cada etapa</h2><p>El estado se actualiza en Movimientos cuando avanzamos con tu recarga.</p></div><div className="support-status-list"><article className="is-pending"><i/> <strong>En espera</strong><span>Recibida y pendiente de atención.</span></article><article className="is-processing"><i/> <strong>Procesando</strong><span>Estamos realizando la recarga.</span></article><article className="is-completed"><i/> <strong>Completado</strong><span>La recarga fue realizada.</span></article><article className="is-rejected"><i/> <strong>Rechazada</strong><span>No fue posible completar la solicitud.</span></article></div></section>
    <p className="support-footnote">Si algún dato está incorrecto o tienes dudas, contacta al administrador antes de enviar otra solicitud.</p>
  </section>
}
