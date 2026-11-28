/* ============================================================
   Studio Gestão — Aba Extrato
   Histórico de tudo que entrou e saiu, com adicionar/editar
   transação, busca, exportações (CSV/PDF) e despesa fixa rápida.
   ============================================================ */
import { useEffect, useMemo, useState } from 'react'
import { ArrowDownCircle, ArrowUpCircle, Download, Plus, Printer, RefreshCw, Search, Trash2 } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada, JanelaConfirmar, MenuTresPontos, Modal, Selecao, Vazio } from '@/componentes/ui'
import { dataCurta, hojeISO, mesTitulo, moeda, novoId } from '@/lib/formatadores'
import { exportarCSV, janelaImprimir } from '@/lib/arquivos'
import { clienteNome } from '@/lib/consultas'
import type { ContaFixa, Transacao, TipoTransacao } from '@/lib/tipos'

const CATEGORIAS_RECEITA = ['Projetos', 'Sinal', 'Produto', 'Extra', 'Outros']
const CATEGORIAS_DESPESA = ['Aluguel', 'Assinaturas', 'Equipe', 'Produção', 'Transporte', 'Marketing', 'Serviços', 'Fixas', 'Admin', 'Outros']

export function AbaExtrato() {
  const { banco, atualizar, avisar, mesRef } = useApp()
  const [periodo, setPeriodo] = useState<'mes' | 'tudo'>('mes')
  const [busca, setBusca] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState('')
  const [modalTransacao, setModalTransacao] = useState(false)
  const [transacaoEdicao, setTransacaoEdicao] = useState<Transacao | null>(null)
  const [modalFixa, setModalFixa] = useState(false)
  const [paraExcluir, setParaExcluir] = useState<Transacao | null>(null)

  const entradas = banco.transacoes.filter(t => t.tipo === 'receita' && t.data.slice(0, 7) === mesRef).reduce((s, t) => s + t.valor, 0)
  const saidas = banco.transacoes.filter(t => t.tipo === 'despesa' && t.data.slice(0, 7) === mesRef).reduce((s, t) => s + t.valor, 0)

  const linhas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    let lista = [...banco.transacoes]
    if (periodo === 'mes') lista = lista.filter(t => t.data.slice(0, 7) === mesRef)
    if (tipoFiltro) lista = lista.filter(t => t.tipo === tipoFiltro)
    if (termo) {
      lista = lista.filter(t =>
        t.descricao.toLowerCase().includes(termo) || t.categoria.toLowerCase().includes(termo),
      )
    }
    return lista.sort((a, b) => b.data.localeCompare(a.data))
  }, [banco.transacoes, periodo, mesRef, tipoFiltro, busca])

  const gerarExtrato = () => {
    const linhasHTML = linhas.map(t => `
      <tr>
        <td>${dataCurta(t.data)}</td>
        <td>${t.descricao}</td>
        <td>${t.categoria}</td>
        <td>${t.clienteId ? clienteNome(banco, t.clienteId) : '—'}</td>
        <td class="direita" style="color:${t.tipo === 'receita' ? 'green' : 'red'}">
          ${t.tipo === 'receita' ? '+' : '-'}${moeda(t.valor)}
        </td>
      </tr>`).join('')
    const total = linhas.reduce((s, t) => s + (t.tipo === 'receita' ? t.valor : -t.valor), 0)
    janelaImprimir('Extrato — Studio Gestão', `
      <h1>Extrato ${periodo === 'mes' ? `— ${mesTitulo(mesRef)}` : '— completo'}</h1>
      <div class="sub">Entradas: ${moeda(entradas)} · Saídas: ${moeda(saidas)} · Saldo: <b>${moeda(total)}</b></div>
      <table>
        <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Cliente</th><th class="direita">Valor</th></tr></thead>
        <tbody>${linhasHTML}</tbody>
      </table>`)
  }

  const gerarResumo = () => {
    janelaImprimir('Resumo financeiro', `
      <h1>Resumo financeiro — ${mesTitulo(mesRef)}</h1>
      <div class="sub">gerado em ${dataCurta(hojeISO())}</div>
      <div class="kv"><span>Entradas do mês</span><b>${moeda(entradas)}</b></div>
      <div class="kv"><span>Saídas do mês</span><b>${moeda(saidas)}</b></div>
      <div class="kv"><span>Sobrou no período</span><b>${moeda(entradas - saidas)}</b></div>
      <div class="kv"><span>Meta do mês</span><b>${moeda(banco.configuracoes.metaMensal)}</b></div>
      <div class="kv"><span>A receber (pendente)</span><b>${moeda(banco.aReceber.filter(x => x.status === 'pendente').reduce((s, x) => s + x.valor, 0))}</b></div>
      <div class="kv"><span>A pagar (pendente)</span><b>${moeda(banco.aPagar.filter(x => x.status === 'pendente').reduce((s, x) => s + x.valor, 0))}</b></div>`)
  }

  const exportarDetalhe = (tipo: TipoTransacao) => {
    const alvos = linhas.filter(t => t.tipo === tipo)
    exportarCSV(
      tipo === 'receita' ? 'receitas.csv' : 'despesas.csv',
      ['Data', 'Descrição', 'Categoria', 'Cliente', 'Valor'],
      alvos.map(t => [dataCurta(t.data), t.descricao, t.categoria, t.clienteId ? clienteNome(banco, t.clienteId) : '', t.valor]),
    )
    avisar(`${alvos.length} lançamento(s) exportado(s).`)
  }

  return (
    <div>
      {/* ações */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Botao icone={<Plus className="size-4" />} onClick={() => { setTransacaoEdicao(null); setModalTransacao(true) }}>
          Adicionar transação
        </Botao>
        <MenuTresPontos
          titulo="Opções do extrato"
          itens={[
            { rotulo: 'Nova despesa fixa', icone: <RefreshCw className="size-4" />, aoClicar: () => setModalFixa(true) },
            { rotulo: 'Gerar extrato completo (PDF)', icone: <Printer className="size-4" />, separadorAntes: true, aoClicar: gerarExtrato },
            { rotulo: 'Gerar resumo financeiro (PDF)', icone: <Printer className="size-4" />, aoClicar: gerarResumo },
            { rotulo: 'Detalhe de receitas (CSV)', icone: <Download className="size-4" />, separadorAntes: true, aoClicar: () => exportarDetalhe('receita') },
            { rotulo: 'Detalhe de despesas (CSV)', icone: <Download className="size-4" />, aoClicar: () => exportarDetalhe('despesa') },
          ]}
        />
        <Selecao value={periodo} onChange={e => setPeriodo(e.target.value as 'mes' | 'tudo')} className="w-auto">
          <option value="mes">{mesTitulo(mesRef)}</option>
          <option value="tudo">Todo o período</option>
        </Selecao>
        <Selecao value={tipoFiltro} onChange={e => setTipoFiltro(e.target.value)} className="w-auto">
          <option value="">Entradas e saídas</option>
          <option value="receita">Só entradas</option>
          <option value="despesa">Só saídas</option>
        </Selecao>
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-suave" />
          <Entrada value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por nome ou categoria..." className="pl-9" />
        </div>
      </div>

      {/* entrou / saiu */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Cartao className="flex items-center gap-3 p-4">
          <ArrowUpCircle className="size-8 text-emerald-400" />
          <div>
            <small className="text-xs text-suave">Entrou no período</small>
            <b className="block text-xl text-emerald-400 tabular">{moeda(entradas)}</b>
          </div>
        </Cartao>
        <Cartao className="flex items-center gap-3 p-4">
          <ArrowDownCircle className="size-8 text-red-400" />
          <div>
            <small className="text-xs text-suave">Saiu no período</small>
            <b className="block text-xl text-red-400 tabular">{moeda(saidas)}</b>
          </div>
        </Cartao>
        <Cartao className="flex items-center gap-3 p-4">
          <div>
            <small className="text-xs text-suave">Saldo do período</small>
            <b className={`block text-xl tabular ${entradas - saidas >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{moeda(entradas - saidas)}</b>
          </div>
        </Cartao>
      </div>

      {/* histórico */}
      {linhas.length === 0 ? (
        <Cartao className="p-2">
          <Vazio icone={<Search className="size-10 text-suave" />} titulo="Nenhum lançamento" texto="Ajuste os filtros ou adicione uma transação." />
        </Cartao>
      ) : (
        <Cartao className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead>
                <tr className="border-b border-linha text-left text-[11px] uppercase tracking-wide text-suave">
                  <th className="px-3 py-3">Data</th>
                  <th className="px-3 py-3">Descrição</th>
                  <th className="px-3 py-3">Categoria</th>
                  <th className="px-3 py-3">Cliente</th>
                  <th className="px-3 py-3 text-right">Valor</th>
                  <th className="px-3 py-3"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {linhas.map(t => (
                  <tr key={t.id} className="border-b border-linha/60 last:border-0 hover:bg-elevado/60">
                    <td className="whitespace-nowrap px-3 py-2.5 text-suave">{dataCurta(t.data)}</td>
                    <td className="cursor-pointer px-3 py-2.5 font-semibold" onClick={() => { setTransacaoEdicao(t); setModalTransacao(true) }}>
                      {t.descricao}
                    </td>
                    <td className="px-3 py-2.5 text-suave">{t.categoria}</td>
                    <td className="px-3 py-2.5 text-suave">{t.clienteId ? clienteNome(banco, t.clienteId) : '—'}</td>
                    <td className={`px-3 py-2.5 text-right font-bold tabular ${t.tipo === 'receita' ? 'text-emerald-400' : 'text-red-400'}`}>
                      {t.tipo === 'receita' ? '+' : '−'}{moeda(t.valor)}
                    </td>
                    <td className="px-3 py-2.5">
                      <button className="rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400" title="Excluir" onClick={() => setParaExcluir(t)}>
                        <Trash2 className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}

      {/* modais */}
      <ModalTransacao aberto={modalTransacao} aoFechar={() => setModalTransacao(false)} inicial={transacaoEdicao} />
      <ModalFixa aberto={modalFixa} aoFechar={() => setModalFixa(false)} />
      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir transação"
        texto={`Excluir "${paraExcluir?.descricao}"? Essa ação não pode ser desfeita.`}
        aoConfirmar={() => {
          atualizar(b => { b.transacoes = b.transacoes.filter(t => t.id !== paraExcluir!.id) })
          setParaExcluir(null)
          avisar('Transação excluída.')
        }}
        aoCancelar={() => setParaExcluir(null)}
      />
    </div>
  )
}

/* ---------- modal: adicionar/editar transação ---------- */
export function ModalTransacao({ aberto, aoFechar, inicial }: {
  aberto: boolean
  aoFechar: () => void
  inicial: Transacao | null
}) {
  const { banco, atualizar, avisar } = useApp()
  const [form, setForm] = useState<Transacao>(transacaoVazio())
  const [erro, setErro] = useState('')

  /* quando o modal abre, o formulário começa do registro atual */
  useEffect(() => {
    if (aberto) {
      setForm(inicial ? { ...inicial } : transacaoVazio())
      setErro('')
    }
  }, [aberto, inicial])

  const salvar = () => {
    if (!form.descricao.trim()) { setErro('Informe a descrição.'); return }
    if (form.valor <= 0) { setErro('Informe um valor maior que zero.'); return }
    atualizar(b => {
      const indice = b.transacoes.findIndex(t => t.id === form.id)
      if (indice >= 0) b.transacoes[indice] = form
      else b.transacoes.push(form)
    })
    avisar(inicial ? 'Transação atualizada!' : 'Transação adicionada!')
    aoFechar()
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={inicial ? 'Editar transação' : 'Adicionar transação'}
      rodape={
        <>
          <Botao variante="contorno" onClick={aoFechar}>Cancelar</Botao>
          <Botao onClick={salvar}>Salvar</Botao>
        </>
      }
    >
      {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Tipo">
          <div className="flex gap-1 rounded-xl bg-elevado p-1">
            {(['receita', 'despesa'] as TipoTransacao[]).map(tipo => (
              <button
                key={tipo}
                onClick={() => setForm(x => ({ ...x, tipo }))}
                className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  form.tipo === tipo
                    ? tipo === 'receita' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                    : 'text-suave'
                }`}
              >
                {tipo === 'receita' ? 'Entrada' : 'Saída'}
              </button>
            ))}
          </div>
        </Campo>
        <Campo rotulo="Valor (R$)">
          <Entrada type="number" min={0} step="0.01" value={form.valor || ''} onChange={e => setForm(x => ({ ...x, valor: Number(e.target.value) || 0 }))} />
        </Campo>
        <Campo rotulo="Descrição" className="sm:col-span-2">
          <Entrada value={form.descricao} onChange={e => setForm(x => ({ ...x, descricao: e.target.value }))} placeholder="Ex.: Entrada — Casamento Ana e Pedro" />
        </Campo>
        <Campo rotulo="Categoria">
          <Selecao value={form.categoria} onChange={e => setForm(x => ({ ...x, categoria: e.target.value }))}>
            {(form.tipo === 'receita' ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA).map(c => <option key={c} value={c}>{c}</option>)}
          </Selecao>
        </Campo>
        <Campo rotulo="Data">
          <Entrada type="date" value={form.data} onChange={e => setForm(x => ({ ...x, data: e.target.value }))} />
        </Campo>
        <Campo rotulo="Cliente (opcional)">
          <Selecao value={form.clienteId ?? ''} onChange={e => setForm(x => ({ ...x, clienteId: e.target.value || null }))}>
            <option value="">—</option>
            {banco.clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </Selecao>
        </Campo>
        <Campo rotulo="Projeto (opcional)">
          <Selecao value={form.projetoId ?? ''} onChange={e => setForm(x => ({ ...x, projetoId: e.target.value || null }))}>
            <option value="">—</option>
            {banco.projetos.map(p => <option key={p.id} value={p.id}>{p.titulo}</option>)}
          </Selecao>
        </Campo>
      </div>
    </Modal>
  )
}

