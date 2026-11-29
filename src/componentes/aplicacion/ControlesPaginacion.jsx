import { ChevronLeft, ChevronRight } from 'lucide-react'

// Controles compartidos para mantener las listas en páginas de diez registros.
export default function ControlesPaginacion({ pagina, totalPaginas, inicio, fin, total, entidad, alCambiar }) {
  return <nav className="requests-pagination" aria-label={`Paginación de ${entidad}`}>
    <p aria-live="polite">Mostrando <strong>{inicio + 1}–{fin}</strong> de <strong>{total}</strong> {entidad}</p>
    <div>
      <button type="button" aria-label="Página anterior" onClick={() => alCambiar(pagina - 1)} disabled={pagina <= 1}><ChevronLeft size={17} /></button>
      <span>Página {pagina} de {totalPaginas}</span>
      <button type="button" aria-label="Página siguiente" onClick={() => alCambiar(pagina + 1)} disabled={pagina >= totalPaginas}><ChevronRight size={17} /></button>
    </div>
  </nav>
}
