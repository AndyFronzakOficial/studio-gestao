/* ============================================================
   Studio Gestão — Formatadores (pt-BR)
   ============================================================ */
import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'

const fmtMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtNumero = new Intl.NumberFormat('pt-BR')

/** R$ 1.234,56 */
export function moeda(valor: number): string {
  return fmtMoeda.format(Number.isFinite(valor) ? valor : 0)
}

/** 1.234 */
export function numero(valor: number): string {
  return fmtNumero.format(valor)
}

/** R$ 1,5k — versão curta para badges do calendário */
export function moedaCurta(valor: number): string {
  if (valor >= 1000) {
    const k = (valor / 1000).toFixed(1).replace('.', ',').replace(',0', '')
    return `R$${k}k`
  }
  return `R$${Math.round(valor)}`
}

export function hojeISO(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

/** 'YYYY-MM' do mês de hoje */
export function mesAtual(): string {
  return format(new Date(), 'yyyy-MM')
}

/** '2026-11' → 'Novembro de 2026' */
export function mesTitulo(mk: string): string {
  const [ano, mes] = mk.split('-').map(Number)
  const d = new Date(ano, mes - 1, 1)
  return format(d, 'MMMM \'de\' yyyy', { locale: ptBR })
}

/** '2026-11' → 'nov/26' (para eixos de gráficos) */
export function mesCurto(mk: string): string {
  const [ano, mes] = mk.split('-').map(Number)
  return format(new Date(ano, mes - 1, 1), 'MMM/yy', { locale: ptBR })
}

/** ISO → '28/11/2026' */
export function dataCurta(iso: string): string {
  if (!iso) return '—'
  try { return format(parseISO(iso), 'dd/MM/yyyy') } catch { return iso }
}

/** ISO → '28/11' */
export function dataDiaMes(iso: string): string {
  if (!iso) return '—'
  try { return format(parseISO(iso), 'dd/MM') } catch { return iso }
}

/** ISO → 'sábado, 28 de novembro' */
export function dataLonga(iso: string): string {
  if (!iso) return '—'
  try { return format(parseISO(iso), "EEEE, d 'de' MMMM", { locale: ptBR }) } catch { return iso }
}

/** ISO → '28 de nov. de 2026' */
export function dataMedia(iso: string): string {
  if (!iso) return '—'
  try { return format(parseISO(iso), "d 'de' MMM 'de' yyyy", { locale: ptBR }) } catch { return iso }
}

/** ISO → 'seg' */
export function diaSemanaCurto(iso: string): string {
  if (!iso) return '—'
  try { return format(parseISO(iso), 'EEEEEE', { locale: ptBR }) } catch { return iso }
}

/** soma dias a uma data ISO */
export function somarDias(iso: string, dias: number): string {
  const d = parseISO(iso)
  d.setDate(d.getDate() + dias)
  return format(d, 'yyyy-MM-dd')
}

/** 'Ana Ribeiro Silva' → 'AR' (avatar) */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/)
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase()
}

/** cor estável a partir de um id (para avatares) */
const PALETA_AVATAR = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#ef4444', '#84cc16']
export function corAvatar(id: string): string {
  let soma = 0
  for (const c of id) soma += c.charCodeAt(0)
  return PALETA_AVATAR[soma % PALETA_AVATAR.length]
}

/** 'Casamento Ana e Pedro!' → 'casamento-ana-e-pedro' */
export function slugificar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

/** gera id único local */
export function novoId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

/** comparação alfabética pt-BR */
export function ordenarTexto(a: string, b: string): number {
  return a.localeCompare(b, 'pt-BR', { sensitivity: 'base' })
}
