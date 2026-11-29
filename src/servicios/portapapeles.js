// Copia un texto mediante la API segura del navegador.
export async function copiarTexto(texto) {
  if (!navigator.clipboard?.writeText) throw new Error('El navegador no permite copiar desde esta página.')
  await navigator.clipboard.writeText(String(texto))
}
