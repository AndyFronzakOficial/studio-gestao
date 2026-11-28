/* ============================================================
   Studio Gestão — Dashboard
   Indicadores do mês (meta, despesas, lucro, projetos), agenda
   da semana (clique no dia → Projetos), compromissos de hoje e
   rotina do estúdio. Inclui a busca global no topo.
   ============================================================ */
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, Briefcase, Clock, FileText, Plus, Receipt, Search, Trophy, Wallet,
} from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { CabecalhoPagina, Cartao, Insignia } from '@/componentes/ui'
import { MiniLinha } from '@/componentes/graficos'
import { ModalCompromisso } from '@/componentes/modais'
import {
  aReceber7Dias, contratosAguardando, despesaNoMes, emEdicao, eventosDoDia, estaAtivo, lucroNoMes,
  mesAnteriorDe, parcelasVencidas, receitaNoMes, serieMeses, variacao,
} from '@/lib/consultas'
import { diaSemanaCurto, dataLonga, hojeISO, mesAtual, moeda, numero, somarDias } from '@/lib/formatadores'
import type { Compromisso } from '@/lib/tipos'

export function Dashboard() {
  const { banco } = useApp()
  const navegar = useNavigate()

  const mk = mesAtual()
  const mkAnt = mesAnteriorDe(mk)
  const meta = banco.configuracoes.metaMensal
  const lucro = lucroNoMes(banco, mk)
  const despesas = despesaNoMes(banco, mk)
  const receita = receitaNoMes(banco, mk)
  const lucroAnt = lucroNoMes(banco, mkAnt)
  const despAnt = despesaNoMes(banco, mkAnt)
  const pctMeta = meta > 0 ? (lucro / meta) * 100 : 0
  const metaBatida = meta > 0 && lucro >= meta

  const projetosAtivos = banco.projetos.filter(estaAtivo).length
  const emProducao = banco.projetos.filter(p => p.etapa === 'em_andamento').length
  const vencidas = parcelasVencidas(banco)

  const serieLucro = serieMeses(banco, 6, lucroNoMes)
  const serieDespesa = serieMeses(banco, 6, despesaNoMes)
  const serieReceita = serieMeses(banco, 6, receitaNoMes)
  const serieProjetos = serieMeses(banco, 6, (b, m) => b.projetos.filter(p => p.criado.slice(0, 7) === m).length)

  const varLucro = variacao(lucro, lucroAnt)
  const varDespesa = variacao(despesas, despAnt)

  /* agenda da semana: 7 dias a partir de hoje */
  const diasSemana = useMemo(() => Array.from({ length: 7 }, (_, i) => somarDias(hojeISO(), i)), [])
  const eventosHoje = eventosDoDia(banco, hojeISO())

  /* compromissos editáveis */
  const [compromissoEdicao, setCompromissoEdicao] = useState<Compromisso | null>(null)
  const [novoCompromisso, setNovoCompromisso] = useState(false)

  /* busca global */
  const [busca, setBusca] = useState('')
  const resultados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (termo.length < 2) return null
    const clientes = banco.clientes.filter(c =>
      c.nome.toLowerCase().includes(termo) || c.email.toLowerCase().includes(termo) || c.telefone.toLowerCase().includes(termo),
    ).slice(0, 4)
    const projetos = banco.projetos.filter(p =>
      p.titulo.toLowerCase().includes(termo) || p.local.toLowerCase().includes(termo),
    ).slice(0, 4)
    return { clientes, projetos }
  }, [busca, banco])

  return (
    <div>
      <CabecalhoPagina
        titulo="Dashboard"
        sub="Visão geral do seu estúdio"
        acoes={
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-suave" />
            <input
              value={busca}
              onChange={e => setBusca(e.target.value)}
              placeholder="Pesquisar cliente, projeto ou local..."
              className="w-full rounded-full border border-linha bg-elevado py-2 pl-9 pr-4 text-sm outline-none transition focus:border-marca sm:w-72"
            />
            {resultados && (
              <div className="absolute right-0 z-50 mt-2 w-full min-w-[280px] overflow-hidden rounded-xl border border-linha bg-painel shadow-2xl sm:w-96">
                {resultados.clientes.length === 0 && resultados.projetos.length === 0 && (
                  <p className="px-4 py-3 text-sm text-suave">Nada encontrado para "{busca}".</p>
                )}
                {resultados.clientes.length > 0 && (
                  <div className="p-1.5">
                    <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-suave">Clientes</p>
                    {resultados.clientes.map(c => (
                      <button key={c.id} onClick={() => navegar(`/clientes?busca=${encodeURIComponent(busca)}`)}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-elevado">
                        <b className="truncate">{c.nome}</b>
                        <span className="ml-auto text-xs text-suave">{c.telefone}</span>
                      </button>
                    ))}
                  </div>
                )}
                {resultados.projetos.length > 0 && (
                  <div className="border-t border-linha p-1.5">
                    <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-suave">Projetos</p>
                    {resultados.projetos.map(p => (
                      <button key={p.id} onClick={() => navegar(`/projetos?busca=${encodeURIComponent(busca)}`)}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-elevado">
                        <b className="truncate">{p.titulo}</b>
                        <span className="ml-auto text-xs text-suave">{p.data.split('-').reverse().join('/')}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        }
      />

      {/* ---------- indicadores do mês ---------- */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <CartaoIndicador
          titulo="Meta batida"
          icone={<Trophy className="size-[18px]" />}
          corIcone="bg-amber-500/15 text-amber-400"
          valor={moeda(meta)}
          dadosLinha={serieLucro.map(d => d.valor)}
          corLinha="#10b981"
          insignia={
            <Insignia cor={metaBatida ? 'verde' : 'ambar'}>
              {Math.round(pctMeta)}% atingido
            </Insignia>
          }
          sub={metaBatida ? 'Meta do mês batida!' : `Faltam ${moeda(Math.max(0, meta - lucro))}`}
        />
        <CartaoIndicador
          titulo="Despesas do mês"
          icone={<Receipt className="size-[18px]" />}
          corIcone="bg-red-500/15 text-red-400"
          valor={moeda(despesas)}
          dadosLinha={serieDespesa.map(d => d.valor)}
          corLinha="#f87171"
          insignia={
            <Insignia cor={varDespesa.pct !== null && varDespesa.pct > 0 ? 'vermelha' : 'verde'}>
              {varDespesa.pct !== null && (varDespesa.pct > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />)}
              {varDespesa.texto}
            </Insignia>
          }
          sub="vs. mês anterior"
        />
        <CartaoIndicador
          titulo="Lucro do mês"
          icone={<Wallet className="size-[18px]" />}
          corIcone="bg-emerald-500/15 text-emerald-400"
          valor={moeda(lucro)}
          dadosLinha={serieLucro.map(d => d.valor)}
          corLinha="#10b981"
          insignia={
            <Insignia cor={varLucro.pct !== null && varLucro.pct >= 0 ? 'verde' : 'vermelha'}>
              {varLucro.pct !== null && (varLucro.pct >= 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />)}
              {varLucro.texto}
            </Insignia>
          }
          sub="vs. mês anterior"
        />
        <CartaoIndicador
          titulo="Projetos ativos"
          icone={<Briefcase className="size-[18px]" />}
          corIcone="bg-yellow-500/15 text-yellow-400"
          valor={numero(projetosAtivos)}
          dadosLinha={serieProjetos.map(d => d.valor)}
          corLinha="#facc15"
          insignia={<Insignia cor="amarela">{receita > 0 ? moeda(receita) : 'R$ 0'}</Insignia>}
          sub={emProducao > 0 ? `${numero(emProducao)} em produção agora` : 'nenhum em produção agora'}
        />
      </div>

      {/* ---------- divisória "Agora" ---------- */}
      <div className="mb-3 mt-7 flex items-center gap-3">
        <span className="text-xs font-bold uppercase tracking-widest text-suave">Agora · {dataLonga(hojeISO())}</span>
        <div className="h-px flex-1 bg-linha" />
      </div>

      {/* ---------- agenda da semana + compromissos de hoje ---------- */}
      <Cartao className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-marca/15 text-marca">
              <Clock className="size-5" />
            </span>
            <div>
              <b className="text-base">Hoje</b>
              <p className="text-xs text-suave">
                {eventosHoje.length === 0 ? 'nenhum compromisso' : `${numero(eventosHoje.length)} compromisso(s) na agenda`}
              </p>
            </div>
          </div>
          <button
            onClick={() => setNovoCompromisso(true)}
            className="flex size-9 items-center justify-center rounded-xl bg-elevado text-suave transition hover:bg-marca hover:text-white"
            title="Adicionar compromisso"
          >
            <Plus className="size-5" />
          </button>
        </div>

        {/* dias da semana — clique leva para Projetos */}
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {diasSemana.map((iso, i) => {
            const nEventos = eventosDoDia(banco, iso).length
            const ehHoje = iso === hojeISO()
            return (
              <button
                key={iso}
                onClick={() => navegar(`/projetos?dia=${iso}`)}
                className={`flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2.5 transition ${
                  ehHoje
                    ? 'border-marca bg-marca text-white shadow-lg shadow-marca/30'
                    : 'border-linha bg-elevado text-tinta hover:border-marca/60'
                }`}
              >
                <small className={`text-[10px] font-bold uppercase ${ehHoje ? 'text-white/80' : 'text-suave'}`}>
                  {i === 0 ? 'hoje' : diaSemanaCurto(iso)}
                </small>
                <b className="text-lg leading-tight">{Number(iso.slice(8, 10))}</b>
                <span className={`size-1.5 rounded-full ${nEventos > 0 ? (ehHoje ? 'bg-white' : 'bg-marca') : 'bg-transparent'}`} />
              </button>
            )
          })}
        </div>

        {/* compromissos de hoje */}
        <div className="mt-3 border-t border-linha pt-2">
          {eventosHoje.length === 0 && (
            <p className="py-4 text-center text-sm text-suave">Nada na agenda para hoje. Aproveite para editar fotos!</p>
          )}
          {eventosHoje.map(ev => (
            <button
              key={`${ev.tipo}-${ev.id}`}
              onClick={() => {
                if (ev.tipo === 'compromisso') {
                  const c = banco.compromissos.find(x => x.id === ev.id)
                  if (c) setCompromissoEdicao(c)
                } else {
                  navegar(`/projetos?editar=${ev.id}`)
                }
              }}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition hover:bg-elevado"
            >
              <span className="w-12 shrink-0 text-center text-xs font-bold text-marca">{ev.hora || 'livre'}</span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-sm">{ev.titulo}</b>
                <small className="block truncate text-xs text-suave">
                  {ev.tipo === 'projeto' ? 'Projeto' : 'Compromisso'}
                  {ev.clienteId ? ` · ${banco.clientes.find(c => c.id === ev.clienteId)?.nome ?? ''}` : ''}
                  {ev.local ? ` · ${ev.local}` : ''}
                </small>
              </span>
              {ev.tipo === 'projeto' && ev.valor ? (
                <span className="shrink-0 text-sm font-bold tabular text-emerald-400">{moeda(ev.valor)}</span>
              ) : null}
            </button>
          ))}
        </div>
      </Cartao>

      {/* ---------- rotina ---------- */}
      <div className="mb-3 mt-7 flex items-center gap-3">
        <span className="text-xs font-bold uppercase tracking-widest text-suave">Rotina</span>
        <div className="h-px flex-1 bg-linha" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CartaoRotina
          icone={<AlertTriangle className="size-5" />}
          cor="bg-red-500/15 text-red-400"
          valor={numero(vencidas.n)}
          rotulo={vencidas.n === 1 ? 'cobrança vencida' : 'cobranças vencidas'}
          extra={moeda(vencidas.tot)}
          aoClicar={() => navegar('/financeiro?aba=a-receber')}
        />
        <CartaoRotina
          icone={<Receipt className="size-5" />}
          cor="bg-blue-500/15 text-blue-400"
          valor={moeda(aReceber7Dias(banco))}
          rotulo="a receber em 7 dias"
          aoClicar={() => navegar('/financeiro?aba=a-receber')}
        />
        <CartaoRotina
          icone={<FileText className="size-5" />}
          cor="bg-amber-500/15 text-amber-400"
          valor={numero(emEdicao(banco))}
          rotulo="projetos em edição"
          aoClicar={() => navegar('/projetos?etapa=edicao')}
        />
        <CartaoRotina
          icone={<FileText className="size-5" />}
          cor="bg-violet-500/15 text-violet-400"
          valor={numero(contratosAguardando(banco))}
          rotulo="contratos aguardando assinatura"
          aoClicar={() => navegar('/contratos')}
        />
      </div>

      <ModalCompromisso aberto={novoCompromisso} aoFechar={() => setNovoCompromisso(false)} dataFixa={hojeISO()} />
      <ModalCompromisso aberto={compromissoEdicao !== null} aoFechar={() => setCompromissoEdicao(null)} inicial={compromissoEdicao} />
    </div>
  )
}

/* ---------- cartão de indicador com sparkline ---------- */
function CartaoIndicador({
  titulo, icone, corIcone, valor, dadosLinha, corLinha, insignia, sub,
}: {
  titulo: string
  icone: React.ReactNode
  corIcone: string
  valor: string
  dadosLinha: number[]
  corLinha: string
  insignia: React.ReactNode
  sub: string
}) {
  return (
    <Cartao className="p-4">
      <div className="flex items-start justify-between">
        <span className={`flex size-9 items-center justify-center rounded-xl ${corIcone}`}>{icone}</span>
        <MiniLinha dados={dadosLinha} cor={corLinha} />
      </div>
      <p className="mt-3 text-[11px] font-bold uppercase tracking-widest text-suave">{titulo}</p>
      <p className="mt-0.5 truncate text-2xl font-extrabold tracking-tight tabular">{valor}</p>
      <div className="mt-1.5 flex items-center gap-2">{insignia}<span className="text-xs text-suave">{sub}</span></div>
    </Cartao>
  )
}

/* ---------- cartão de rotina clicável ---------- */
function CartaoRotina({ icone, cor, valor, rotulo, extra, aoClicar }: {
  icone: React.ReactNode
  cor: string
  valor: string
  rotulo: string
  extra?: string
  aoClicar: () => void
}) {
  return (
    <Cartao className="p-4" aoClicar={aoClicar}>
      <div className="flex items-center gap-2.5">
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${cor}`}>{icone}</span>
        <div className="min-w-0">
          <b className="block truncate text-lg tabular">{valor}</b>
          <small className="block truncate text-xs text-suave">{rotulo}</small>
        </div>
        {extra && <span className="ml-auto text-xs font-bold tabular text-suave">{extra}</span>}
      </div>
    </Cartao>
  )
}
