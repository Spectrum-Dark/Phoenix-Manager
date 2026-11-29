// Presenta un formulario corto y centrado, adaptado primero a teléfonos.
export default function MarcoAutenticacion({ children, modo = "acceso" }) {
  const esRegistro = modo === "registro";
  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-heading">
          <h1>{esRegistro ? "Crear cuenta" : "Iniciar sesión"}</h1>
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
