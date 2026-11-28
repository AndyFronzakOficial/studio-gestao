/* ============================================================
   Studio Gestão — Compartilhamento (copiar link, URL pública)
   ============================================================ */

/** URL base do app (origem atual) */
export function urlBase(): string {
  return typeof window !== 'undefined' ? window.location.origin : ''
}

/** monta a URL de uma página pública, ex.: urlPublico('agendar/meu-slug') */
export function urlPublico(caminho: string): string {
  return `${urlBase()}/publico/${caminho.replace(/^\//, '')}`
}

/** copia para a área de transferência (com fallback para navegadores antigos) */
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto)
    return true
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = texto
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      document.execCommand('copy')
      area.remove()
      return true
    } catch {
      return false
    }
  }
}
