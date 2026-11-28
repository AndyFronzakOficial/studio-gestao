/* ============================================================
   Studio Gestão — Contratos
   Gerencia contratos vinculados a clientes, com modelo de
   texto e variáveis {agencia} {cliente} {evento} {data}
   {local} {valor}. Envio por link e assinatura pública.
   ============================================================ */
import { useMemo, useState } from 'react'
import { Copy, ExternalLink, FileText, FilePlus2, Pencil, Plus, Send, Trash2, X } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada, Insignia, JanelaConfirmar, MenuTresPontos, Modal, Selecao, AreaTexto, Vazio } from '@/componentes/ui'
import { dataCurta, hojeISO, moeda, novoId } from '@/lib/formatadores'
import { copiarTexto, urlPublico } from '@/lib/compartilhar'
import { cliente, clienteNome } from '@/lib/consultas'
import { exportarCSV } from '@/lib/arquivos'
import type { Contrato } from '@/lib/tipos'

/** substitui as variáveis do modelo pelos dados reais */
export function renderizarContrato(
  texto: string,
  dados: { clienteNome: string; evento?: string; data?: string; local?: string; valor: number; agencia: string },
): string {
  return texto
    .replaceAll('{agencia}', dados.agencia)
    .replaceAll('{cliente}', dados.clienteNome)
    .replaceAll('{evento}', dados.evento || 'sessão fotográfica')
    .replaceAll('{data}', dados.data ? dataCurta(dados.data) : 'a combinar')
    .replaceAll('{local}', dados.local || 'a combinar')
    .replaceAll('{valor}', moeda(dados.valor))
}

