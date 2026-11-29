// Botón reutilizable con variantes semánticas para acciones y acciones secundarias.
export default function Boton({ children, variante = 'primary', clase = '', ...props }) {
  return <button className={`button button-${variante} ${clase}`} {...props}>{children}</button>
}
