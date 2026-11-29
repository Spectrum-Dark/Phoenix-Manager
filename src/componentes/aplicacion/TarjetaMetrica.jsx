import { ArrowUpRight } from 'lucide-react'

// Tarjeta estadística compartida que recibe icono, valor y tendencia de cada indicador.
export default function TarjetaMetrica({ dato }) {
  const Icono = dato.icono
  return <article className="metric-card"><div className="metric-top"><span>{dato.titulo}</span><span className={`metric-symbol ${dato.tono}`}><Icono size={18} strokeWidth={1.8} /></span></div><div className="metric-value">{dato.valor}</div><div className="metric-foot">{dato.cambio && <span className="metric-change"><ArrowUpRight size={13} /> {dato.cambio}</span>}<span>{dato.pie}</span></div></article>
}