function transacaoVazio(): Transacao {
  return { id: novoId(), tipo: 'receita', descricao: '', categoria: 'Projetos', valor: 0, data: hojeISO(), clienteId: null, projetoId: null }
}

/* ---------- modal: nova despesa fixa ---------- */
export function ModalFixa({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { atualizar, avisar } = useApp()
  const [form, setForm] = useState<ContaFixa>({ id: novoId(), descricao: '', categoria: 'Fixas', valor: 0, dia: 5, ativa: true })
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (aberto) {
      setForm({ id: novoId(), descricao: '', categoria: 'Fixas', valor: 0, dia: 5, ativa: true })
      setErro('')
    }
  }, [aberto])

  const salvar = () => {
    if (!form.descricao.trim() || form.valor <= 0) { setErro('Preencha descrição e valor.'); return }
    atualizar(b => { b.fixas.push(form) })
    avisar('Despesa fixa criada! Lançamento mensal em Fixas → Lançar mês.')
    aoFechar()
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Nova despesa fixa"
      rodape={
        <>
          <Botao variante="contorno" onClick={aoFechar}>Cancelar</Botao>
          <Botao onClick={salvar}>Salvar</Botao>
        </>
      }
    >
      {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Descrição" className="col-span-2">
          <Entrada value={form.descricao} onChange={e => setForm(x => ({ ...x, descricao: e.target.value }))} placeholder="Ex.: Aluguel do studio" />
        </Campo>
        <Campo rotulo="Valor (R$)">
          <Entrada type="number" min={0} step="0.01" value={form.valor || ''} onChange={e => setForm(x => ({ ...x, valor: Number(e.target.value) || 0 }))} />
        </Campo>
        <Campo rotulo="Dia do mês">
          <Entrada type="number" min={1} max={31} value={form.dia} onChange={e => setForm(x => ({ ...x, dia: Number(e.target.value) || 1 }))} />
        </Campo>
        <Campo rotulo="Categoria" className="col-span-2">
          <Selecao value={form.categoria} onChange={e => setForm(x => ({ ...x, categoria: e.target.value }))}>
            {CATEGORIAS_DESPESA.map(c => <option key={c}>{c}</option>)}
          </Selecao>
        </Campo>
      </div>
    </Modal>
  )
}
