/* ============================================================
   Studio Gestão — Abas: A receber, A pagar, Fixas e Projeções
   ============================================================ */
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock, Download, Plus, RefreshCw, Repeat, Search, Trash2, TrendingDown, TrendingUp, Wallet } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada, Insignia, JanelaConfirmar, Modal, Selecao, Vazio } from '@/componentes/ui'
import { GraficoArea } from '@/componentes/graficos'
import { dataCurta, hojeISO, mesTitulo, moeda, novoId } from '@/lib/formatadores'
import { exportarCSV, baixarArquivo } from '@/lib/arquivos'
import { aPagarPendente, aReceberPendente, clienteNome } from '@/lib/consultas'
import type { ContaFixa, ContaPagar, ContaReceber } from '@/lib/tipos'

/* avança/retrona meses em 'YYYY-MM' */
function deslocarMes(mk: string, delta: number): string {
  const [ano, mes] = mk.split('-').map(Number)
  const d = new Date(ano, mes - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/* ============================================================
   A RECEBER
   ============================================================ */
export function AbaAReceber() {
  const { banco, atualizar, avisar } = useApp()
  const [busca, setBusca] = useState('')
  const [statusFiltro, setStatusFiltro] = useState('')
  const [modal, setModal] = useState(false)
  const [edicao, setEdicao] = useState<ContaReceber | null>(null)
  const [paraExcluir, setParaExcluir] = useState<ContaReceber | null>(null)
  const [paraReceber, setParaReceber] = useState<ContaReceber | null>(null)

  const hoje = hojeISO()
  const pendentes = banco.aReceber.filter(x => x.status === 'pendente')
  const totalPendente = pendentes.reduce((s, x) => s + x.valor, 0)
  const vencido = pendentes.filter(x => x.venc < hoje).reduce((s, x) => s + x.valor, 0)

  const linhas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    let lista = [...banco.aReceber]
    if (statusFiltro) lista = lista.filter(x => x.status === statusFiltro)
    if (termo) lista = lista.filter(x => x.descricao.toLowerCase().includes(termo) || (x.clienteId ? clienteNome(banco, x.clienteId).toLowerCase().includes(termo) : false))
    return lista.sort((a, b) => a.venc.localeCompare(b.venc))
  }, [banco.aReceber, busca, statusFiltro])

  const receber = (conta: ContaReceber) => {
    atualizar(b => {
      const alvo = b.aReceber.find(x => x.id === conta.id)
      if (alvo) alvo.status = 'recebido'
      b.transacoes.push({
        id: novoId(), tipo: 'receita', descricao: conta.descricao, categoria: 'Projetos',
        valor: conta.valor, data: hojeISO(), clienteId: conta.clienteId, projetoId: null,
      })
    })
    setParaReceber(null)
    avisar(`Recebido! ${moeda(conta.valor)} lançado no extrato.`)
  }

  const exportar = () => {
    exportarCSV('a-receber.csv', ['Descrição', 'Cliente', 'Valor', 'Vencimento', 'Status'],
      banco.aReceber.map(x => [x.descricao, x.clienteId ? clienteNome(banco, x.clienteId) : '', x.valor, dataCurta(x.venc), x.status]))
    avisar('Lista exportada.')
  }

  return (
    <div>
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Cartao className="p-4"><small className="text-xs text-suave">Total pendente</small><b className="block text-xl tabular">{moeda(totalPendente)}</b></Cartao>
        <Cartao className="p-4"><small className="text-xs text-suave">Vencido</small><b className="block text-xl text-red-400 tabular">{moeda(vencido)}</b></Cartao>
        <Cartao className="p-4"><small className="text-xs text-suave">A pagar pendente (contraste)</small><b className="block text-xl tabular">{moeda(aPagarPendente(banco))}</b></Cartao>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Botao icone={<Plus className="size-4" />} onClick={() => { setEdicao(null); setModal(true) }}>Adicionar</Botao>
        <Botao variante="contorno" icone={<Download className="size-4" />} onClick={exportar}>Exportar CSV</Botao>
        <Selecao value={statusFiltro} onChange={e => setStatusFiltro(e.target.value)} className="w-auto">
          <option value="">Todos os status</option>
          <option value="pendente">Pendente</option>
          <option value="recebido">Recebido</option>
        </Selecao>
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-suave" />
          <Entrada value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por nome ou cliente..." className="pl-9" />
        </div>
      </div>

      {linhas.length === 0 ? (
        <Cartao className="p-2">
          <Vazio icone={<Wallet className="size-10 text-suave" />} titulo="Nada a receber aqui" texto="Adicione parcelas previstas ou receba os projetos." />
        </Cartao>
      ) : (
        <Cartao className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-linha text-left text-[11px] uppercase tracking-wide text-suave">
                  <th className="px-3 py-3">Descrição</th>
                  <th className="px-3 py-3">Cliente</th>
                  <th className="px-3 py-3 text-right">Valor</th>
                  <th className="px-3 py-3">Vencimento</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {linhas.map(x => (
                  <tr key={x.id} className="border-b border-linha/60 last:border-0 hover:bg-elevado/60">
                    <td className="px-3 py-2.5 font-semibold">{x.descricao}</td>
                    <td className="px-3 py-2.5 text-suave">{x.clienteId ? clienteNome(banco, x.clienteId) : '—'}</td>
                    <td className="px-3 py-2.5 text-right font-bold tabular">{moeda(x.valor)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {dataCurta(x.venc)}
                      {x.status === 'pendente' && x.venc < hoje && <Insignia cor="vermelha" className="ml-2">vencida</Insignia>}
                    </td>
                    <td className="px-3 py-2.5">
                      <Insignia cor={x.status === 'recebido' ? 'verde' : 'ambar'}>{x.status === 'recebido' ? 'recebido' : 'pendente'}</Insignia>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end gap-1">
                        {x.status === 'pendente' && (
                          <button onClick={() => setParaReceber(x)} className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-400 hover:bg-emerald-500/25">
                            Receber
                          </button>
                        )}
                        <button onClick={() => { setEdicao(x); setModal(true) }} className="rounded-lg p-1.5 text-suave hover:text-tinta" title="Editar">
                          <CalendarClock className="size-4" />
                        </button>
                        <button onClick={() => setParaExcluir(x)} className="rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400" title="Excluir">
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}

      <ModalContaReceber aberto={modal} aoFechar={() => setModal(false)} inicial={edicao} />
      <JanelaConfirmar
        aberto={paraReceber !== null}
        titulo="Confirmar recebimento"
        texto={`Receber ${moeda(paraReceber?.valor ?? 0)} de "${paraReceber?.descricao}"? Uma entrada será lançada no extrato.`}
        rotuloAcao="Receber"
        perigo={false}
        aoConfirmar={() => paraReceber && receber(paraReceber)}
        aoCancelar={() => setParaReceber(null)}
      />
      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir conta a receber"
        texto={`Excluir "${paraExcluir?.descricao}"?`}
        aoConfirmar={() => {
          atualizar(b => { b.aReceber = b.aReceber.filter(x => x.id !== paraExcluir!.id) })
          setParaExcluir(null)
          avisar('Conta excluída.')
        }}
        aoCancelar={() => setParaExcluir(null)}
      />
    </div>
  )
}

function ModalContaReceber({ aberto, aoFechar, inicial }: { aberto: boolean; aoFechar: () => void; inicial: ContaReceber | null }) {
  const { banco, atualizar, avisar } = useApp()
  const [form, setForm] = useState<ContaReceber>({ id: novoId(), descricao: '', clienteId: null, valor: 0, venc: hojeISO(), status: 'pendente' })
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (aberto) setForm(inicial ? { ...inicial } : { id: novoId(), descricao: '', clienteId: null, valor: 0, venc: hojeISO(), status: 'pendente' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, inicial])

  const salvar = () => {
    if (!form.descricao.trim() || form.valor <= 0) { setErro('Preencha descrição e valor.'); return }
    atualizar(b => {
      const i = b.aReceber.findIndex(x => x.id === form.id)
      if (i >= 0) b.aReceber[i] = form
      else b.aReceber.push(form)
    })
    avisar(inicial ? 'Conta atualizada!' : 'Conta adicionada!')
    aoFechar()
  }

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo={inicial ? 'Editar conta a receber' : 'Adicionar conta a receber'}
      rodape={<><Botao variante="contorno" onClick={aoFechar}>Cancelar</Botao><Botao onClick={salvar}>Salvar</Botao></>}>
      {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Descrição" className="sm:col-span-2">
          <Entrada value={form.descricao} onChange={e => setForm(x => ({ ...x, descricao: e.target.value }))} placeholder="Ex.: Parcela final — Casamento Ana" />
        </Campo>
        <Campo rotulo="Cliente">
          <Selecao value={form.clienteId ?? ''} onChange={e => setForm(x => ({ ...x, clienteId: e.target.value || null }))}>
            <option value="">—</option>
            {banco.clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </Selecao>
        </Campo>
        <Campo rotulo="Valor (R$)">
          <Entrada type="number" min={0} step="0.01" value={form.valor || ''} onChange={e => setForm(x => ({ ...x, valor: Number(e.target.value) || 0 }))} />
        </Campo>
        <Campo rotulo="Vencimento" className="sm:col-span-2">
          <Entrada type="date" value={form.venc} onChange={e => setForm(x => ({ ...x, venc: e.target.value }))} />
        </Campo>
      </div>
    </Modal>
  )
}

/* ============================================================
   A PAGAR
   ============================================================ */
export function AbaAPagar() {
  const { banco, atualizar, avisar } = useApp()
  const [busca, setBusca] = useState('')
  const [statusFiltro, setStatusFiltro] = useState('')
  const [modal, setModal] = useState(false)
  const [edicao, setEdicao] = useState<ContaPagar | null>(null)
  const [paraExcluir, setParaExcluir] = useState<ContaPagar | null>(null)
  const [paraPagar, setParaPagar] = useState<ContaPagar | null>(null)

  const hoje = hojeISO()
  const pendentes = banco.aPagar.filter(x => x.status === 'pendente')
  const totalPendente = pendentes.reduce((s, x) => s + x.valor, 0)
  const vencido = pendentes.filter(x => x.venc < hoje).reduce((s, x) => s + x.valor, 0)

  const linhas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    let lista = [...banco.aPagar]
    if (statusFiltro) lista = lista.filter(x => x.status === statusFiltro)
    if (termo) lista = lista.filter(x => x.descricao.toLowerCase().includes(termo) || x.fornecedor.toLowerCase().includes(termo))
    return lista.sort((a, b) => a.venc.localeCompare(b.venc))
  }, [banco.aPagar, busca, statusFiltro])

  const pagar = (conta: ContaPagar) => {
    atualizar(b => {
      const alvo = b.aPagar.find(x => x.id === conta.id)
      if (alvo) alvo.status = 'pago'
      b.transacoes.push({
        id: novoId(), tipo: 'despesa', descricao: conta.descricao, categoria: 'Produção',
        valor: conta.valor, data: hojeISO(), clienteId: null, projetoId: null,
      })
    })
    setParaPagar(null)
    avisar(`Pago! ${moeda(conta.valor)} lançado no extrato.`)
  }

  return (
    <div>
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Cartao className="p-4"><small className="text-xs text-suave">Total pendente</small><b className="block text-xl tabular">{moeda(totalPendente)}</b></Cartao>
        <Cartao className="p-4"><small className="text-xs text-suave">Vencido</small><b className="block text-xl text-red-400 tabular">{moeda(vencido)}</b></Cartao>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Botao icone={<Plus className="size-4" />} onClick={() => { setEdicao(null); setModal(true) }}>Adicionar</Botao>
        <Selecao value={statusFiltro} onChange={e => setStatusFiltro(e.target.value)} className="w-auto">
          <option value="">Todos os status</option>
          <option value="pendente">Pendente</option>
          <option value="pago">Pago</option>
        </Selecao>
        <div className="relative min-w-[180px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-suave" />
          <Entrada value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por nome ou fornecedor..." className="pl-9" />
        </div>
      </div>

      {linhas.length === 0 ? (
        <Cartao className="p-2">
          <Vazio icone={<TrendingDown className="size-10 text-suave" />} titulo="Nada a pagar aqui" texto="Adicione custos previstos: gráfica, equipe, aluguel..." />
        </Cartao>
      ) : (
        <Cartao className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-linha text-left text-[11px] uppercase tracking-wide text-suave">
                  <th className="px-3 py-3">Descrição</th>
                  <th className="px-3 py-3">Fornecedor</th>
                  <th className="px-3 py-3 text-right">Valor</th>
                  <th className="px-3 py-3">Vencimento</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {linhas.map(x => (
                  <tr key={x.id} className="border-b border-linha/60 last:border-0 hover:bg-elevado/60">
                    <td className="px-3 py-2.5 font-semibold">{x.descricao}</td>
                    <td className="px-3 py-2.5 text-suave">{x.fornecedor}</td>
                    <td className="px-3 py-2.5 text-right font-bold tabular">{moeda(x.valor)}</td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {dataCurta(x.venc)}
                      {x.status === 'pendente' && x.venc < hoje && <Insignia cor="vermelha" className="ml-2">vencida</Insignia>}
                    </td>
                    <td className="px-3 py-2.5">
                      <Insignia cor={x.status === 'pago' ? 'verde' : 'ambar'}>{x.status === 'pago' ? 'pago' : 'pendente'}</Insignia>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end gap-1">
                        {x.status === 'pendente' && (
                          <button onClick={() => setParaPagar(x)} className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-400 hover:bg-emerald-500/25">
                            Pagar
                          </button>
                        )}
                        <button onClick={() => { setEdicao(x); setModal(true) }} className="rounded-lg p-1.5 text-suave hover:text-tinta" title="Editar">
                          <CalendarClock className="size-4" />
                        </button>
                        <button onClick={() => setParaExcluir(x)} className="rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400" title="Excluir">
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}

      <ModalContaPagar aberto={modal} aoFechar={() => setModal(false)} inicial={edicao} />
      <JanelaConfirmar
        aberto={paraPagar !== null}
        titulo="Confirmar pagamento"
        texto={`Pagar ${moeda(paraPagar?.valor ?? 0)} de "${paraPagar?.descricao}"? Uma saída será lançada no extrato.`}
        rotuloAcao="Pagar"
        perigo={false}
        aoConfirmar={() => paraPagar && pagar(paraPagar)}
        aoCancelar={() => setParaPagar(null)}
      />
      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir conta a pagar"
        texto={`Excluir "${paraExcluir?.descricao}"?`}
        aoConfirmar={() => {
          atualizar(b => { b.aPagar = b.aPagar.filter(x => x.id !== paraExcluir!.id) })
          setParaExcluir(null)
          avisar('Conta excluída.')
        }}
        aoCancelar={() => setParaExcluir(null)}
      />
    </div>
  )
}

function ModalContaPagar({ aberto, aoFechar, inicial }: { aberto: boolean; aoFechar: () => void; inicial: ContaPagar | null }) {
  const { atualizar, avisar } = useApp()
  const [form, setForm] = useState<ContaPagar>({ id: novoId(), descricao: '', fornecedor: '', valor: 0, venc: hojeISO(), status: 'pendente' })
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (aberto) setForm(inicial ? { ...inicial } : { id: novoId(), descricao: '', fornecedor: '', valor: 0, venc: hojeISO(), status: 'pendente' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, inicial])

  const salvar = () => {
    if (!form.descricao.trim() || form.valor <= 0) { setErro('Preencha descrição e valor.'); return }
    atualizar(b => {
      const i = b.aPagar.findIndex(x => x.id === form.id)
      if (i >= 0) b.aPagar[i] = form
      else b.aPagar.push(form)
    })
    avisar(inicial ? 'Conta atualizada!' : 'Conta adicionada!')
    aoFechar()
  }

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo={inicial ? 'Editar conta a pagar' : 'Adicionar conta a pagar'}
      rodape={<><Botao variante="contorno" onClick={aoFechar}>Cancelar</Botao><Botao onClick={salvar}>Salvar</Botao></>}>
      {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Descrição" className="sm:col-span-2">
          <Entrada value={form.descricao} onChange={e => setForm(x => ({ ...x, descricao: e.target.value }))} placeholder="Ex.: Álbum 30x30 — gráfica" />
        </Campo>
        <Campo rotulo="Fornecedor">
          <Entrada value={form.fornecedor} onChange={e => setForm(x => ({ ...x, fornecedor: e.target.value }))} placeholder="Ex.: Gráfica Central" />
        </Campo>
        <Campo rotulo="Valor (R$)">
          <Entrada type="number" min={0} step="0.01" value={form.valor || ''} onChange={e => setForm(x => ({ ...x, valor: Number(e.target.value) || 0 }))} />
        </Campo>
        <Campo rotulo="Vencimento" className="sm:col-span-2">
          <Entrada type="date" value={form.venc} onChange={e => setForm(x => ({ ...x, venc: e.target.value }))} />
        </Campo>
      </div>
    </Modal>
  )
}

/* ============================================================
   FIXAS — contas mensais recorrentes
   ============================================================ */
export function AbaFixas() {
  const { banco, atualizar, avisar, mesRef } = useApp()
  const [modal, setModal] = useState(false)
  const [edicao, setEdicao] = useState<ContaFixa | null>(null)
  const [paraExcluir, setParaExcluir] = useState<ContaFixa | null>(null)

  const totalAtivas = banco.fixas.filter(f => f.ativa).reduce((s, f) => s + f.valor, 0)

  const lancarMes = () => {
    const [ano, mes] = mesRef.split('-').map(Number)
    const ultimoDia = new Date(ano, mes, 0).getDate()
    let criadas = 0, jaExistiam = 0
    atualizar(b => {
      b.fixas.filter(f => f.ativa).forEach(f => {
        const data = `${mesRef}-${String(Math.min(f.dia, ultimoDia)).padStart(2, '0')}`
        const existe = b.transacoes.some(t => t.tipo === 'despesa' && t.descricao === f.descricao && t.data.slice(0, 7) === mesRef)
        if (existe) { jaExistiam++; return }
        b.transacoes.push({ id: novoId(), tipo: 'despesa', descricao: f.descricao, categoria: f.categoria, valor: f.valor, data, clienteId: null, projetoId: null })
        criadas++
      })
    })
    avisar(`${criadas} lançamento(s) criado(s)${jaExistiam ? `, ${jaExistiam} já existiam` : ''}.`)
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Botao icone={<Plus className="size-4" />} onClick={() => { setEdicao(null); setModal(true) }}>Adicionar fixa</Botao>
        <Botao variante="contorno" icone={<Repeat className="size-4" />} onClick={lancarMes}>
          Lançar em {mesTitulo(mesRef)}
        </Botao>
        <span className="ml-auto text-sm text-suave">
          Total mensal ativo: <b className="text-tinta tabular">{moeda(totalAtivas)}</b>
        </span>
      </div>

      <Cartao className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-linha text-left text-[11px] uppercase tracking-wide text-suave">
                <th className="px-3 py-3">Descrição</th>
                <th className="px-3 py-3">Categoria</th>
                <th className="px-3 py-3 text-right">Valor</th>
                <th className="px-3 py-3">Dia</th>
                <th className="px-3 py-3">Ativa</th>
                <th className="px-3 py-3"><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {banco.fixas.map(f => (
                <tr key={f.id} className="border-b border-linha/60 last:border-0 hover:bg-elevado/60">
                  <td className="cursor-pointer px-3 py-2.5 font-semibold" onClick={() => { setEdicao(f); setModal(true) }}>{f.descricao}</td>
                  <td className="px-3 py-2.5 text-suave">{f.categoria}</td>
                  <td className="px-3 py-2.5 text-right font-bold tabular">{moeda(f.valor)}</td>
                  <td className="px-3 py-2.5 text-suave">dia {f.dia}</td>
                  <td className="px-3 py-2.5">
                    <button
                      onClick={() => atualizar(b => { const alvo = b.fixas.find(x => x.id === f.id); if (alvo) alvo.ativa = !alvo.ativa })}
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${f.ativa ? 'bg-emerald-500/15 text-emerald-400' : 'bg-suave/15 text-suave'}`}
                    >
                      {f.ativa ? 'ativa' : 'pausada'}
                    </button>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end">
                      <button onClick={() => setParaExcluir(f)} className="rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400" title="Excluir">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {banco.fixas.length === 0 && (
                <tr><td colSpan={6}><Vazio icone={<RefreshCw className="size-10 text-suave" />} titulo="Nenhuma conta fixa" texto="Adicione aluguel, internet, assinaturas..." /></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Cartao>

      <ModalFixaCompleto aberto={modal} aoFechar={() => setModal(false)} inicial={edicao} />
      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir conta fixa"
        texto={`Excluir "${paraExcluir?.descricao}"? Os lançamentos já feitos no extrato permanecem.`}
        aoConfirmar={() => {
          atualizar(b => { b.fixas = b.fixas.filter(x => x.id !== paraExcluir!.id) })
          setParaExcluir(null)
          avisar('Conta fixa excluída.')
        }}
        aoCancelar={() => setParaExcluir(null)}
      />
    </div>
  )
}

function ModalFixaCompleto({ aberto, aoFechar, inicial }: { aberto: boolean; aoFechar: () => void; inicial: ContaFixa | null }) {
  const { atualizar, avisar } = useApp()
  const [form, setForm] = useState<ContaFixa>({ id: novoId(), descricao: '', categoria: 'Fixas', valor: 0, dia: 5, ativa: true })
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (aberto) setForm(inicial ? { ...inicial } : { id: novoId(), descricao: '', categoria: 'Fixas', valor: 0, dia: 5, ativa: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, inicial])

  const salvar = () => {
    if (!form.descricao.trim() || form.valor <= 0) { setErro('Preencha descrição e valor.'); return }
    atualizar(b => {
      const i = b.fixas.findIndex(x => x.id === form.id)
      if (i >= 0) b.fixas[i] = form
      else b.fixas.push(form)
    })
    avisar(inicial ? 'Conta fixa atualizada!' : 'Conta fixa criada!')
    aoFechar()
  }

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo={inicial ? 'Editar conta fixa' : 'Nova conta fixa'}
      rodape={<><Botao variante="contorno" onClick={aoFechar}>Cancelar</Botao><Botao onClick={salvar}>Salvar</Botao></>}>
      {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Descrição" className="col-span-2">
          <Entrada value={form.descricao} onChange={e => setForm(x => ({ ...x, descricao: e.target.value }))} />
        </Campo>
        <Campo rotulo="Valor (R$)">
          <Entrada type="number" min={0} step="0.01" value={form.valor || ''} onChange={e => setForm(x => ({ ...x, valor: Number(e.target.value) || 0 }))} />
        </Campo>
        <Campo rotulo="Dia do mês">
          <Entrada type="number" min={1} max={31} value={form.dia} onChange={e => setForm(x => ({ ...x, dia: Number(e.target.value) || 1 }))} />
        </Campo>
        <Campo rotulo="Categoria" className="col-span-2">
          <Entrada value={form.categoria} onChange={e => setForm(x => ({ ...x, categoria: e.target.value }))} />
        </Campo>
      </div>
    </Modal>
  )
}

/* ============================================================
   PROJEÇÕES — fluxo de caixa dos próximos 12 meses
   ============================================================ */
export function AbaProjecoes() {
  const { banco, mesRef } = useApp()

  const projecao = useMemo(() => {
    const meses: Array<{ mk: string; entradas: number; saidas: number }> = []
    for (let i = 0; i < 12; i++) {
      const mk = deslocarMes(mesRef, i)
      const entradas = banco.aReceber.filter(x => x.status === 'pendente' && x.venc.slice(0, 7) === mk).reduce((s, x) => s + x.valor, 0)
      const saidas =
        banco.aPagar.filter(x => x.status === 'pendente' && x.venc.slice(0, 7) === mk).reduce((s, x) => s + x.valor, 0) +
        banco.fixas.filter(f => f.ativa).reduce((s, f) => s + f.valor, 0)
      meses.push({ mk, entradas, saidas })
    }
    let acumulado = banco.configuracoes.saldoInicial
    const linhas = meses.map(m => {
      const saldoMes = m.entradas - m.saidas
      acumulado += saldoMes
      return { ...m, saldoMes, acumulado }
    })
    return linhas
  }, [banco, mesRef])

  const entradasTotal = projecao.reduce((s, m) => s + m.entradas, 0)
  const saidasTotal = projecao.reduce((s, m) => s + m.saidas, 0)
  const saldoFinal = banco.configuracoes.saldoInicial + entradasTotal - saidasTotal

  const dadosGrafico = projecao.map(m => ({ nome: m.mk.slice(5) + '/' + m.mk.slice(2, 4), saldo: m.acumulado, entradas: m.entradas, saidas: m.saidas }))

  const exportarBackup = () => {
    baixarArquivo('projecao-fluxo-caixa.csv', 'Mês;Entradas;Saídas;Saldo do Mês;Saldo Acumulado\n' +
      projecao.map(m => `${m.mk};${m.entradas};${m.saidas};${m.saldoMes};${m.acumulado}`).join('\n'),
      'text/csv;charset=utf-8')
  }

  return (
    <div>
      {/* cards */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cartao className="p-4">
          <small className="text-xs text-suave">Saldo inicial</small>
          <b className="block text-xl tabular">{moeda(banco.configuracoes.saldoInicial)}</b>
        </Cartao>
        <Cartao className="p-4">
          <small className="text-xs text-suave">Entradas no período (12 meses)</small>
          <b className="block text-xl text-emerald-400 tabular">{moeda(entradasTotal)}</b>
        </Cartao>
        <Cartao className="p-4">
          <small className="text-xs text-suave">Saídas no período</small>
          <b className="block text-xl text-red-400 tabular">{moeda(saidasTotal)}</b>
        </Cartao>
        <Cartao className="p-4">
          <small className="text-xs text-suave">Saldo final projetado</small>
          <b className={`block text-xl tabular ${saldoFinal >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{moeda(saldoFinal)}</b>
          <div className="mt-1"><Insignia cor={saldoFinal >= banco.configuracoes.saldoInicial ? 'verde' : 'vermelha'}>
            {saldoFinal >= 0 ? 'caixa positivo' : 'atenção: caixa negativo'}
          </Insignia></div>
        </Cartao>
      </div>

      {/* gráfico */}
      <Cartao className="mb-4 p-5">
        <div className="mb-3 flex items-center justify-between">
          <b>Projeção de Fluxo de Caixa</b>
          <Botao tamanho="pequeno" variante="contorno" icone={<Download className="size-3.5" />} onClick={exportarBackup}>CSV</Botao>
        </div>
        <GraficoArea dados={dadosGrafico} chaves={['entradas', 'saidas', 'saldo']} cores={['#10b981', '#ef4444', '#3b82f6']} altura={260} />
        <p className="mt-2 text-xs text-suave">
          Base: contas a receber/a pagar pendentes + contas fixas ativas. Receitas futuras novas entram automaticamente.
        </p>
      </Cartao>

      {/* detalhamento mensal */}
      <Cartao className="overflow-hidden">
        <div className="border-b border-linha px-4 py-3"><b>Detalhamento Mensal</b></div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-linha text-left text-[11px] uppercase tracking-wide text-suave">
                <th className="px-4 py-3">Mês</th>
                <th className="px-4 py-3 text-right">Entradas</th>
                <th className="px-4 py-3 text-right">Saídas</th>
                <th className="px-4 py-3 text-right">Saldo do Mês</th>
                <th className="px-4 py-3 text-right">Saldo Acumulado</th>
              </tr>
            </thead>
            <tbody>
              {projecao.map(m => (
                <tr key={m.mk} className="border-b border-linha/60 last:border-0">
                  <td className="px-4 py-2.5 font-semibold">{mesTitulo(m.mk)}</td>
                  <td className="px-4 py-2.5 text-right text-emerald-400 tabular">{moeda(m.entradas)}</td>
                  <td className="px-4 py-2.5 text-right text-red-400 tabular">{moeda(m.saidas)}</td>
                  <td className={`px-4 py-2.5 text-right font-semibold tabular ${m.saldoMes >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{moeda(m.saldoMes)}</td>
                  <td className="px-4 py-2.5 text-right font-bold tabular">{moeda(m.acumulado)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Cartao>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-suave">
        <AlertTriangle className="size-3.5" />
        A projeção considera o mês de referência {mesTitulo(mesRef)} e o saldo inicial definido em Configurações.
      </p>
    </div>
  )
}
