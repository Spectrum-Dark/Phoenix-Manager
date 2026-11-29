// Campo reutilizable que conecta etiqueta, ayuda y error accesible.
export default function Campo({ etiqueta, nombre, error, ayuda, ...props }) {
  const idError = `${nombre}-error`
  return <div className="field"><label htmlFor={nombre}>{etiqueta}</label><input id={nombre} name={nombre} aria-invalid={Boolean(error)} aria-describedby={error ? idError : ayuda ? `${nombre}-help` : undefined} {...props} />{error && <small className="field-error" id={idError}>{error}</small>}{ayuda && !error && <small className="field-help" id={`${nombre}-help`}>{ayuda}</small>}</div>
}
