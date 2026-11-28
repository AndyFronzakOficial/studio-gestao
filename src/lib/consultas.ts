/* ============================================================
   Studio Gestão — Consultas derivadas
   Funções puras que calculam números e listas a partir do Banco.
   Usadas pelo Dashboard, Financeiro, Calendário e Projetos.
   ============================================================ */
import { format, parseISO } from 'date-fns'
import { hojeISO, mesCurto } from './formatadores'
import { feriadoISO } from './feriados'
import type { Banco, EventoAgenda, Projeto, Transacao } from './tipos'

const ETAPAS_ENCERRADAS = ['concluido', 'arquivado']

/** busca um cliente pelo id (ou null) */
export function cliente(banco: Banco, id: string | null | undefined) {
  if (!id) return null
  return banco.clientes.find(c => c.id === id) ?? null
}

/** nome do cliente pelo id (ou '—') */
export function clienteNome(banco: Banco, id: string | null | undefined): string {
  return cliente(banco, id)?.nome ?? '—'
}

export function estaAtivo(p: Projeto): boolean {
  return !ETAPAS_ENCERRADAS.includes(p.etapa)
}

export function receitaNoMes(banco: Banco, mk: string): number {
  return banco.transacoes.filter(t => t.tipo === 'receita' && t.data.slice(0, 7) === mk).reduce((s, t) => s + t.valor, 0)
}

export function despesaNoMes(banco: Banco, mk: string): number {
  return banco.transacoes.filter(t => t.tipo === 'despesa' && t.data.slice(0, 7) === mk).reduce((s, t) => s + t.valor, 0)
}

export function lucroNoMes(banco: Banco, mk: string): number {
  return receitaNoMes(banco, mk) - despesaNoMes(banco, mk)
}

/** série dos últimos N meses (inclui o mês atual por último) */
export function serieMeses(banco: Banco, qtd: number, extrator: (b: Banco, mk: string) => number): Array<{ nome: string; valor: number }> {
  const hoje = new Date()
  const meses: Array<{ nome: string; valor: number }> = []
  for (let i = qtd - 1; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
    const mk = format(d, 'yyyy-MM')
    meses.push({ nome: mesCurto(mk), valor: extrator(banco, mk) })
  }
  return meses
}

/** variação % entre dois valores (null = estável / sem base) */
export function variacao(atual: number, anterior: number): { pct: number | null; texto: string } {
  if (anterior === 0) return { pct: null, texto: 'estável' }
  const pct = Math.round(((atual - anterior) / Math.abs(anterior)) * 100)
  return { pct, texto: `${pct >= 0 ? '+' : ''}${pct}%` }
}

/** soma de mês anterior */
export function mesAnteriorDe(mk: string): string {
  const [ano, mes] = mk.split('-').map(Number)
  const d = new Date(ano, mes - 2, 1)
  return format(d, 'yyyy-MM')
}

/** parcelas de projetos vencidas e não pagas */
export function parcelasVencidas(banco: Banco): { n: number; tot: number } {
  const hoje = hojeISO()
  let n = 0, tot = 0
  banco.projetos.forEach(p => p.parcelas.forEach(x => {
    if (!x.paga && x.venc && x.venc < hoje) { n++; tot += x.valor }
  }))
  return { n, tot }
}

/** saldo aberto de um projeto */
export function saldoAberto(p: Projeto): number {
  const pago = p.parcelas.reduce((s, x) => s + (x.paga ? x.valor : 0), 0)
  return Math.max(0, (p.valorTotal || 0) - pago)
}

export function aReceberPendente(banco: Banco): number {
  return banco.aReceber.filter(x => x.status === 'pendente').reduce((s, x) => s + x.valor, 0)
}

export function aPagarPendente(banco: Banco): number {
  return banco.aPagar.filter(x => x.status === 'pendente').reduce((s, x) => s + x.valor, 0)
}

/** a receber que vence nos próximos N dias */
export function aReceber7Dias(banco: Banco, dias = 7): number {
  const hoje = hojeISO()
  const limite = new Date(); limite.setDate(limite.getDate() + dias)
  const limiteISO = format(limite, 'yyyy-MM-dd')
  return banco.aReceber.filter(x => x.status === 'pendente' && x.venc >= hoje && x.venc <= limiteISO).reduce((s, x) => s + x.valor, 0)
}

