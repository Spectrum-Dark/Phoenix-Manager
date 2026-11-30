import { ArrowDownToLine, ArrowRight, Gamepad2, History } from 'lucide-react'
import { Link } from 'react-router-dom'
import apkDescarga from '../../apk/Phoenix.apk?url'
import './Portada.css'

function VistaPreviaProducto() {
  return <div className="public-preview" aria-label="Vista previa del panel Phoenix Manager">
    <div className="public-preview-bar">
      <span className="public-preview-brand"><img src="/icons/icon-192.png" alt="" width="30" height="30" />Phoenix Manager</span>
      <span className="public-preview-avatar" aria-hidden="true">FM</span>
    </div>
    <div className="public-preview-content">
      <div className="public-preview-heading"><div><span>ACTIVIDAD RECIENTE</span><h2>Solicitud de recarga</h2></div><span className="public-preview-status"><i />En espera</span></div>
      <div className="public-preview-card">
        <span className="public-preview-game-icon"><Gamepad2 size={19} /></span>
        <div className="public-preview-game"><strong>Free Fire</strong><span>1 destino</span></div>
        <strong className="public-preview-amount">C$180.00</strong>
      </div>
      <div className="public-preview-bottom"><span><History size={15} /> Consulta tus movimientos</span></div>
    </div>
  </div>
}

export default function Portada() {
  return <div className="public-site">
    <a className="public-skip-link" href="#contenido">Saltar al contenido</a>
    <header className="public-header">
      <div className="public-wrap public-nav">
        <Link className="public-brand" to="/" aria-label="Phoenix Manager, inicio"><img src="/icons/icon-192.png" alt="" width="36" height="36" /><span>Phoenix Manager</span></Link>
        <Link className="public-nav-login" to="/login">Entrar a mi cuenta <ArrowRight size={16} /></Link>
      </div>
    </header>

    <main id="contenido" className="public-main">
      <section className="public-hero" aria-labelledby="public-title">
        <div className="public-wrap public-hero-grid">
          <div className="public-hero-copy" data-enter>
            <p className="public-eyebrow"><span />RECARGAS DE JUEGOS, MÁS FÁCILES</p>
            <h1 id="public-title">Todo tu servicio de recargas, en un solo lugar.</h1>
            <p className="public-lead">Guarda tus IDs, envía solicitudes y consulta su estado desde Phoenix Manager.</p>
            <div className="public-game-list" aria-label="Juegos disponibles"><span>Free Fire</span><i /><span>Roblox</span><i /><span>Blood Strike</span></div>
            <div className="public-hero-actions">
              <a className="public-button public-button-primary" href={apkDescarga} download="Phoenix.apk"><ArrowDownToLine size={18} />Descargar para Android</a>
            </div>
            <p className="public-platform-note">APK para Android · también puedes usarlo desde la web</p>
          </div>
          <div className="public-hero-product" data-enter><VistaPreviaProducto /></div>
        </div>
      </section>
    </main>
    <footer className="public-footer"><div className="public-wrap"><span>© Phoenix Manager</span></div></footer>
  </div>
}