export function Contratos() {
  const { banco, atualizar, avisar } = useApp()
  const [busca, setBusca] = useState('')
  const [statusFiltro, setStatusFiltro] = useState('')
  const [modal, setModal] = useState(false)
  const [edicao, setEdicao] = useState<Contrato | null>(null)
  const [visualizando, setVisualizando] = useState<Contrato | null>(null)
  const [paraExcluir, setParaExcluir] = useState<Contrato | null>(null)

  const contratos = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    let lista = [...banco.contratos]
    if (statusFiltro) lista = lista.filter(c => c.status === statusFiltro)
    if (termo) lista = lista.filter(c => c.titulo.toLowerCase().includes(termo) || clienteNome(banco, c.clienteId).toLowerCase().includes(termo))
    return lista.sort((a, b) => b.criado.localeCompare(a.criado))
  }, [banco.contratos, banco.clientes, busca, statusFiltro])

  const contagem = (status: string) => banco.contratos.filter(c => c.status === status).length

  const enviar = async (contrato: Contrato) => {
    atualizar(b => {
      const alvo = b.contratos.find(c => c.id === contrato.id)
      if (alvo) alvo.status = 'enviado'
    })
    const link = urlPublico(`contrato/${contrato.id}`)
    const ok = await copiarTexto(link)
    avisar(ok ? 'Contrato enviado! Link copiado para mandar ao cliente.' : 'Contrato enviado. Copie o link na página.', 'sucesso')
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight md:text-2xl">Contratos</h1>
          <p className="mt-0.5 text-sm text-suave">Gerencie contratos vinculados aos clientes e acompanhe as assinaturas.</p>
        </div>
        <div className="flex items-center gap-2">
          <Botao icone={<Plus className="size-4" />} onClick={() => { setEdicao(null); setModal(true) }}>Novo contrato</Botao>
          <MenuTresPontos
            titulo="Opções de contratos"
            itens={[
              {
                rotulo: 'Exportar lista (CSV)', icone: <FileText className="size-4" />,
                aoClicar: () => {
                  exportarCSV('contratos.csv', ['Título', 'Cliente', 'Valor', 'Status', 'Criado', 'Assinado em', 'Assinado por'],
                    banco.contratos.map(c => [c.titulo, clienteNome(banco, c.clienteId), c.valor, c.status, dataCurta(c.criado), c.assinadoEm ? dataCurta(c.assinadoEm) : '', c.assinadoPor ?? '']))
                  avisar('Lista exportada.')
                },
              },
            ]}
          />
        </div>
      </div>

      {/* resumo */}
      <div className="mb-4 grid grid-cols-3 gap-3">
        <Cartao className="p-4"><small className="text-xs text-suave">Rascunhos</small><b className="block text-xl tabular">{contagem('rascunho')}</b></Cartao>
        <Cartao className="p-4"><small className="text-xs text-suave">Aguardando assinatura</small><b className="block text-xl text-amber-400 tabular">{contagem('enviado')}</b></Cartao>
        <Cartao className="p-4"><small className="text-xs text-suave">Assinados</small><b className="block text-xl text-emerald-400 tabular">{contagem('assinado')}</b></Cartao>
      </div>

      {/* filtros */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Entrada value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por título ou cliente..." />
        </div>
        <Selecao value={statusFiltro} onChange={e => setStatusFiltro(e.target.value)} className="w-auto">
          <option value="">Todos os status</option>
          <option value="rascunho">Rascunho</option>
          <option value="enviado">Aguardando assinatura</option>
          <option value="assinado">Assinado</option>
        </Selecao>
      </div>

      {contratos.length === 0 ? (
        <Cartao className="p-2">
          <Vazio
            icone={<FileText className="size-10 text-suave" />}
            titulo="Nenhum contrato"
            texto="Crie contratos com modelo pronto e envie o link para o cliente assinar pelo celular."
            acao={<Botao icone={<Plus className="size-4" />} onClick={() => { setEdicao(null); setModal(true) }}>Novo contrato</Botao>}
          />
        </Cartao>
      ) : (
        <Cartao className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-linha text-left text-[11px] uppercase tracking-wide text-suave">
                  <th className="px-3 py-3">Contrato</th>
                  <th className="px-3 py-3">Cliente</th>
                  <th className="px-3 py-3 text-right">Valor</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Assinatura</th>
                  <th className="px-3 py-3"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {contratos.map(c => (
                  <tr key={c.id} className="border-b border-linha/60 last:border-0 hover:bg-elevado/60">
                    <td className="cursor-pointer px-3 py-3 font-semibold" onClick={() => setVisualizando(c)}>{c.titulo}</td>
                    <td className="px-3 py-3 text-suave">{clienteNome(banco, c.clienteId)}</td>
                    <td className="px-3 py-3 text-right font-bold tabular">{moeda(c.valor)}</td>
                    <td className="px-3 py-3">
                      <Insignia cor={c.status === 'assinado' ? 'verde' : c.status === 'enviado' ? 'ambar' : 'cinza'}>
                        {c.status === 'assinado' ? 'assinado' : c.status === 'enviado' ? 'aguardando' : 'rascunho'}
                      </Insignia>
                    </td>
                    <td className="px-3 py-3 text-xs text-suave">
                      {c.assinadoEm ? `${dataCurta(c.assinadoEm)} · ${c.assinadoPor}` : '—'}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1">
                        {c.status !== 'assinado' && (
                          <button onClick={() => void enviar(c)} className="rounded-lg p-1.5 text-suave hover:text-marca" title="Enviar ao cliente">
                            <Send className="size-4" />
                          </button>
                        )}
                        <button onClick={() => { setEdicao(c); setModal(true) }} className="rounded-lg p-1.5 text-suave hover:text-marca" title="Editar">
                          <Pencil className="size-4" />
                        </button>
                        <button onClick={() => setParaExcluir(c)} className="rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400" title="Excluir">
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

      <ModalContrato aberto={modal} aoFechar={() => setModal(false)} inicial={edicao} />

      {/* visualizar contrato */}
      <Modal aberto={visualizando !== null} aoFechar={() => setVisualizando(null)} titulo={visualizando?.titulo ?? ''} largura="lg"
        rodape={
          <>
            {visualizando && visualizando.status !== 'assinado' && (
              <Botao
                icone={<ExternalLink className="size-4" />}
                onClick={() => { void enviar(visualizando); setVisualizando(null) }}
              >
                Enviar ao cliente
              </Botao>
            )}
            <Botao variante="contorno" onClick={() => setVisualizando(null)}>Fechar</Botao>
          </>
        }
      >
        {visualizando && (() => {
          const clienteContrato = cliente(banco, visualizando.clienteId)
          const projeto = banco.projetos.find(p => p.clienteId === visualizando.clienteId)
          const texto = renderizarContrato(visualizando.texto, {
            clienteNome: clienteContrato?.nome ?? '—',
            evento: projeto?.titulo,
            data: projeto?.data,
            local: projeto?.local,
            valor: visualizando.valor,
            agencia: banco.configuracoes.nomeAgencia,
          })
          return (
            <>
              {visualizando.status === 'assinado' && (
                <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-400">
                  <b>Assinado em {dataCurta(visualizando.assinadoEm ?? '')}</b> por {visualizando.assinadoPor}
                  {visualizando.ip && <span className="block text-xs opacity-70">IP: {visualizando.ip}</span>}
                </div>
              )}
              <pre className="max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-xl bg-elevado p-4 text-sm leading-relaxed text-tinta">{texto}</pre>
            </>
          )
        })()}
      </Modal>

      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir contrato"
        texto={`Excluir "${paraExcluir?.titulo}"?`}
        aoConfirmar={() => {
          atualizar(b => { b.contratos = b.contratos.filter(c => c.id !== paraExcluir!.id) })
          setParaExcluir(null)
          avisar('Contrato excluído.')
        }}
        aoCancelar={() => setParaExcluir(null)}
      />
    </div>
  )
}

/* ---------- modal: criar/editar contrato ---------- */
function ModalContrato({ aberto, aoFechar, inicial }: { aberto: boolean; aoFechar: () => void; inicial: Contrato | null }) {
  const { banco, atualizar, avisar } = useApp()
  const [form, setForm] = useState<Contrato>(() => inicial ?? contratoVazio(banco.clientes[0]?.id ?? ''))
  const [erro, setErro] = useState('')

  useMemo(() => {
    if (aberto) setForm(inicial ? { ...inicial } : contratoVazio(banco.clientes[0]?.id ?? ''))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, inicial])

  const inserirVariavel = (variavel: string) => {
    setForm(f => ({ ...f, texto: f.texto + (f.texto.endsWith(' ') || f.texto === '' ? '' : ' ') + `{${variavel}}` }))
  }

  const salvar = () => {
    if (!form.titulo.trim()) { setErro('Informe o título do contrato.'); return }
    if (!form.clienteId) { setErro('Vincule o contrato a um cliente.'); return }
    atualizar(b => {
      const i = b.contratos.findIndex(c => c.id === form.id)
      if (i >= 0) b.contratos[i] = form
      else b.contratos.push(form)
    })
    avisar(inicial ? 'Contrato atualizado!' : 'Contrato criado! Envie o link para assinatura.')
    aoFechar()
  }

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo={inicial ? 'Editar contrato' : 'Novo contrato'} largura="lg"
      rodape={<><Botao variante="contorno" onClick={aoFechar}>Cancelar</Botao><Botao onClick={salvar}>Salvar</Botao></>}>
      {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Título *" className="sm:col-span-2">
          <Entrada value={form.titulo} onChange={e => setForm(x => ({ ...x, titulo: e.target.value }))} placeholder="Ex.: Contrato — Casamento Ana e Pedro" />
        </Campo>
        <Campo rotulo="Cliente vinculado *">
          <Selecao value={form.clienteId} onChange={e => setForm(x => ({ ...x, clienteId: e.target.value }))}>
            <option value="">Selecione...</option>
            {banco.clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </Selecao>
        </Campo>
        <Campo rotulo="Valor do contrato (R$)">
          <Entrada type="number" min={0} step="0.01" value={form.valor || ''} onChange={e => setForm(x => ({ ...x, valor: Number(e.target.value) || 0 }))} />
        </Campo>
        <Campo
          rotulo="Texto do contrato"
          className="sm:col-span-2"
          dica={<span className="flex flex-wrap items-center gap-1.5">
            Variáveis:
            {['agencia', 'cliente', 'evento', 'data', 'local', 'valor'].map(v => (
              <button key={v} type="button" onClick={() => inserirVariavel(v)}
                className="rounded-full bg-marca/15 px-2 py-0.5 text-[11px] font-bold text-marca hover:bg-marca hover:text-white">
                {`{${v}}`}
              </button>
            ))}
          </span>}
        >
          <AreaTexto value={form.texto} onChange={e => setForm(x => ({ ...x, texto: e.target.value }))} className="min-h-[220px] font-mono text-xs" />
        </Campo>
      </div>
    </Modal>
  )
}

function contratoVazio(clienteId: string): Contrato {
  return {
    id: novoId(),
    titulo: '',
    clienteId,
    valor: 0,
    texto: 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS FOTOGRÁFICOS\n\n1. PARTES\nCONTRATADO(A): {agencia}\nCONTRATANTE: {cliente}\n\n2. OBJETO\nCobertura fotográfica do evento "{evento}" no dia {data}, no local "{local}".\n\n3. VALOR E PAGAMENTO\nValor total: {valor}, conforme combinado.\n\n4. ENTREGA\nGaleria online com seleção em até 15 dias; arquivos finais em até 30 dias após a seleção.\n\n5. DIREITOS\nAs imagens poderão ser usadas pelo contratado em portfólio e redes sociais.\n\n6. FORO\nFica eleito o foro da comarca do estúdio.',
    status: 'rascunho',
    criado: hojeISO(),
    assinadoEm: null,
    assinadoPor: null,
    ip: null,
  }
}
