import { Link } from 'react-router-dom'
import Logotipo from '../marca/Logotipo.jsx'

// Presenta un formulario corto y centrado, adaptado primero a teléfonos.
export default function MarcoAutenticacion({ children, modo = "acceso" }) {
  const esRegistro = modo === "registro";
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="auth-brand" to="/login" aria-label="Phoenix Manager">
          <Logotipo />
        </Link>
        <div className="auth-heading">
          <h1 id="auth-title">{esRegistro ? "Crear cuenta" : "Iniciar sesión"}</h1>
          <p>
            {esRegistro
              ? "Regístrate para gestionar tus recargas."
              : "Ingresa con tu usuario y contraseña."}
          </p>
        </div>
        {children}
      </section>
    </main>
  );
}
