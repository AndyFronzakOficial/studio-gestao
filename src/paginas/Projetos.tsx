/* ============================================================
   Studio Gestão — Projetos
   Indicadores, busca, filtros (status/categoria/data), menu de
   3 pontos (seleção, ocultar valores, etapas, categorias, CSV/PDF)
   e tabela de projetos com status editável.
   ============================================================ */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, CalendarDays, Download, EyeOff, FileDown, Layers, LayoutGrid, Plus, Printer, Receipt, Tags, Trash2, Wallet, X,
} from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import {
  Botao, CabecalhoPagina, Cartao, Insignia, JanelaConfirmar, MenuTresPontos, Modal, Selecao, Vazio,
} from '@/componentes/ui'
import { ModalProjeto } from '@/componentes/modais'
import {
  aReceberPendente,
  clienteNome, estaAtivo, parcelasVencidas, projetosAtrasados, projetosEstaSemana, saldoAberto,
} from '@/lib/consultas'
import { dataCurta, hojeISO, moeda, novoId, ordenarTexto } from '@/lib/formatadores'
import { exportarCSV, janelaImprimir, gerarICS } from '@/lib/arquivos'
import type { Projeto } from '@/lib/tipos'

const CORES_GRAFICO_ETAPA = ['#3b82f6', '#f59e0b', '#06b6d4', '#10b981', '#64748b']

