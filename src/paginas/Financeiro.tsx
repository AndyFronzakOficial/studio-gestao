/* ============================================================
   Studio Gestão — Financeiro (casca + aba Painel)
   Abas: Painel, Extrato, A receber, A pagar, Fixas e Projeções.
   O mês de referência é compartilhado via contexto (mesRef).
   ============================================================ */
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, PiggyBank, Receipt, Target, TrendingUp, Wallet } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Abas, CabecalhoPagina, Cartao, Insignia } from '@/componentes/ui'
import { AnelProgresso, GraficoArea, MiniLinha, Rosca } from '@/componentes/graficos'
import {
  aPagarPendente, aReceberPendente, despesaNoMes, lucroNoMes, mesAnteriorDe, porCategoria, receitaNoMes, serieMeses,
} from '@/lib/consultas'
import { mesAtual, mesTitulo, moeda } from '@/lib/formatadores'
import { AbaExtrato } from '@/paginas/FinanceiroExtrato'
import { AbaAReceber, AbaAPagar, AbaFixas, AbaProjecoes } from '@/paginas/FinanceiroContas'

const PALETA = ['#3b82f6', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6', '#06b6d4', '#ef4444', '#84cc16', '#f97316', '#64748b']

const ABAS = [
  { id: 'painel', rotulo: 'Painel' },
  { id: 'extrato', rotulo: 'Extrato' },
  { id: 'a-receber', rotulo: 'A receber' },
  { id: 'a-pagar', rotulo: 'A pagar' },
  { id: 'fixas', rotulo: 'Fixas' },
  { id: 'projecoes', rotulo: 'Projeções' },
]

export function Financeiro() {
  const { mesRef, setMesRef } = useApp()
  const [parametros, definirParametros] = useSearchParams()
  const aba = parametros.get('aba') ?? 'painel'

  const mudarAba = (id: string) => definirParametros({ aba: id }, { replace: true })

  /* navegação do mês */
  const mudarMes = (delta: number) => {
    const [ano, mes] = mesRef.split('-').map(Number)
    const d = new Date(ano, mes - 1 + delta, 1)
    setMesRef(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <div>
      <CabecalhoPagina
        titulo="Financeiro"
        sub={mesTitulo(mesRef)}
        acoes={
          <div className="flex items-center gap-1.5 rounded-xl border border-linha bg-painel px-2 py-1.5">
            <button onClick={() => mudarMes(-1)} className="rounded-lg p-1.5 text-suave hover:bg-elevado hover:text-tinta" aria-label="Mês anterior">
              <ChevronLeft className="size-4" />
            </button>
            <b className="min-w-[120px] text-center text-sm">{mesTitulo(mesRef)}</b>
            <button onClick={() => mudarMes(1)} className="rounded-lg p-1.5 text-suave hover:bg-elevado hover:text-tinta" aria-label="Próximo mês">
              <ChevronRight className="size-4" />
            </button>
            {mesRef !== mesAtual() && (
              <button onClick={() => setMesRef(mesAtual())} className="ml-1 text-xs font-bold text-marca">hoje</button>
            )}
          </div>
        }
      />

      <Abas itens={ABAS} valor={aba} aoMudar={mudarAba} />

      <div className="mt-4">
        {aba === 'painel' && <AbaPainel />}
        {aba === 'extrato' && <AbaExtrato />}
        {aba === 'a-receber' && <AbaAReceber />}
        {aba === 'a-pagar' && <AbaAPagar />}
        {aba === 'fixas' && <AbaFixas />}
        {aba === 'projecoes' && <AbaProjecoes />}
      </div>
    </div>
  )
}

/* ============================================================
   Aba Painel — sobrou no período, meta, indicadores e donuts
   ============================================================ */
function AbaPainel() {
  const { banco, mesRef } = useApp()

  const receita = receitaNoMes(banco, mesRef)
  const despesa = despesaNoMes(banco, mesRef)
  const lucro = lucroNoMes(banco, mesRef)
  const meta = banco.configuracoes.metaMensal
  const pctMeta = meta > 0 ? (lucro / meta) * 100 : 0
  const bateu = meta > 0 && lucro >= meta
  const margem = receita > 0 ? (lucro / receita) * 100 : 0

  const receitasMes = banco.transacoes.filter(t => t.tipo === 'receita' && t.data.slice(0, 7) === mesRef)
  const ticketMedio = receitasMes.length > 0 ? receita / receitasMes.length : 0

  const despesasPorCategoria = porCategoria(banco.transacoes.filter(t => t.tipo === 'despesa' && t.data.slice(0, 7) === mesRef))
    .map((d, i) => ({ ...d, cor: PALETA[i % PALETA.length] }))
  const receitasPorCategoria = porCategoria(banco.transacoes.filter(t => t.tipo === 'receita' && t.data.slice(0, 7) === mesRef))
    .map((d, i) => ({ ...d, cor: PALETA[(i + 2) % PALETA.length] }))

  const dadosGrafico = useMemo(() => {
    const serieLucro = serieMeses(banco, 6, lucroNoMes)
    const serieReceita = serieMeses(banco, 6, receitaNoMes)
    const serieDespesa = serieMeses(banco, 6, despesaNoMes)
    return serieLucro.map((l, i) => ({ nome: l.nome, lucro: l.valor, receita: serieReceita[i].valor, despesa: serieDespesa[i].valor }))
  }, [banco])

  const saldoDiario = useMemo(() => {
    const dias = [...new Set(banco.transacoes.filter(t => t.data.slice(0, 7) === mesRef).map(t => t.data))].sort()
    let acumulado = 0
    return dias.map(dia => {
      const doDia = banco.transacoes.filter(t => t.data === dia)
      acumulado += doDia.reduce((s, t) => s + (t.tipo === 'receita' ? t.valor : -t.valor), 0)
      return acumulado
    })
  }, [banco, mesRef])

  return (
    <div>
      {/* linha 1: sobrou + meta */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Cartao className="p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <PiggyBank className="size-5" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-suave">Sobrou no período</p>
              <p className={`text-2xl font-extrabold tabular ${lucro >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{moeda(lucro)}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span className="text-suave">Entradas: <b className="text-emerald-400 tabular">{moeda(receita)}</b></span>
            <span className="text-suave">Saídas: <b className="text-red-400 tabular">{moeda(despesa)}</b></span>
          </div>
          <div className="mt-2">
            <MiniLinha dados={saldoDiario.length > 1 ? saldoDiario : [0, saldoDiario[0] ?? 0]} cor="#10b981" largura={260} altura={40} />
          </div>
        </Cartao>

        <Cartao className="p-5">
          <div className="flex items-center gap-4">
            <AnelProgresso pct={pctMeta} cor={bateu ? '#10b981' : '#f59e0b'} />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-suave">Meta do mês</p>
              <p className="text-2xl font-extrabold tabular">{moeda(meta)}</p>
              <div className="mt-1.5">
                <Insignia cor={bateu ? 'verde' : 'ambar'}>
                  {bateu ? 'Meta batida!' : `${Math.round(pctMeta)}% atingido`}
                </Insignia>
              </div>
            </div>
          </div>
          <div className="mt-3">
            <GraficoArea
              dados={dadosGrafico}
              chaves={['receita', 'despesa']}
              cores={['#10b981', '#ef4444']}
              altura={140}
            />
          </div>
        </Cartao>

        <div className="grid grid-cols-2 gap-3">
          <CartaoIndicador icone={<Receipt className="size-5" />} cor="bg-red-500/15 text-red-400" titulo="Despesas pagas" valor={moeda(despesa)} />
          <CartaoIndicador icone={<Wallet className="size-5" />} cor="bg-blue-500/15 text-blue-400" titulo="A receber" valor={moeda(aReceberPendente(banco))} />
          <CartaoIndicador icone={<TrendingUp className="size-5" />} cor="bg-emerald-500/15 text-emerald-400" titulo="Margem de lucro" valor={`${margem.toFixed(0)}%`} />
          <CartaoIndicador icone={<Target className="size-5" />} cor="bg-amber-500/15 text-amber-400" titulo="Ticket médio" valor={moeda(ticketMedio)} />
        </div>
      </div>

      {/* linha 2: donuts */}
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Cartao className="p-5">
          <b className="mb-3 block">Para onde foi o dinheiro</b>
          <Rosca itens={despesasPorCategoria} centroRotulo="saídas" centroValor={moeda(despesa)} />
        </Cartao>
        <Cartao className="p-5">
          <b className="mb-3 block">De onde veio o dinheiro</b>
          <Rosca itens={receitasPorCategoria} centroRotulo="entradas" centroValor={moeda(receita)} />
        </Cartao>
      </div>
    </div>
  )
}

function CartaoIndicador({ icone, cor, titulo, valor }: { icone: React.ReactNode; cor: string; titulo: string; valor: string }) {
  return (
    <Cartao className="flex flex-col justify-between p-4">
      <span className={`flex size-9 items-center justify-center rounded-xl ${cor}`}>{icone}</span>
      <div className="mt-3">
        <small className="text-xs text-suave">{titulo}</small>
        <b className="block text-lg tabular">{valor}</b>
      </div>
    </Cartao>
  )
}
