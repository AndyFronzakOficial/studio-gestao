/* ============================================================
   Studio Gestão — Modais compartilhados
   ModalCliente (cadastro/edição), ModalCompromisso e
   ModalProjeto (o cadastro completo de projeto/ensaio).
   ============================================================ */
import { useEffect, useMemo, useState } from 'react'
import { Plus, RefreshCw, Trash2 } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { hojeISO, novoId } from '@/lib/formatadores'
import type { Cliente, Compromisso, Parcela, Projeto, ProjetoCusto, StatusCliente } from '@/lib/tipos'
import { Botao, Campo, Entrada, AreaTexto, Selecao, Modal, Interruptor, Dica, Insignia } from '@/componentes/ui'

const STATUS_CLIENTE: Array<{ id: StatusCliente; rotulo: string }> = [
  { id: 'ativo', rotulo: 'Ativo' },
  { id: 'recorrente', rotulo: 'Recorrente' },
  { id: 'amigo', rotulo: 'Amigo' },
  { id: 'bloqueado', rotulo: 'Bloqueado' },
]

const FORMAS_PAGAMENTO = [
  { id: 'avista', rotulo: 'À vista', parcelas: 1 },
  { id: '2x', rotulo: 'Entrada + 1×', parcelas: 2 },
  { id: '3x', rotulo: 'Entrada + 2×', parcelas: 3 },
  { id: '4x', rotulo: 'Entrada + 3×', parcelas: 4 },
  { id: '6x', rotulo: 'Entrada + 5×', parcelas: 6 },
]

const CATEGORIAS_CUSTO = ['Equipe', 'Produção', 'Transporte', 'Locação', 'Impressão', 'Outros']

/* =================== Modal de Cliente =================== */
export function ModalCliente({
  aberto, aoFechar, inicial, aoSalvar,
}: {
  aberto: boolean
  aoFechar: () => void
  inicial?: Cliente | null
  /** quando informado, avisa quem salvou (ex.: selecionar cliente no projeto) */
  aoSalvar?: (cliente: Cliente) => void
}) {
  const { banco, atualizar, avisar } = useApp()
  const [form, setForm] = useState<Cliente>(() => inicial ?? clienteVazio())
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (aberto) { setForm(inicial ?? clienteVazio()); setErro('') }
  }, [aberto, inicial])

  const mudar = (campo: keyof Cliente, valor: string) => setForm(f => ({ ...f, [campo]: valor }))

  const salvar = () => {
    if (!form.nome.trim()) { setErro('Informe o nome completo do cliente.'); return }
    const cliente: Cliente = { ...form, nome: form.nome.trim() }
    atualizar(b => {
      const indice = b.clientes.findIndex(c => c.id === cliente.id)
      if (indice >= 0) b.clientes[indice] = cliente
      else b.clientes.push(cliente)
    })
    avisar(inicial ? 'Cliente atualizado!' : 'Cliente cadastrado!')
    aoSalvar?.(cliente)
    aoFechar()
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={inicial ? 'Editar cliente' : 'Adicionar cliente'}
      largura="lg"
      rodape={
        <>
          <Botao variante="contorno" onClick={aoFechar}>Cancelar</Botao>
          <Botao onClick={salvar}>{inicial ? 'Salvar alterações' : 'Salvar cliente'}</Botao>
        </>
      }
    >
      {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}

      <p className="mb-3 text-xs font-bold uppercase tracking-wide text-marca">Dados pessoais</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Nome completo *" className="sm:col-span-2">
          <Entrada value={form.nome} onChange={e => mudar('nome', e.target.value)} placeholder="Ex.: Ana Ribeiro" />
        </Campo>
        <Campo rotulo="Status">
          <Selecao value={form.status} onChange={e => mudar('status', e.target.value)}>
            {STATUS_CLIENTE.map(s => <option key={s.id} value={s.id}>{s.rotulo}</option>)}
          </Selecao>
        </Campo>
        <Campo rotulo="Etiquetas">
          <div className="flex flex-wrap gap-1.5 rounded-lg border border-linha bg-fundo px-2 py-2">
            {banco.listas.etiquetas.map(et => {
              const ligada = form.etiquetas.includes(et.id)
              return (
                <button
                  key={et.id}
                  type="button"
                  onClick={() =>
                    setForm(f => ({
                      ...f,
                      etiquetas: ligada ? f.etiquetas.filter(id => id !== et.id) : [...f.etiquetas, et.id],
                    }))
                  }
                  className="rounded-full px-2.5 py-1 text-[11px] font-bold transition"
                  style={ligada
                    ? { background: et.cor + '33', color: et.cor }
                    : { background: 'rgb(var(--cor-elevado))', color: 'rgb(var(--cor-suave))' }}
                >
                  {et.nome}
                </button>
              )
            })}
          </div>
        </Campo>
      </div>

      <p className="mb-3 mt-5 text-xs font-bold uppercase tracking-wide text-marca">Contato</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="E-mail">
          <Entrada type="email" value={form.email} onChange={e => mudar('email', e.target.value)} placeholder="cliente@email.com" />
        </Campo>
        <Campo rotulo="Telefone / WhatsApp">
          <Entrada value={form.telefone} onChange={e => mudar('telefone', e.target.value)} placeholder="(88) 99999-0000" />
        </Campo>
      </div>

      <p className="mb-3 mt-5 text-xs font-bold uppercase tracking-wide text-marca">Detalhes & notas</p>
      <div className="grid grid-cols-1 gap-3">
        <Campo rotulo="Data de nascimento">
          <Entrada type="date" value={form.nascimento} onChange={e => mudar('nascimento', e.target.value)} />
        </Campo>
        <Campo rotulo="Observações internas">
          <AreaTexto value={form.obs} onChange={e => mudar('obs', e.target.value)} placeholder="Notas sobre o cliente, preferências..." />
        </Campo>
        <Campo rotulo="Informações adicionais">
          <AreaTexto value={form.infos} onChange={e => mudar('infos', e.target.value)} placeholder="Ex.: NF obrigatória, melhor contato após 18h..." />
        </Campo>
      </div>
    </Modal>
  )
}

