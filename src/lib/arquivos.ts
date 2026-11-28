/* ============================================================
   Studio Gestão — Utilitários de arquivos
   CSV (Excel BR com ;), ICS (Google Agenda), impressão/PDF,
   leitura de arquivos e redimensionamento de imagens.
   ============================================================ */

/** dispara download de um conteúdo de texto */
export function baixarArquivo(nome: string, conteudo: string, tipoMime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([conteudo], { type: tipoMime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  URL.revokeObjectURL(url)
}

/** exporta CSV compatível com Excel BR (separador ; e BOM) */
export function exportarCSV(nome: string, cabecalho: string[], linhas: (string | number)[][]): void {
  const escapar = (v: string | number) => {
    const s = String(v ?? '')
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const corpo = [cabecalho.map(escapar).join(';'), ...linhas.map(l => l.map(escapar).join(';'))].join('\n')
  baixarArquivo(nome, '\ufeff' + corpo, 'text/csv;charset=utf-8')
}

/** faz parse de CSV simples (aceita ; ou ,) — para importação de clientes */
export function lerCSV(texto: string): string[][] {
  const separador = (texto.split(';').length ?? 0) > (texto.split(',').length ?? 0) ? ';' : ','
  const linhas: string[][] = []
  let campo = ''
  let linha: string[] = []
  let entreAspas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (entreAspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++ }
      else if (c === '"') entreAspas = false
      else campo += c
    } else if (c === '"') entreAspas = true
    else if (c === separador) { linha.push(campo.trim()); campo = '' }
    else if (c === '\n') { linha.push(campo.trim()); linhas.push(linha); linha = []; campo = '' }
    else if (c !== '\r') campo += c
  }
  if (campo || linha.length) { linha.push(campo.trim()); linhas.push(linha) }
  return linhas.filter(l => l.some(c => c !== ''))
}

/** lê um arquivo como texto */
export function lerArquivoTexto(arquivo: File): Promise<string> {
  return new Promise((resolver, rejeitar) => {
    const leitor = new FileReader()
    leitor.onload = () => resolver(String(leitor.result ?? ''))
    leitor.onerror = rejeitar
    leitor.readAsText(arquivo)
  })
}

/** lê um arquivo como dataURL */
function lerComoDataURL(arquivo: File): Promise<string> {
  return new Promise((resolver, rejeitar) => {
    const leitor = new FileReader()
    leitor.onload = () => resolver(String(leitor.result ?? ''))
    leitor.onerror = rejeitar
    leitor.readAsDataURL(arquivo)
  })
}

/**
 * Redimensiona uma imagem no navegador antes de guardar (economiza
 * localStorage / banda no Supabase). Retorna dataURL JPEG.
 */
export function redimensionarImagem(arquivo: File, maxLado = 1000, qualidade = 0.72): Promise<string> {
  return lerComoDataURL(arquivo).then(
    dataUrl =>
      new Promise<string>(resolver => {
        const img = new Image()
        img.onload = () => {
          const escala = Math.min(1, maxLado / Math.max(img.width, img.height))
          const largura = Math.round(img.width * escala)
          const altura = Math.round(img.height * escala)
          const canvas = document.createElement('canvas')
          canvas.width = largura
          canvas.height = altura
          const ctx = canvas.getContext('2d')
          if (!ctx) return resolver(dataUrl)
          ctx.drawImage(img, 0, 0, largura, altura)
          resolver(canvas.toDataURL('image/jpeg', qualidade))
        }
        img.onerror = () => resolver(dataUrl)
        img.src = dataUrl
      }),
  )
}

/** gera e baixa um .ics com os eventos (Google Agenda aceita importar) */
export function gerarICS(
  nomeArquivo: string,
  eventos: Array<{ titulo: string; data: string; hora: string; local: string; descricao?: string }>,
): void {
  const formatarDia = (iso: string) => iso.replace(/-/g, '')
  const formatarHora = (hora: string) => (hora || '00:00').replace(':', '') + '00'
  const escapar = (t: string) => (t || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n')
  const linhas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Studio Gestao//PT-BR//',
    'CALSCALE:GREGORIAN',
  ]
  for (const e of eventos) {
    linhas.push(
      'BEGIN:VEVENT',
      `UID:${formatarDia(e.data)}-${formatarHora(e.hora)}-studiogestao`,
      `DTSTART:${formatarDia(e.data)}T${formatarHora(e.hora)}`,
      `DTEND:${formatarDia(e.data)}T${formatarHora(e.hora)}`,
      `SUMMARY:${escapar(e.titulo)}`,
      e.local ? `LOCATION:${escapar(e.local)}` : '',
      e.descricao ? `DESCRIPTION:${escapar(e.descricao)}` : '',
      'END:VEVENT',
    )
  }
  linhas.push('END:VCALENDAR')
  baixarArquivo(nomeArquivo, linhas.filter(Boolean).join('\r\n'), 'text/calendar;charset=utf-8')
}

/** extrai VEVENTs de um arquivo .ics importado do Google */
export function lerICS(texto: string): Array<{ titulo: string; data: string; local: string }> {
  const eventos: Array<{ titulo: string; data: string; local: string }> = []
  const blocos = texto.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? []
  for (const bloco of blocos) {
    const resumo = bloco.match(/SUMMARY[^:]*:(.*)/)?.[1]?.trim()
    const data = bloco.match(/DTSTART[^:]*:(\d{4}-\d{2}-\d{2}|\d{8})/)?.[1] ?? ''
    if (!resumo || !data) continue
    const iso = data.includes('-') ? data : `${data.slice(0, 4)}-${data.slice(4, 6)}-${data.slice(6, 8)}`
    const local = bloco.match(/LOCATION[^:]*:(.*)/)?.[1]?.trim() ?? ''
    eventos.push({ titulo: resumo.replace(/\\,/g, ',').replace(/\\;/g, ';'), data: iso, local })
  }
  return eventos
}

/**
 * Abre uma janela de impressão (usuário pode "Salvar como PDF").
 * Fallback: baixa um arquivo .html com o mesmo conteúdo.
 */
export function janelaImprimir(titulo: string, corpoHTML: string): void {
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<title>${titulo}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#111;padding:28px;font-size:13px}
  h1{font-size:20px;margin:0 0 4px}
  .sub{color:#666;font-size:12px;margin-bottom:18px}
  table{width:100%;border-collapse:collapse;margin-top:10px}
  th,td{border:1px solid #ccc;padding:6px 9px;text-align:left;font-size:12px}
  th{background:#f0f2f5}
  .kv{display:flex;justify-content:space-between;border-bottom:1px solid #eee;padding:6px 0}
  .direita{text-align:right}
</style></head><body>${corpoHTML}
<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script>
</body></html>`
  const janela = window.open('', '_blank')
  if (janela) {
    janela.document.write(html)
    janela.document.close()
  } else {
    baixarArquivo(`${titulo.replace(/\s+/g, '-').toLowerCase()}.html`, html, 'text/html;charset=utf-8')
  }
}
