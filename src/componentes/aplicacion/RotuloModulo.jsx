// Rótulo compartido para identificar cada módulo con un icono discreto.
export default function RotuloModulo({ icono: Icono, children }) {
  return <div className="rotulo-modulo"><Icono size={15} strokeWidth={1.8} aria-hidden="true" /><span>{children}</span></div>
}
