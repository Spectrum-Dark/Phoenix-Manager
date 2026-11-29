import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import MarcoAutenticacion from "../../componentes/autenticacion/MarcoAutenticacion.jsx";
import Campo from "../../componentes/interfaz/Campo.jsx";
import Boton from "../../componentes/interfaz/Boton.jsx";
import { useAuth } from "../../contexto/useAuth.js";
import { limpiarUsuario, validarAcceso } from "../../esquemas/autenticacion.js";
import { iniciarSesion } from "../../servicios/autenticacion.js";

// Permite entrar con las credenciales de Auth/login del Realtime Database.
export default function Login() {
  const { entrar } = useAuth();
  const navegar = useNavigate();
  const [datos, setDatos] = useState({ usuario: "", contrasena: "" });
  const [errores, setErrores] = useState({});
  const [cargando, setCargando] = useState(false);

  // Valida localmente antes de comprobar las credenciales con el servicio.
  async function enviar(evento) {
    evento.preventDefault();
    const validacion = validarAcceso(datos);
    if (Object.keys(validacion).length) {
      setErrores(validacion);
      return;
    }
    setErrores({});
    setCargando(true);
    try {
      entrar(await iniciarSesion(datos));
      navegar("/app", { replace: true });
    } catch (error) {
      setErrores({ general: error.message });
    } finally {
      setCargando(false);
    }
  }

  // Mantiene limpio el nombre de usuario y quita el error cuando se corrige el campo.
  function cambiar(evento) {
    const { name, value } = evento.target;
    setDatos((actual) => ({
      ...actual,
      [name]: name === "usuario" ? limpiarUsuario(value) : value,
    }));
    setErrores((actual) => ({ ...actual, [name]: "", general: "" }));
  }

  return (
    <MarcoAutenticacion modo="acceso">
      <form className="auth-form" onSubmit={enviar} noValidate>
        <Campo
          etiqueta="Nombre de usuario"
          nombre="usuario"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Tu usuario"
          value={datos.usuario}
          onChange={cambiar}
          error={errores.usuario}
          required
        />
        <Campo
          etiqueta="Contraseña"
          nombre="contrasena"
          type="password"
          autoComplete="current-password"
          placeholder="Tu contraseña"
          value={datos.contrasena}
          onChange={cambiar}
          error={errores.contrasena}
          required
        />
        {errores.general && (
          <p className="form-notice" role="alert">
            {errores.general}
          </p>
        )}
        <Boton type="submit" disabled={cargando}>
          {cargando ? "Validando…" : "Iniciar sesión"}
        </Boton>
        <p className="auth-switch">
          ¿Primera vez aquí? <Link to="/registro">Crear cuenta</Link>
        </p>
      </form>
    </MarcoAutenticacion>
  );
}
