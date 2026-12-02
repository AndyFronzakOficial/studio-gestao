/* ============================================================
   Studio Gestão — Clientes
   Busca por nome/e-mail/telefone, link de cadastro público,
   etiquetas, importação/exportação CSV, seleção múltipla e
   cartões com valor contratado e atalho "+ Projeto".
   ============================================================ */
import { useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowDownAZ, ArrowUpAZ, History, RefreshCw, Download, ExternalLink, Link2, Mail, Phone, Plus, Tags, Trash2, Upload, UserPlus, Users,
} from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import {
  Botao, CabecalhoPagina, Cartao, Entrada, Insignia, JanelaConfirmar, Modal, MenuTresPontos, Selecao, Vazio,
} from '@/componentes/ui'
import { ModalCliente } from '@/componentes/modais'
import { HistoricoCliente } from '@/componentes/HistoricoCliente'
import { useAvaliacoesClientes } from '@/componentes/useAvaliacoesClientes'
import { corAvatar, dataCurta, iniciais, ordenarTexto } from '@/lib/formatadores'
import { valorContratadoCliente } from '@/lib/consultas'
import { exportarCSV, lerCSV, lerArquivoTexto } from '@/lib/arquivos'
import { copiarTexto, urlPublico } from '@/lib/compartilhar'
import { moeda, novoId, hojeISO } from '@/lib/formatadores'
import type { Cliente, Etiqueta } from '@/lib/tipos'