/** projetos com data passada que ainda não foram concluídos */
export function projetosAtrasados(banco: Banco): Projeto[] {
  const hoje = hojeISO()
  return banco.projetos.filter(p => p.data && p.data < hoje && estaAtivo(p))
}

/** projetos nesta semana (a partir de hoje) */
export function projetosEstaSemana(banco: Banco): Projeto[] {
  const hoje = new Date()
  const fim = new Date(); fim.setDate(fim.getDate() + 7)
  const iniISO = format(hoje, 'yyyy-MM-dd')
  const fimISO = format(fim, 'yyyy-MM-dd')
  return banco.projetos.filter(p => p.data >= iniISO && p.data <= fimISO && p.etapa !== 'arquivado')
}

export function contratosAguardando(banco: Banco): number {
  return banco.contratos.filter(c => c.status === 'enviado').length
}

export function emEdicao(banco: Banco): number {
  return banco.projetos.filter(p => p.etapa === 'edicao').length
}

/** valor total contratado por cliente (projetos não arquivados) */
export function valorContratadoCliente(banco: Banco, clienteId: string): number {
  return banco.projetos.filter(p => p.clienteId === clienteId && p.etapa !== 'arquivado').reduce((s, p) => s + (p.valorTotal || 0), 0)
}

/** consolidado de eventos para o calendário */
export function eventosDoMes(banco: Banco, mk: string): EventoAgenda[] {
  const eventos: EventoAgenda[] = []
  for (const p of banco.projetos) {
    if (p.data && p.data.slice(0, 7) === mk) {
      eventos.push({ tipo: 'projeto', id: p.id, data: p.data, hora: p.hora, titulo: p.titulo, clienteId: p.clienteId, local: p.local, valor: p.valorTotal, etapa: p.etapa })
    }
  }
  for (const c of banco.compromissos) {
    if (c.data.slice(0, 7) === mk) {
      eventos.push({ tipo: 'compromisso', id: c.id, data: c.data, hora: c.hora, titulo: c.titulo, clienteId: c.clienteId, local: c.local })
    }
  }
  return eventos.sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora))
}

export function eventosDoDia(banco: Banco, iso: string): EventoAgenda[] {
  return eventosDoMes(banco, iso.slice(0, 7)).filter(e => e.data === iso)
}

/** dias do mês sem nenhum evento (vagas) */
export function diasLivresDoMes(banco: Banco, mk: string): number {
  const eventos = eventosDoMes(banco, mk)
  const [ano, mes] = mk.split('-').map(Number)
  const totalDias = new Date(ano, mes, 0).getDate()
  let livres = 0
  for (let d = 1; d <= totalDias; d++) {
    const iso = `${mk}-${String(d).padStart(2, '0')}`
    if (!eventos.some(e => e.data === iso)) livres++
  }
  return livres
}

/** valor somado dos projetos de um dia (badge verde do calendário) */
export function valorDoDia(banco: Banco, iso: string): number {
  return banco.projetos.filter(p => p.data === iso).reduce((s, p) => s + (p.valorTotal || 0), 0)
}

/** próxima data de projeto a partir de hoje */
export function proximosProjetos(banco: Banco, qtd = 5): Projeto[] {
  const hoje = hojeISO()
  return banco.projetos
    .filter(p => p.data >= hoje && p.etapa !== 'arquivado')
    .sort((a, b) => a.data.localeCompare(b.data))
    .slice(0, qtd)
}

/** transações agrupadas por categoria */
export function porCategoria(txs: Transacao[]): Array<{ nome: string; valor: number }> {
  const mapa = new Map<string, number>()
  for (const t of txs) mapa.set(t.categoria || 'Outros', (mapa.get(t.categoria || 'Outros') ?? 0) + t.valor)
  return [...mapa.entries()].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor)
}

/** nome do feriado de uma data ISO */
export function feriadoDe(iso: string): string | null {
  return feriadoISO(iso)
}

/** extrai dia ISO de um Date */
export function paraISO(d: Date): string {
  return format(d, 'yyyy-MM-dd')
}

/** dias de um mês: lista ISO de 1..último dia */
export function diasDoMes(mk: string): string[] {
  const [ano, mes] = mk.split('-').map(Number)
  const total = new Date(ano, mes, 0).getDate()
  return Array.from({ length: total }, (_, i) => `${mk}-${String(i + 1).padStart(2, '0')}`)
}

/** posição do dia na semana (0=domingo) */
export function diaSemanaISO(iso: string): number {
  return parseISO(iso).getDay()
}