function clienteVazio(): Cliente {
  return {
    id: novoId(),
    nome: '',
    status: 'ativo',
    email: '',
    telefone: '',
    nascimento: '',
    obs: '',
    infos: '',
    etiquetas: [],
    precadastro: false,
    criado: hojeISO(),
  }
}

/* =================== Modal de Compromisso =================== */
export function ModalCompromisso({
  aberto, aoFechar, inicial, dataFixa,
}: {
  aberto: boolean
  aoFechar: () => void
  inicial?: Compromisso | null
  /** data sugerida (ex.: dia clicado no calendário) */
  dataFixa?: string
}) {
  const { banco, atualizar, avisar } = useApp()
  const [form, setForm] = useState<Compromisso>(() => inicial ?? compromissoVazio(dataFixa))
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (aberto) { setForm(inicial ?? compromissoVazio(dataFixa)); setErro('') }
  }, [aberto, inicial, dataFixa])

  const salvar = () => {
    if (!form.titulo.trim()) { setErro('Informe o título do compromisso.'); return }
    if (!form.data) { setErro('Informe a data.'); return }
    atualizar(b => {
      const indice = b.compromissos.findIndex(c => c.id === form.id)
      if (indice >= 0) b.compromissos[indice] = form
      else b.compromissos.push(form)
    })
    avisar(inicial ? 'Compromisso atualizado!' : 'Compromisso adicionado!')
    aoFechar()
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={inicial ? 'Editar compromisso' : 'Novo compromisso'}
      rodape={
        <>
          {inicial && (
            <Botao
              variante="perigo"
              icone={<Trash2 className="size-3.5" />}
              onClick={() => {
                atualizar(b => { b.compromissos = b.compromissos.filter(c => c.id !== form.id) })
                avisar('Compromisso excluído.')
                aoFechar()
              }}
            >
              Excluir
            </Botao>
          )}
          <Botao variante="contorno" onClick={aoFechar}>Cancelar</Botao>
          <Botao onClick={salvar}>Salvar</Botao>
        </>
      }
    >
      {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Título *" className="sm:col-span-2">
          <Entrada value={form.titulo} onChange={e => setForm(f => ({ ...f, titulo: e.target.value }))} placeholder="Ex.: Call com a noiva" />
        </Campo>
        <Campo rotulo="Data *">
          <Entrada type="date" value={form.data} onChange={e => setForm(f => ({ ...f, data: e.target.value }))} />
        </Campo>
        <Campo rotulo="Horário" dica={'Deixe vazio para "sem horário marcado".'}>
          <Entrada type="time" value={form.hora} onChange={e => setForm(f => ({ ...f, hora: e.target.value }))} />
        </Campo>
        <Campo rotulo="Local">
          <Entrada value={form.local} onChange={e => setForm(f => ({ ...f, local: e.target.value }))} placeholder="Ex.: Estúdio" />
        </Campo>
        <Campo rotulo="Cliente (opcional)">
          <Selecao value={form.clienteId ?? ''} onChange={e => setForm(f => ({ ...f, clienteId: e.target.value || null }))}>
            <option value="">—</option>
            {banco.clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </Selecao>
        </Campo>
      </div>
    </Modal>
  )
}

function compromissoVazio(dataFixa?: string): Compromisso {
  return { id: novoId(), titulo: '', data: dataFixa ?? hojeISO(), hora: '', local: '', clienteId: null }
}

/* =================== Modal de Projeto =================== */
export function ModalProjeto({
  aberto, aoFechar, inicial, clienteFixo, dataFixa,
}: {
  aberto: boolean
  aoFechar: () => void
  inicial?: Projeto | null
  /** cliente pré-selecionado (vindo do botão "+ Projeto" do cliente) */
  clienteFixo?: string
  /** data pré-selecionada (vindo do calendário) */
  dataFixa?: string
}) {
  const { banco, atualizar, avisar } = useApp()
  const [form, setForm] = useState<Projeto>(() => inicial ?? projetoVazio(clienteFixo, dataFixa))
  const [erro, setErro] = useState('')
  const [modalCliente, setModalCliente] = useState(false)
  const [clienteNovoNome, setClienteNovoNome] = useState('')

  useEffect(() => {
    if (aberto) { setForm(inicial ?? projetoVazio(clienteFixo, dataFixa)); setErro('') }
  }, [aberto, inicial, clienteFixo, dataFixa])

  const mudar = <C extends keyof Projeto>(campo: C, valor: Projeto[C]) => setForm(f => ({ ...f, [campo]: valor }))

  /** recalcula as parcelas a partir de valorTotal/entrada/forma */
  const recalcularParcelas = (f: Projeto): Parcela[] => {
    const forma = FORMAS_PAGAMENTO.find(x => x.id === f.forma) ?? FORMAS_PAGAMENTO[0]
    const entrada = f.forma === 'avista' ? f.valorTotal : f.entrada
    const saldo = Math.max(0, f.valorTotal - entrada)
    const parcelas: Parcela[] = []
    if (f.forma === 'avista') {
      parcelas.push({ label: 'Pagamento único', valor: f.valorTotal, venc: f.data, paga: false })
    } else {
      parcelas.push({ label: 'Entrada', valor: entrada, venc: hojeISO(), paga: false })
      const restantes = Math.max(1, forma.parcelas - 1)
      const valorParcela = Math.round((saldo / restantes) * 100) / 100
      for (let i = 0; i < restantes; i++) {
        const base = f.data ? new Date(f.data + 'T12:00:00') : new Date()
        base.setMonth(base.getMonth() + i + 1)
        const venc = base.toISOString().slice(0, 10)
        parcelas.push({ label: `Parcela ${i + 1}/${restantes}`, valor: valorParcela, venc, paga: false })
      }
    }
    return parcelas
  }

  const salvar = () => {
    if (!form.titulo.trim()) { setErro('Informe o título do projeto.'); return }
    if (!form.clienteId) { setErro('Selecione o cliente principal.'); return }
    if (!form.data) { setErro('Informe a data do evento.'); return }
    const projeto: Projeto = { ...form, titulo: form.titulo.trim() }

    atualizar(b => {
      const indice = b.projetos.findIndex(p => p.id === projeto.id)
      if (indice >= 0) {
        b.projetos[indice] = projeto
        // gera/remove transações conforme parcelas marcadas como pagas
        const antes = inicial?.parcelas ?? []
        projeto.parcelas.forEach(parc => {
          const jaPaga = antes.some(a => a.label === parc.label && a.paga)
          if (parc.paga && !jaPaga) {
            b.transacoes.push({
              id: novoId(), tipo: 'receita', descricao: `${parc.label} — ${projeto.titulo}`,
              categoria: 'Projetos', valor: parc.valor, data: parc.venc || hojeISO(),
              clienteId: projeto.clienteId, projetoId: projeto.id,
            })
          }
        })
        antes.forEach(a => {
          if (a.paga && !projeto.parcelas.some(p => p.label === a.label && p.paga)) {
            b.transacoes = b.transacoes.filter(t => !(t.projetoId === projeto.id && t.descricao.startsWith(a.label)))
          }
        })
      } else {
        b.projetos.push(projeto)
        projeto.parcelas.filter(p => p.paga).forEach(parc => {
          b.transacoes.push({
            id: novoId(), tipo: 'receita', descricao: `${parc.label} — ${projeto.titulo}`,
            categoria: 'Projetos', valor: parc.valor, data: parc.venc || hojeISO(),
            clienteId: projeto.clienteId, projetoId: projeto.id,
          })
        })
      }
    })
    avisar(inicial ? 'Projeto atualizado!' : 'Projeto criado!')
    aoFechar()
  }

  const servicosCatalogo = banco.catalogo.filter(i => i.tipo === 'servico')

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={inicial ? 'Editar projeto' : 'Novo projeto'}
      largura="xl"
      rodape={
        <>
          <Botao variante="contorno" onClick={aoFechar}>Cancelar</Botao>
          <Botao onClick={salvar}>{inicial ? 'Salvar alterações' : 'Criar projeto'}</Botao>
        </>
      }
    >
      {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}

      {/* ---- identificação ---- */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Título do projeto *">
          <Entrada value={form.titulo} onChange={e => mudar('titulo', e.target.value)} placeholder="Ex.: Casamento · Ana e Pedro" />
        </Campo>
        <div className="flex items-end gap-2">
          <Campo rotulo="Cliente principal *" className="flex-1">
            <Selecao value={form.clienteId} onChange={e => mudar('clienteId', e.target.value)}>
              <option value="">Selecione...</option>
              {banco.clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </Selecao>
          </Campo>
          <Botao variante="contorno" className="mb-0.5" icone={<Plus className="size-3.5" />} onClick={() => setModalCliente(true)} title="Cadastrar cliente rápido">
            Cliente
          </Botao>
        </div>
        <Campo rotulo="Categoria">
          <Selecao value={form.categoriaId} onChange={e => mudar('categoriaId', e.target.value)}>
            <option value="">—</option>
            {banco.listas.categorias.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </Selecao>
        </Campo>
        <Campo rotulo="Status (etapa)">
          <Selecao value={form.etapa} onChange={e => mudar('etapa', e.target.value)}>
            {banco.listas.etapas.map(et => <option key={et.id} value={et.id}>{et.label}</option>)}
          </Selecao>
        </Campo>
      </div>

      {/* ---- detalhe do evento ---- */}
      <p className="mb-3 mt-6 text-xs font-bold uppercase tracking-wide text-marca">Detalhe do evento</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Campo rotulo="Data *">
          <Entrada type="date" value={form.data} onChange={e => mudar('data', e.target.value)} />
        </Campo>
        <Campo rotulo="Horário">
          <Entrada type="time" value={form.hora} onChange={e => mudar('hora', e.target.value)} />
        </Campo>
        <Campo rotulo="Duração">
          <Entrada value={form.duracao} onChange={e => mudar('duracao', e.target.value)} placeholder="Ex.: 2h" />
        </Campo>
        <Campo rotulo="Localização">
          <Entrada value={form.local} onChange={e => mudar('local', e.target.value)} placeholder="Ex.: Estúdio" />
        </Campo>
        <Campo rotulo="Próxima ação" className="col-span-2">
          <Entrada value={form.proximaAcao} onChange={e => mudar('proximaAcao', e.target.value)} placeholder="Ex.: Confirmar cronograma com a noiva" />
        </Campo>
        <Campo rotulo="Preencher com serviço do Catálogo" className="col-span-2">
          <Selecao
            value=""
            onChange={e => {
              const item = banco.catalogo.find(i => i.id === e.target.value)
              if (!item) return
              setForm(f => ({
                ...f,
                titulo: f.titulo || item.nome,
                duracao: item.duracao ? `${Math.round(item.duracao / 60)}h` : f.duracao,
                valorTotal: f.valorTotal || item.preco,
              }))
            }}
          >
            <option value="">Escolher (opcional)...</option>
            {servicosCatalogo.map(s => <option key={s.id} value={s.id}>{s.nome} — {s.preco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</option>)}
          </Selecao>
        </Campo>
      </div>

      {/* ---- resumo financeiro ---- */}
      <p className="mb-3 mt-6 text-xs font-bold uppercase tracking-wide text-marca">Resumo financeiro</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Campo rotulo="Valor total (R$)">
          <Entrada type="number" min={0} step="0.01" value={form.valorTotal || ''} onChange={e => setForm(f => ({ ...f, valorTotal: Number(e.target.value) || 0 }))} />
        </Campo>
        <Campo rotulo="Entrada (R$)">
          <Entrada type="number" min={0} step="0.01" value={form.entrada || ''} onChange={e => setForm(f => ({ ...f, entrada: Number(e.target.value) || 0 }))} disabled={form.forma === 'avista'} />
        </Campo>
        <Campo rotulo="Forma de pagamento">
          <Selecao
            value={form.forma}
            onChange={e => {
              setForm(f => {
                const novo = { ...f, forma: e.target.value }
                return { ...novo, parcelas: recalcularParcelas(novo) }
              })
            }}
          >
            {FORMAS_PAGAMENTO.map(x => <option key={x.id} value={x.id}>{x.rotulo}</option>)}
          </Selecao>
        </Campo>
      </div>

      {/* parcelas */}
      <div className="mt-4 rounded-xl border border-linha bg-elevado p-3">
        <div className="mb-2 flex items-center justify-between">
          <b className="text-sm">Parcelas</b>
          <Botao tamanho="pequeno" variante="contorno" icone={<RefreshCw className="size-3.5" />} onClick={() => setForm(f => ({ ...f, parcelas: recalcularParcelas(f) }))}>
            Recalcular
          </Botao>
        </div>
        {form.parcelas.length === 0 && <p className="text-sm text-suave">Defina o valor e a forma de pagamento para gerar as parcelas.</p>}
        <div className="flex flex-col gap-1.5">
          {form.parcelas.map((parc, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg bg-fundo px-3 py-2 text-sm">
              <Interruptor valor={parc.paga} aoMudar={v => setForm(f => ({ ...f, parcelas: f.parcelas.map((p, j) => j === i ? { ...p, paga: v } : p) }))} />
              <span className="min-w-[110px] font-semibold">{parc.label}</span>
              <span className="tabular">{parc.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
              <span className="ml-auto text-xs text-suave">venc. {parc.venc ? parc.venc.split('-').reverse().join('/') : '—'}</span>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-suave">Marcar uma parcela como paga lança a receita correspondente no Financeiro.</p>
      </div>

      {/* custos do projeto */}
      <div className="mt-4 rounded-xl border border-linha bg-elevado p-3">
        <div className="mb-2 flex items-center justify-between">
          <b className="text-sm">Custos do projeto</b>
          <Botao
            tamanho="pequeno" variante="contorno" icone={<Plus className="size-3.5" />}
            onClick={() => setForm(f => ({ ...f, custos: [...f.custos, { id: novoId(), descricao: '', categoria: 'Produção', valor: 0, vencimento: '', obs: '' }] }))}
          >
            Adicionar custo
          </Botao>
        </div>
        {form.custos.length === 0 && <p className="text-sm text-suave">Nenhum custo. Adicione equipe, produção, transporte...</p>}
        <div className="flex flex-col gap-2">
          {form.custos.map((custo, i) => (
            <div key={custo.id} className="grid grid-cols-2 gap-2 rounded-lg bg-fundo p-2 sm:grid-cols-6">
              <input
                className="col-span-2 rounded-lg border border-linha bg-fundo px-2 py-1.5 text-sm outline-none focus:border-marca sm:col-span-2"
                placeholder="Descrição"
                value={custo.descricao}
                onChange={e => setForm(f => ({ ...f, custos: f.custos.map((c, j) => j === i ? { ...c, descricao: e.target.value } : c) }))}
              />
              <select
                className="rounded-lg border border-linha bg-fundo px-2 py-1.5 text-sm outline-none focus:border-marca"
                value={custo.categoria}
                onChange={e => setForm(f => ({ ...f, custos: f.custos.map((c, j) => j === i ? { ...c, categoria: e.target.value } : c) }))}
              >
                {CATEGORIAS_CUSTO.map(cat => <option key={cat}>{cat}</option>)}
              </select>
              <input
                type="number" min={0} step="0.01"
                className="rounded-lg border border-linha bg-fundo px-2 py-1.5 text-sm outline-none focus:border-marca"
                placeholder="R$"
                value={custo.valor || ''}
                onChange={e => setForm(f => ({ ...f, custos: f.custos.map((c, j) => j === i ? { ...c, valor: Number(e.target.value) || 0 } : c) }))}
              />
              <input
                type="date"
                className="rounded-lg border border-linha bg-fundo px-2 py-1.5 text-sm outline-none focus:border-marca"
                value={custo.vencimento}
                onChange={e => setForm(f => ({ ...f, custos: f.custos.map((c, j) => j === i ? { ...c, vencimento: e.target.value } : c) }))}
              />
              <div className="flex items-center gap-1">
                <input
                  className="min-w-0 flex-1 rounded-lg border border-linha bg-fundo px-2 py-1.5 text-sm outline-none focus:border-marca"
                  placeholder="Obs."
                  value={custo.obs}
                  onChange={e => setForm(f => ({ ...f, custos: f.custos.map((c, j) => j === i ? { ...c, obs: e.target.value } : c) }))}
                />
                <button
                  className="rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400"
                  title="Remover custo"
                  onClick={() => setForm(f => ({ ...f, custos: f.custos.filter((_, j) => j !== i) }))}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
        {form.custos.length > 0 && (
          <p className="mt-2 text-sm text-suave">
            Total em custos:{' '}
            <b className="text-red-400 tabular">
              {form.custos.reduce((s, c) => s + c.valor, 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </b>
            {' '}· Lucro estimado:{' '}
            <b className="text-emerald-400 tabular">
              {(form.valorTotal - form.custos.reduce((s, c) => s + c.valor, 0)).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </b>
          </p>
        )}
      </div>

      {/* sincronização */}
      <div className="mt-4 flex items-center justify-between rounded-xl border border-linha bg-elevado px-3 py-3">
        <div>
          <b className="text-sm">Sincronizar com a Google Agenda</b>
          <p className="text-xs text-suave">Exporta este evento como .ics para importar no Google Agenda.</p>
        </div>
        <Interruptor valor={form.syncGoogle} aoMudar={v => mudar('syncGoogle', v)} />
      </div>
    </Modal>
  )
}

function projetoVazio(clienteFixo?: string, dataFixa?: string): Projeto {
  return {
    id: novoId(),
    titulo: '',
    clienteId: clienteFixo ?? '',
    categoriaId: '',
    data: dataFixa ?? hojeISO(),
    hora: '',
    duracao: '',
    local: '',
    etapa: 'agendado',
    proximaAcao: '',
    valorTotal: 0,
    entrada: 0,
    forma: '2x',
    syncGoogle: false,
    custos: [],
    parcelas: [],
    criado: hojeISO(),
  }
}