export function Clientes() {
  const { banco, atualizar, avisar } = useApp()
  const [historicoId, setHistoricoId] = useState<string | null>(null)
  const avaliacoes = useAvaliacoesClientes()
  const clienteHistorico = banco.clientes.find(c => c.id === historicoId)
  const [parametros] = useSearchParams()
  const [busca, setBusca] = useState(parametros.get('busca') ?? '')
  const [ordem, setOrdem] = useState<'az' | 'za' | 'recentes'>('az')
  const [etiquetaFiltro, setEtiquetaFiltro] = useState('')
  const [statusFiltro, setStatusFiltro] = useState('')

  /* seleção múltipla */
  const [modoSelecao, setModoSelecao] = useState(false)
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())

  /* modais */
  const [modalNovo, setModalNovo] = useState(false)
  const [clienteEdicao, setClienteEdicao] = useState<Cliente | null>(null)
  const [modalEtiquetas, setModalEtiquetas] = useState(false)
  const [modalImportar, setModalImportar] = useState(false)
  const [modalLink, setModalLink] = useState(false)
  const [paraExcluir, setParaExcluir] = useState<string[] | null>(null)
  const inputArquivo = useRef<HTMLInputElement>(null)

  /* lista filtrada */
  const clientes = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    let lista = banco.clientes
    if (termo) {
      lista = lista.filter(c =>
        c.nome.toLowerCase().includes(termo) ||
        c.email.toLowerCase().includes(termo) ||
        c.telefone.toLowerCase().includes(termo),
      )
    }
    if (etiquetaFiltro) lista = lista.filter(c => c.etiquetas.includes(etiquetaFiltro))
    if (statusFiltro) lista = lista.filter(c => c.status === statusFiltro)
    const ordenada = [...lista]
    if (ordem === 'az') ordenada.sort((a, b) => ordenarTexto(a.nome, b.nome))
    if (ordem === 'za') ordenada.sort((a, b) => ordenarTexto(b.nome, a.nome))
    if (ordem === 'recentes') ordenada.sort((a, b) => b.criado.localeCompare(a.criado))
    return ordenada
  }, [banco.clientes, busca, etiquetaFiltro, statusFiltro, ordem])

  const alternarSelecao = (id: string) => {
    setSelecionados(anterior => {
      const novo = new Set(anterior)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  const excluirSelecionados = () => {
    const ids = paraExcluir ?? []
    atualizar(b => { b.clientes = b.clientes.filter(c => !ids.includes(c.id)) })
    setSelecionados(new Set())
    setParaExcluir(null)
    setModoSelecao(false)
    avisar(`${ids.length} cliente(s) excluído(s).`)
  }

  const exportarClientes = (ids?: string[]) => {
    const alvos = ids ? banco.clientes.filter(c => ids.includes(c.id)) : banco.clientes
    const linhas = alvos.map(c => [
      c.nome, c.status, c.email, c.telefone, c.nascimento,
      c.obs, c.infos,
      c.etiquetas.map(id => banco.listas.etiquetas.find(e => e.id === id)?.nome ?? '').filter(Boolean).join(', '),
    ])
    exportarCSV('clientes.csv',
      ['Nome', 'Status', 'E-mail', 'Telefone', 'Nascimento', 'Observações', 'Informações adicionais', 'Etiquetas'], linhas)
    avisar(`Lista exportada (${alvos.length} clientes).`)
  }

  const importarCSV = async (arquivo: File) => {
    const texto = await lerArquivoTexto(arquivo)
    const linhas = lerCSV(texto)
    if (linhas.length < 2) { avisar('Arquivo vazio ou sem linhas de dados.', 'erro'); return }
    const cabecalho = linhas[0].map(h => h.toLowerCase().trim())
    const indice = (nomes: string[]) => cabecalho.findIndex(h => nomes.some(n => h.includes(n)))
    const iNome = indice(['nome']), iEmail = indice(['email', 'e-mail']), iTel = indice(['telefone', 'whats', 'celular', 'fone'])
    const iNasc = indice(['nascimento', 'nasc']), iObs = indice(['obs', 'nota'])

    const novos: Cliente[] = []
    for (const linha of linhas.slice(1)) {
      const nome = iNome >= 0 ? linha[iNome] : ''
      if (!nome) continue
      novos.push({
        id: novoId(),
        nome,
        status: 'ativo',
        email: iEmail >= 0 ? linha[iEmail] ?? '' : '',
        telefone: iTel >= 0 ? linha[iTel] ?? '' : '',
        nascimento: iNasc >= 0 ? linha[iNasc] ?? '' : '',
        obs: iObs >= 0 ? linha[iObs] ?? '' : '',
        infos: '',
        etiquetas: [],
        precadastro: false,
        criado: hojeISO(),
      })
    }
    atualizar(b => { b.clientes.push(...novos) })
    setModalImportar(false)
    avisar(`${novos.length} cliente(s) importado(s)!`)
  }

  return (
    <div>
      <CabecalhoPagina
        titulo="Clientes"
        sub={`${banco.clientes.length} cliente(s) cadastrado(s)`}
        acoes={
          <>
            <Botao variante="contorno" icone={<Link2 className="size-4" />} onClick={() => setModalLink(true)}>
              Link de cadastro
            </Botao>
            <Botao icone={<UserPlus className="size-4" />} onClick={() => setModalNovo(true)}>
              Adicionar cliente
            </Botao>
            <MenuTresPontos
              titulo="Opções de clientes"
              itens={[
                { rotulo: modoSelecao ? 'Sair da seleção' : 'Selecionar vários', icone: <Users className="size-4" />, aoClicar: () => { setModoSelecao(m => !m); setSelecionados(new Set()) } },
                { rotulo: 'Gerenciar etiquetas', icone: <Tags className="size-4" />, aoClicar: () => setModalEtiquetas(true) },
                { rotulo: 'Importar CSV', icone: <Upload className="size-4" />, aoClicar: () => setModalImportar(true) },
                { rotulo: 'Exportar lista (CSV)', icone: <Download className="size-4" />, separadorAntes: true, aoClicar: () => exportarClientes() },
              ]}
            />
          </>
        }
      />

      {/* barra de ações quando há seleção */}
      {modoSelecao && selecionados.size > 0 && (
        <Cartao className="mb-4 flex flex-wrap items-center gap-2 border-marca/40 p-3">
          <b className="text-sm">{selecionados.size} selecionado(s)</b>
          <div className="ml-auto flex gap-2">
            <Botao tamanho="pequeno" variante="contorno" icone={<Download className="size-3.5" />} onClick={() => exportarClientes([...selecionados])}>
              Exportar
            </Botao>
            <Botao tamanho="pequeno" variante="perigo" icone={<Trash2 className="size-3.5" />} onClick={() => setParaExcluir([...selecionados])}>
              Excluir
            </Botao>
            <Botao tamanho="pequeno" variante="fantasma" onClick={() => { setModoSelecao(false); setSelecionados(new Set()) }}>
              Cancelar
            </Botao>
          </div>
        </Cartao>
      )}

      {/* filtros */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Entrada value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por nome, e-mail ou telefone..." />
        </div>
        <Selecao value={statusFiltro} onChange={e => setStatusFiltro(e.target.value)} className="w-auto">
          <option value="">Todos os status</option>
          <option value="ativo">Ativo</option>
          <option value="recorrente">Recorrente</option>
          <option value="amigo">Amigo</option>
          <option value="bloqueado">Bloqueado</option>
        </Selecao>
        <Selecao value={etiquetaFiltro} onChange={e => setEtiquetaFiltro(e.target.value)} className="w-auto">
          <option value="">Todas as etiquetas</option>
          {banco.listas.etiquetas.map(et => <option key={et.id} value={et.id}>{et.nome}</option>)}
        </Selecao>
        <Selecao value={ordem} onChange={e => setOrdem(e.target.value as 'az' | 'za' | 'recentes')} className="w-auto">
          <option value="az">A — Z</option>
          <option value="za">Z — A</option>
          <option value="recentes">Mais recentes</option>
        </Selecao>
      </div>

      {/* cartões */}
      {clientes.length === 0 ? (
        <Cartao className="p-2">
          <Vazio
            icone={<Users className="size-10 text-suave" />}
            titulo="Nenhum cliente encontrado"
            texto="Cadastre o primeiro cliente ou ajuste os filtros de busca."
            acao={<Botao icone={<UserPlus className="size-4" />} onClick={() => setModalNovo(true)}>Adicionar cliente</Botao>}
          />
        </Cartao>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {clientes.map(c => {
            const selecionado = selecionados.has(c.id)
            return (
              <Cartao key={c.id} className={`relative p-4 ${selecionado ? 'border-marca' : ''}`}>
                {modoSelecao && (
                  <input
                    type="checkbox"
                    checked={selecionado}
                    onChange={() => alternarSelecao(c.id)}
                    className="absolute right-3 top-3 size-4 accent-[rgb(var(--cor-marca))]"
                    aria-label={`Selecionar ${c.nome}`}
                  />
                )}
                <button className="w-full text-left" onClick={() => !modoSelecao && setClienteEdicao(c)}>
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold text-white" style={{ background: corAvatar(c.id) }}>
                      {iniciais(c.nome)}
                    </span>
                    <div className="min-w-0">
                      <b className="block truncate text-sm">{c.nome}</b>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1">
                        <Insignia cor={c.status === 'bloqueado' ? 'vermelha' : c.status === 'amigo' ? 'violeta' : c.status === 'recorrente' ? 'azul' : 'verde'}>
                          {c.status}
                        </Insignia>
                        {c.precadastro && <Insignia cor="ambar">pré-cadastro</Insignia>}
                        {c.etiquetas.map(id => {
                          const et = banco.listas.etiquetas.find(e => e.id === id) as Etiqueta | undefined
                          if (!et) return null
                          return <span key={id} className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: et.cor + '26', color: et.cor }}>{et.nome}</span>
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 space-y-1 text-xs text-suave">
                    {c.email && <p className="flex items-center gap-1.5 truncate"><Mail className="size-3 shrink-0" />{c.email}</p>}
                    {c.telefone && <p className="flex items-center gap-1.5"><Phone className="size-3 shrink-0" />{c.telefone}</p>}
                    {c.nascimento && <p className="flex items-center gap-1.5">Aniversário: {dataCurta(c.nascimento)}</p>}
                  </div>
                </button>
                <button onClick={() => { setHistoricoId(c.id); void avaliacoes.atualizarAvaliacoes() }} className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-linha bg-elevado text-xs font-semibold hover:border-marca"><History className="size-4" /> Ver histórico completo</button>
                <div className="mt-3 flex items-center justify-between border-t border-linha pt-3">
                  <div className="text-xs text-suave">
                    contratado
                    <b className="block text-sm text-tinta tabular">{moeda(valorContratadoCliente(banco, c.id))}</b>
                  </div>
                  <Link
                    to={`/projetos?novo=1&cliente=${c.id}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-marca/15 px-2.5 py-1.5 text-xs font-bold text-marca transition hover:bg-marca hover:text-white"
                  >
                    <Plus className="size-3.5" /> Projeto
                  </Link>
                </div>
              </Cartao>
            )
          })}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-suave">
        <button className="flex min-h-10 items-center gap-2 rounded-lg border border-linha px-3" disabled={avaliacoes.buscando} onClick={() => void avaliacoes.atualizarAvaliacoes()}><RefreshCw className={`size-3.5 ${avaliacoes.buscando ? 'animate-spin' : ''}`} />Atualizar avaliações</button>
        <span>{avaliacoes.erro || (avaliacoes.atualizadoEm ? `Avaliações consultadas às ${avaliacoes.atualizadoEm} · Atualização a cada 30s` : '')}</span>
      </div>
      {clienteHistorico && <HistoricoCliente cliente={clienteHistorico} aoFechar={() => setHistoricoId(null)} />}
      {/* modais */}
      <ModalCliente aberto={modalNovo} aoFechar={() => setModalNovo(false)} />
      <ModalCliente aberto={clienteEdicao !== null} aoFechar={() => setClienteEdicao(null)} inicial={clienteEdicao} />
      <ModalEtiquetas aberto={modalEtiquetas} aoFechar={() => setModalEtiquetas(false)} />
      <ModalLinkCadastro aberto={modalLink} aoFechar={() => setModalLink(false)} />
      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir clientes"
        texto={`Tem certeza? ${paraExcluir?.length ?? 0} cliente(s) serão excluídos permanentemente.`}
        aoConfirmar={excluirSelecionados}
        aoCancelar={() => setParaExcluir(null)}
      />

      {/* importar CSV */}
      <Modal aberto={modalImportar} aoFechar={() => setModalImportar(false)} titulo="Importar clientes (CSV)">
        <p className="mb-3 text-sm text-suave">
          Aceita colunas: <b className="text-tinta">nome, email, telefone, nascimento, obs</b> (separadas por vírgula ou ponto e vírgula).
          A coluna <b className="text-tinta">nome</b> é obrigatória.
        </p>
        <input
          ref={inputArquivo}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) void importarCSV(f) }}
        />
        <button
          onClick={() => inputArquivo.current?.click()}
          className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-linha py-8 text-suave transition hover:border-marca hover:text-marca"
        >
          <Upload className="size-7" />
          <b className="text-sm">Escolher arquivo CSV</b>
        </button>
      </Modal>
    </div>
  )
}

/* ---------- modal: gerenciar etiquetas ---------- */
function ModalEtiquetas({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { banco, atualizar, avisar } = useApp()
  const [nome, setNome] = useState('')
  const [cor, setCor] = useState('#3b82f6')

  const adicionar = () => {
    if (!nome.trim()) return
    atualizar(b => { b.listas.etiquetas.push({ id: novoId(), nome: nome.trim(), cor }) })
    setNome('')
    avisar('Etiqueta criada!')
  }

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo="Gerenciar etiquetas" largura="md">
      <div className="mb-4 flex gap-2">
        <Entrada value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome da etiqueta (ex.: VIP)" />
        <input type="color" value={cor} onChange={e => setCor(e.target.value)} className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-linha bg-fundo" aria-label="Cor da etiqueta" />
        <Botao onClick={adicionar}>Criar</Botao>
      </div>
      <div className="flex flex-col gap-1.5">
        {banco.listas.etiquetas.map(et => (
          <div key={et.id} className="flex items-center gap-2 rounded-lg bg-elevado px-3 py-2">
            <span className="size-3.5 rounded-full" style={{ background: et.cor }} />
            <b className="text-sm">{et.nome}</b>
            <span className="ml-auto text-xs text-suave">
              {banco.clientes.filter(c => c.etiquetas.includes(et.id)).length} cliente(s)
            </span>
            <button
              className="rounded-lg p-1.5 text-suave transition hover:bg-red-500/10 hover:text-red-400"
              title="Excluir etiqueta"
              onClick={() => {
                atualizar(b => {
                  b.listas.etiquetas = b.listas.etiquetas.filter(x => x.id !== et.id)
                  b.clientes.forEach(c => { c.etiquetas = c.etiquetas.filter(id => id !== et.id) })
                })
                avisar('Etiqueta excluída.')
              }}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
        {banco.listas.etiquetas.length === 0 && <p className="text-sm text-suave">Nenhuma etiqueta ainda.</p>}
      </div>
    </Modal>
  )
}

/* ---------- modal: link de cadastro público ---------- */
function ModalLinkCadastro({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { avisar } = useApp()
  const link = urlPublico('cadastro')

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Link de cadastro para o cliente"
      largura="md"
      rodape={
        <>
          <a href={link} target="_blank" rel="noreferrer">
            <Botao variante="contorno" icone={<ExternalLink className="size-4" />}>Abrir página</Botao>
          </a>
          <Botao
            onClick={async () => {
              const ok = await copiarTexto(link)
              avisar(ok ? 'Link copiado! Cole no WhatsApp do cliente.' : 'Não consegui copiar, copie manualmente.', ok ? 'sucesso' : 'erro')
            }}
          >
            Copiar link
          </Botao>
        </>
      }
    >
      <p className="mb-3 text-sm text-suave">
        Envie este link para o cliente: ele preenche nome completo, WhatsApp, e-mail, data de nascimento e observação,
        e o cadastro cai direto no seu painel como <b className="text-tinta">pré-cadastro</b>.
      </p>
      <div className="flex items-center gap-2 rounded-xl bg-elevado px-3 py-2.5">
        <Link2 className="size-4 shrink-0 text-marca" />
        <input readOnly value={link} className="w-full bg-transparent text-sm outline-none" onFocus={e => e.target.select()} />
      </div>
    </Modal>
  )
}
