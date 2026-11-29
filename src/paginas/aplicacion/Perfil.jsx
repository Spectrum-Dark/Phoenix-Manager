import { BadgeCheck, CircleUserRound, ShieldCheck } from 'lucide-react'
import RotuloModulo from '../../componentes/aplicacion/RotuloModulo.jsx'
import FormularioCambioContrasena from '../../componentes/aplicacion/FormularioCambioContrasena.jsx'

// Presenta el perfil de la sesión activa y ofrece sus controles de seguridad.
export default function Perfil({ usuario }) {
  const iniciales = (usuario.nombre || usuario.usuario || 'PM').split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((parte) => parte[0]).join('').toUpperCase()
  const rol = usuario.rol === 'admin' ? 'Administrador' : 'Cliente'

  return <section className="profile-page" aria-labelledby="profile-page-title">
    <header className="profile-page-heading"><div><RotuloModulo icono={CircleUserRound}>MI PERFIL</RotuloModulo><h1 id="profile-page-title">Mi perfil</h1><p>Información de tu cuenta y opciones de seguridad.</p></div></header>

    <section className="panel-card profile-account-panel" aria-labelledby="profile-account-title">
      <header className="profile-identity">
        <span className="profile-avatar">{iniciales}</span>
        <div className="profile-identity-copy"><h2 id="profile-account-title">{usuario.nombre}</h2><p>@{usuario.usuario}</p></div>
        <span className="profile-active-badge"><i />Cuenta activa</span>
      </header>
      <div className="profile-account-fields">
        <article><span>Nombre completo</span><strong>{usuario.nombre || '—'}</strong></article>
        <article><span>Nombre de usuario</span><strong>@{usuario.usuario || '—'}</strong></article>
        <article><span>ID de cuenta</span><strong className="profile-account-id">{usuario.userId || '—'}</strong></article>
        <article><span>Tipo de cuenta</span><strong className="profile-role"><ShieldCheck size={15} />{rol}</strong></article>
      </div>
      <p className="profile-account-note"><BadgeCheck size={16} />Estos datos identifican tu cuenta dentro de Phoenix Manager.</p>
    </section>

    <FormularioCambioContrasena usuario={usuario} />
  </section>
}
