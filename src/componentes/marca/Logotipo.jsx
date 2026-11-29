import { Flame } from 'lucide-react'

// Marca compacta compartida por el acceso y el panel de administración.
export default function Logotipo({ compacto = false }) {
  return <span className="brand"><span className="brand-mark"><Flame size={19} strokeWidth={2.4} /></span>{!compacto && <span>Phoenix<span className="brand-muted"> Manager</span></span>}</span>
}
