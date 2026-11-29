import { MoreHorizontal } from 'lucide-react'

// Tabla de últimas solicitudes; mantiene los datos fuera del componente visual.
export default function TablaSolicitudes({ solicitudes }) {
  return <div className="table-scroll" role="region" aria-label="Tabla de solicitudes recientes" tabIndex="0"><table className="request-table"><thead><tr><th>CLIENTE</th><th>SERVICIO</th><th>FECHA</th><th>MONTO</th><th>ESTADO</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>{solicitudes.map((item) => <tr key={item.nombre}><td><div className="customer-cell"><span className={`avatar avatar-${item.tono}`}>{item.iniciales}</span><span><strong>{item.nombre}</strong><small>Cliente</small></span></div></td><td>{item.servicio}</td><td className="muted-cell">{item.fecha}</td><td className="amount-cell">{item.monto}</td><td><span className={`status status-${item.estado.toLowerCase().replace(' ', '-')}`}><i />{item.estado}</span></td><td><button className="row-action" aria-label={`Acciones para ${item.nombre}`}><MoreHorizontal size={17} /></button></td></tr>)}</tbody></table></div>
}
