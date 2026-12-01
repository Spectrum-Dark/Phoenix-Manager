import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

// Campo reutilizable que conecta etiqueta, ayuda y error accesible.
export default function Campo({ etiqueta, nombre, error, ayuda, permitirMostrar = false, ...props }) {
  const [visible, setVisible] = useState(false)
  const idError = `${nombre}-error`
  const tipo = permitirMostrar && props.type === 'password' && visible ? 'text' : props.type
  return <div className="field"><label htmlFor={nombre}>{etiqueta}</label>{permitirMostrar && props.type === 'password' ? <span className="field-password-input"><input id={nombre} name={nombre} aria-invalid={Boolean(error)} aria-describedby={error ? idError : ayuda ? `${nombre}-help` : undefined} {...props} type={tipo} /><button type="button" aria-label={visible ? `Ocultar ${etiqueta.toLocaleLowerCase()}` : `Mostrar ${etiqueta.toLocaleLowerCase()}`} aria-pressed={visible} onClick={() => setVisible((actual) => !actual)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></span> : <input id={nombre} name={nombre} aria-invalid={Boolean(error)} aria-describedby={error ? idError : ayuda ? `${nombre}-help` : undefined} {...props} />}{error && <small className="field-error" id={idError}>{error}</small>}{ayuda && !error && <small className="field-help" id={`${nombre}-help`}>{ayuda}</small>}</div>
}