export function Projetos() {
  const { banco, atualizar, avisar } = useApp()
  const navegar = useNavigate()
  const [parametros, definirParametros] = useSearchParams()

  const [busca, setBusca] = useState(parametros.get('busca') ?? '')
  const [statusFiltro, setStatusFiltro] = useState(parametros.get('etapa') ?? '')
  const [categoriaFiltro, setCategoriaFiltro] = useState('')
  const [dataFiltro, setDataFiltro] = useState(parametros.get('dia') ?? '')
  const [ocultarValores, setOcultarValores] = useState(false)
  const [modoSelecao, setModoSelecao] = useState(false)
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())

  /* modais */
  const [modalNovo, setModalNovo] = useState(false)
  const [projetoEdicao, setProjetoEdicao] = useState<Projeto | null>(null)
  const [modalEtapas, setModalEtapas] = useState(false)
  const [modalCategorias, setModalCategorias] = useState(false)
  const [paraExcluir, setParaExcluir] = useState<string[] | null>(null)

  /* abre modal pela URL (?novo=1 ou ?editar=id) — vindo do Dashboard/Calendário */
  useEffect(() => {
    if (parametros.get('novo') === '1') setModalNovo(true)
    const editar = parametros.get('editar')
    if (editar) {
      const p = banco.projetos.find(x => x.id === editar)
      if (p) setProjetoEdicao(p)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parametros])

  const fecharModalProjeto = () => {
    setModalNovo(false)
    setProjetoEdicao(null)
    if (parametros.get('novo') || parametros.get('editar')) definirParametros({}, { replace: true })
  }

  /* ------- indicadores ------- */
  const atrasados = projetosAtrasados(banco)
  const vencidas = parcelasVencidas(banco)
  const semana = projetosEstaSemana(banco)
  const aReceber = aReceberPendente(banco)
  const proximos = banco.projetos
    .filter(p => p.data >= hojeISO() && p.etapa !== 'arquivado')
    .sort((a, b) => a.data.localeCompare(b.data)).slice(0, 5)

  /* ------- lista filtrada ------- */
  const projetos = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    let lista = [...banco.projetos]
    if (termo) {
      lista = lista.filter(p =>
        p.titulo.toLowerCase().includes(termo) ||
        p.local.toLowerCase().includes(termo) ||
        (clienteNome(banco, p.clienteId) ?? '').toLowerCase().includes(termo),
      )
    }
    if (statusFiltro) lista = lista.filter(p => p.etapa === statusFiltro)
    if (categoriaFiltro) lista = lista.filter(p => p.categoriaId === categoriaFiltro)
    if (dataFiltro) lista = lista.filter(p => p.data === dataFiltro)
    lista.sort((a, b) => a.data.localeCompare(b.data))
    return lista
  }, [banco, busca, statusFiltro, categoriaFiltro, dataFiltro])

  const exportarProjetos = (ids?: string[]) => {
    const alvos = ids ? banco.projetos.filter(p => ids.includes(p.id)) : projetos
    const linhas = alvos.map(p => [
      p.titulo,
      clienteNome(banco, p.clienteId),
      dataCurta(p.data),
      p.hora,
      p.local,
      banco.listas.etapas.find(e => e.id === p.etapa)?.label ?? p.etapa,
      p.valorTotal,
      p.parcelas.filter(x => x.paga).reduce((s, x) => s + x.valor, 0),
      saldoAberto(p),
      p.proximaAcao,
    ])
    exportarCSV('projetos.csv',
      ['Projeto', 'Cliente', 'Data', 'Hora', 'Local', 'Status', 'Valor total', 'Pago', 'A receber', 'Próxima ação'], linhas)
    avisar(`Lista exportada (${alvos.length} projetos).`)
  }

  const imprimirProjetos = () => {
    const linhas = projetos.map(p => `
      <tr>
        <td>${p.titulo}</td>
        <td>${clienteNome(banco, p.clienteId)}</td>
        <td>${dataCurta(p.data)} ${p.hora}</td>
        <td>${banco.listas.etapas.find(e => e.id === p.etapa)?.label ?? p.etapa}</td>
        <td class="direita">${moeda(p.valorTotal)}</td>
        <td class="direita">${moeda(saldoAberto(p))}</td>
      </tr>`).join('')
    janelaImprimir('Projetos — Studio Gestão', `
      <h1>Projetos</h1>
      <div class="sub">${projetos.length} projeto(s) · gerado em ${dataCurta(hojeISO())}</div>
      <table>
        <thead><tr><th>Projeto</th><th>Cliente</th><th>Data</th><th>Status</th><th class="direita">Total</th><th class="direita">A receber</th></tr></thead>
        <tbody>${linhas}</tbody>
      </table>`)
  }

  const excluirSelecionados = () => {
    const ids = paraExcluir ?? []
    atualizar(b => { b.projetos = b.projetos.filter(p => !ids.includes(p.id)) })
    setSelecionados(new Set())
    setParaExcluir(null)
    setModoSelecao(false)
    avisar(`${ids.length} projeto(s) excluído(s).`)
  }

  return (
    <div>
      <CabecalhoPagina
        titulo="Projetos"
        sub={`${banco.projetos.length} projeto(s) · ${atrasados.length} com entrega atrasada`}
        acoes={
          <>
            <Botao icone={<Plus className="size-4" />} onClick={() => navegar('/projetos?novo=1')}>
              Novo projeto
            </Botao>
            <MenuTresPontos
              titulo="Opções de projetos"
              itens={[
                { rotulo: modoSelecao ? 'Sair da seleção' : 'Selecionar vários', icone: <LayoutGrid className="size-4" />, aoClicar: () => { setModoSelecao(m => !m); setSelecionados(new Set()) } },
                { rotulo: ocultarValores ? 'Mostrar valores' : 'Ocultar valores', icone: <EyeOff className="size-4" />, aoClicar: () => setOcultarValores(v => !v) },
                { rotulo: 'Gerenciar etapas', icone: <Layers className="size-4" />, aoClicar: () => setModalEtapas(true) },
                { rotulo: 'Gerenciar categorias', icone: <Tags className="size-4" />, aoClicar: () => setModalCategorias(true) },
                { rotulo: 'Exportar CSV', icone: <Download className="size-4" />, separadorAntes: true, aoClicar: () => exportarProjetos() },
                { rotulo: 'Exportar PDF', icone: <Printer className="size-4" />, aoClicar: imprimirProjetos },
              ]}
            />
          </>
        }
      />

      {/* indicadores */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <CartaoMini icone={<AlertTriangle className="size-4" />} cor="text-red-400" valor={atrasados.length} rotulo="entregas atrasadas" />
        <CartaoMini icone={<Receipt className="size-4" />} cor="text-red-400" valor={vencidas.n} rotulo={`cobrança vencida · ${moeda(vencidas.tot)}`} />
        <CartaoMini icone={<CalendarDays className="size-4" />} cor="text-blue-400" valor={semana.length} rotulo="esta semana" />
        <CartaoMini icone={<Wallet className="size-4" />} cor="text-emerald-400" valor={moeda(aReceber)} rotulo="a receber" />
        <CartaoMini icone={<CalendarDays className="size-4" />} cor="text-amber-400" valor={proximos.length} rotulo="próximos projetos" />
      </div>

      {/* barra de ações da seleção */}
      {modoSelecao && selecionados.size > 0 && (
        <Cartao className="mb-4 flex flex-wrap items-center gap-2 border-marca/40 p-3">
          <b className="text-sm">{selecionados.size} selecionado(s)</b>
          <div className="ml-auto flex gap-2">
            <Botao tamanho="pequeno" variante="contorno" icone={<Download className="size-3.5" />} onClick={() => exportarProjetos([...selecionados])}>Exportar</Botao>
            <Botao tamanho="pequeno" variante="perigo" icone={<Trash2 className="size-3.5" />} onClick={() => setParaExcluir([...selecionados])}>Excluir</Botao>
            <Botao tamanho="pequeno" variante="fantasma" onClick={() => { setModoSelecao(false); setSelecionados(new Set()) }}>Cancelar</Botao>
          </div>
        </Cartao>
      )}

      {/* filtros */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          value={busca}
          onChange={e => setBusca(e.target.value)}
          placeholder="Buscar projeto, cliente ou local..."
          className="min-w-[200px] flex-1 rounded-lg border border-linha bg-fundo px-3 py-2 text-sm outline-none transition focus:border-marca sm:max-w-xs"
        />
        <Selecao value={statusFiltro} onChange={e => setStatusFiltro(e.target.value)} className="w-auto">
          <option value="">Todos os status</option>
          {banco.listas.etapas.map(et => <option key={et.id} value={et.id}>{et.label}</option>)}
        </Selecao>
        <Selecao value={categoriaFiltro} onChange={e => setCategoriaFiltro(e.target.value)} className="w-auto">
          <option value="">Todas as categorias</option>
          {banco.listas.categorias.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </Selecao>
        <input
          type="date"
          value={dataFiltro}
          onChange={e => setDataFiltro(e.target.value)}
          className="rounded-lg border border-linha bg-fundo px-3 py-2 text-sm outline-none focus:border-marca"
          aria-label="Filtrar por data"
        />
        {dataFiltro && (
          <button onClick={() => setDataFiltro('')} className="flex items-center gap-1 rounded-full bg-marca/15 px-2.5 py-1 text-xs font-bold text-marca">
            dia {dataCurta(dataFiltro)} <X className="size-3" />
          </button>
        )}
      </div>

      {/* tabela */}
      {projetos.length === 0 ? (
        <Cartao className="p-2">
          <Vazio
            icone={<LayoutGrid className="size-10 text-suave" />}
            titulo="Nenhum projeto encontrado"
            texto="Crie o primeiro projeto do estúdio ou ajuste os filtros."
            acao={<Botao icone={<Plus className="size-4" />} onClick={() => navegar('/projetos?novo=1')}>Novo projeto</Botao>}
          />
        </Cartao>
      ) : (
        <Cartao className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-sm">
              <thead>
                <tr className="border-b border-linha text-left text-[11px] uppercase tracking-wide text-suave">
                  {modoSelecao && <th className="px-3 py-3"><span className="sr-only">Selecionar</span></th>}
                  <th className="px-3 py-3">Projeto</th>
                  <th className="px-3 py-3">Cliente</th>
                  <th className="px-3 py-3">Data</th>
                  <th className="px-3 py-3">Próxima ação</th>
                  <th className="px-3 py-3 text-right">Pagamento</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {projetos.map(p => {
                  const etapa = banco.listas.etapas.find(e => e.id === p.etapa)
                  const vencida = p.parcelas.some(x => !x.paga && x.venc && x.venc < hojeISO())
                  const pago = p.parcelas.length > 0 && p.parcelas.every(x => x.paga)
                  const selecionado = selecionados.has(p.id)
                  return (
                    <tr key={p.id} className={`border-b border-linha/60 transition last:border-0 hover:bg-elevado/60 ${selecionado ? 'bg-marca/10' : ''}`}>
                      {modoSelecao && (
                        <td className="px-3">
                          <input
                            type="checkbox"
                            checked={selecionado}
                            onChange={() => setSelecionados(a => { const n = new Set(a); n.has(p.id) ? n.delete(p.id) : n.add(p.id); return n })}
                            className="size-4 accent-[rgb(var(--cor-marca))]"
                            aria-label={`Selecionar ${p.titulo}`}
                          />
                        </td>
                      )}
                      <td className="cursor-pointer px-3 py-3" onClick={() => setProjetoEdicao(p)}>
                        <b className="block">{p.titulo}</b>
                        <small className="text-xs text-suave">{banco.listas.categorias.find(c => c.id === p.categoriaId)?.nome ?? '—'}</small>
                      </td>
                      <td className="px-3 py-3">{clienteNome(banco, p.clienteId)}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        {dataCurta(p.data)}
                        {p.hora && <small className="block text-xs text-suave">{p.hora}</small>}
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-3 text-suave">{p.proximaAcao || '—'}</td>
                      <td className="px-3 py-3 text-right">
                        {ocultarValores ? (
                          <span className="text-suave">•••</span>
                        ) : (
                          <>
                            <b className="block tabular">{moeda(p.valorTotal)}</b>
                            <small className={`text-xs ${vencida ? 'font-bold text-red-400' : 'text-suave'}`}>
                              {vencida ? 'cobrança vencida' : pago ? 'pago' : `falta ${moeda(saldoAberto(p))}`}
                            </small>
                          </>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <select
                          value={p.etapa}
                          onChange={e => atualizar(b => {
                            const alvo = b.projetos.find(x => x.id === p.id)
                            if (alvo) alvo.etapa = e.target.value
                          })}
                          className="rounded-lg border border-linha bg-elevado px-2 py-1.5 text-xs font-semibold outline-none focus:border-marca"
                          style={{ color: etapa?.cor }}
                        >
                          {banco.listas.etapas.map(et => <option key={et.id} value={et.id}>{et.label}</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-1">
                          <button className="rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400" title="Excluir projeto" onClick={() => setParaExcluir([p.id])}>
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Cartao>
      )}

      {/* modais */}
      <ModalProjeto aberto={modalNovo} aoFechar={fecharModalProjeto} clienteFixo={parametros.get('cliente') ?? undefined} dataFixa={dataFiltro || undefined} />
      <ModalProjeto aberto={projetoEdicao !== null} aoFechar={fecharModalProjeto} inicial={projetoEdicao} />
      <ModalEtapas aberto={modalEtapas} aoFechar={() => setModalEtapas(false)} />
      <ModalCategorias aberto={modalCategorias} aoFechar={() => setModalCategorias(false)} />
      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir projetos"
        texto={`Tem certeza? ${paraExcluir?.length ?? 0} projeto(s) serão excluídos permanentemente.`}
        aoConfirmar={excluirSelecionados}
        aoCancelar={() => setParaExcluir(null)}
      />
    </div>
  )
}

/* cartão pequeno de indicador */
function CartaoMini({ icone, cor, valor, rotulo }: { icone: React.ReactNode; cor: string; valor: string | number; rotulo: string }) {
  return (
    <Cartao className="flex items-center gap-2.5 p-3.5">
      <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl bg-elevado ${cor}`}>{icone}</span>
      <div className="min-w-0">
        <b className="block truncate text-base tabular">{valor}</b>
        <small className="block truncate text-xs text-suave">{rotulo}</small>
      </div>
    </Cartao>
  )
}

/* ---------- modal: gerenciar etapas ---------- */
function ModalEtapas({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { banco, atualizar, avisar } = useApp()

  const salvar = (id: string, campo: 'label' | 'cor', valor: string) => {
    atualizar(b => {
      const et = b.listas.etapas.find(x => x.id === id)
      if (et) et[campo] = valor
    })
  }

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Gerenciar etapas" largura="md">
      <p className="mb-3 text-sm text-suave">As etapas aparecem na tabela e no funil de status dos projetos. Os IDs internos não mudam.</p>
      <div className="flex flex-col gap-2">
        {banco.listas.etapas.map((et, i) => (
          <div key={et.id} className="flex items-center gap-2 rounded-lg bg-elevado px-3 py-2">
            <input
              type="color"
              value={CORES_GRAFICO_ETAPA[i % CORES_GRAFICO_ETAPA.length] === et.cor ? et.cor : et.cor}
              onChange={e => salvar(et.id, 'cor', e.target.value)}
              className="h-8 w-10 cursor-pointer rounded-lg border border-linha bg-fundo"
              aria-label="Cor da etapa"
            />
            <input
              value={et.label}
              onChange={e => salvar(et.id, 'label', e.target.value)}
              className="flex-1 rounded-lg border border-linha bg-fundo px-2.5 py-1.5 text-sm outline-none focus:border-marca"
            />
            <Insignia cor="cinza">{banco.projetos.filter(p => p.etapa === et.id).length}</Insignia>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-2">
        <Botao
          variante="contorno"
          icone={<Plus className="size-4" />}
          onClick={() => {
            atualizar(b => {
              b.listas.etapas.push({ id: novoId(), label: 'Nova etapa', cor: '#8b5cf6' })
            })
            avisar('Etapa adicionada!')
          }}
        >
          Adicionar etapa
        </Botao>
        <Botao
          variante="fantasma"
          onClick={() => {
            atualizar(b => { b.listas.etapas = b.listas.etapas.slice(0, 5) })
            avisar('Etapas extras removidas.', 'info')
          }}
        >
          Restaurar padrão
        </Botao>
      </div>
    </Modal>
  )
}

/* ---------- modal: gerenciar categorias ---------- */
function ModalCategorias({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { banco, atualizar, avisar } = useApp()
  const [nome, setNome] = useState('')

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Gerenciar categorias" largura="md">
      <div className="mb-4 flex gap-2">
        <input
          value={nome}
          onChange={e => setNome(e.target.value)}
          placeholder="Nova categoria (ex.: Ensaio Materno)"
          className="flex-1 rounded-lg border border-linha bg-fundo px-3 py-2 text-sm outline-none focus:border-marca"
        />
        <Botao
          onClick={() => {
            if (!nome.trim()) return
            atualizar(b => { b.listas.categorias.push({ id: novoId(), nome: nome.trim() }) })
            setNome('')
            avisar('Categoria criada!')
          }}
        >
          Criar
        </Botao>
      </div>
      <div className="flex flex-col gap-1.5">
        {[...banco.listas.categorias].sort((a, b) => ordenarTexto(a.nome, b.nome)).map(cat => (
          <div key={cat.id} className="flex items-center gap-2 rounded-lg bg-elevado px-3 py-2">
            <b className="text-sm">{cat.nome}</b>
            <span className="ml-auto text-xs text-suave">{banco.projetos.filter(p => p.categoriaId === cat.id).length} projeto(s)</span>
            <button
              className="rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400"
              title="Excluir categoria"
              onClick={() => {
                atualizar(b => {
                  b.listas.categorias = b.listas.categorias.filter(c => c.id !== cat.id)
                  b.projetos.forEach(p => { if (p.categoriaId === cat.id) p.categoriaId = '' })
                })
                avisar('Categoria excluída.')
              }}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </Modal>
  )
}

/* exporta agenda do mês em .ics — usado pelo calendário */
export function baixarICSProjetos(projetos: Projeto[], nomeArquivo: string) {
  gerarICS(nomeArquivo, projetos.map(p => ({ titulo: p.titulo, data: p.data, hora: p.hora || '09:00', local: p.local, descricao: `Cliente: ${p.clienteId}` })))
}

export { estaAtivo }
