/* ============================================================
   Studio Gestão — Produtos e Serviços (Catálogo)
   CRUD com imagem de capa, tipo (serviço/produto físico/extra
   digital), categoria, duração, fotos incluídas, descrição e
   precificação (preço padrão, custo estimado e despesas).
   ============================================================ */
import { useMemo, useRef, useState } from 'react'
import { Clock, Image as ImageIcon, Images, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada, Insignia, JanelaConfirmar, MenuTresPontos, Modal, Selecao, AreaTexto, Vazio } from '@/componentes/ui'
import { hojeISO, moeda, novoId } from '@/lib/formatadores'
import { redimensionarImagem } from '@/lib/arquivos'
import type { ItemCatalogo, TipoCatalogo } from '@/lib/tipos'

const TIPOS: Array<{ id: TipoCatalogo; rotulo: string }> = [
  { id: 'servico', rotulo: 'Serviço' },
  { id: 'produto', rotulo: 'Produto físico' },
  { id: 'digital', rotulo: 'Extra digital' },
]

export function Catalogo() {
  const { banco, atualizar, avisar } = useApp()
  const [busca, setBusca] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState('')
  const [modal, setModal] = useState(false)
  const [edicao, setEdicao] = useState<ItemCatalogo | null>(null)
  const [paraExcluir, setParaExcluir] = useState<ItemCatalogo | null>(null)
  const inputCapa = useRef<HTMLInputElement>(null)

  const itens = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    let lista = [...banco.catalogo]
    if (tipoFiltro) lista = lista.filter(i => i.tipo === tipoFiltro)
    if (termo) lista = lista.filter(i => i.nome.toLowerCase().includes(termo) || i.categoria.toLowerCase().includes(termo))
    return lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [banco.catalogo, busca, tipoFiltro])

  const salvarCapa = async (idDestino: 'novo' | 'editado', arquivo: File) => {
    const dataUrl = await redimensionarImagem(arquivo, 800, 0.72)
    if (idDestino === 'editado' && edicao) {
      const atualizado = { ...edicao, capa: dataUrl }
      setEdicao(atualizado)
      atualizar(b => {
        const i = b.catalogo.findIndex(x => x.id === atualizado.id)
        if (i >= 0) b.catalogo[i] = atualizado
      })
    } else {
      // guarda para o próximo salvamento (state do modal)
      window.dispatchEvent(new CustomEvent('catalogo-capa', { detail: dataUrl }))
    }
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight md:text-2xl">Produtos e serviços</h1>
          <p className="mt-0.5 text-sm text-suave">Seu catálogo de ensaios, álbuns e extras digitais.</p>
        </div>
        <div className="flex items-center gap-2">
          <Botao icone={<Plus className="size-4" />} onClick={() => { setEdicao(null); setModal(true) }}>Adicionar</Botao>
          <MenuTresPontos
            titulo="Opções do catálogo"
            itens={[
              { rotulo: 'Usar no agendamento online', icone: <Star className="size-4" />, aoClicar: () => avisar('Serviços do catálogo aparecem no assistente de Agendamento Online.', 'info') },
            ]}
          />
        </div>
      </div>

      {/* filtros */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-suave" />
          <Entrada value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por nome ou categoria..." className="pl-9" />
        </div>
        <Selecao value={tipoFiltro} onChange={e => setTipoFiltro(e.target.value)} className="w-auto">
          <option value="">Todos os tipos</option>
          {TIPOS.map(t => <option key={t.id} value={t.id}>{t.rotulo}</option>)}
        </Selecao>
      </div>

      {/* grid */}
      {itens.length === 0 ? (
        <Cartao className="p-2">
          <Vazio
            icone={<Star className="size-10 text-suave" />}
            titulo="Catálogo vazio"
            texto="Cadastre seus serviços e produtos com preço e custos para usar em projetos e agendamentos."
            acao={<Botao icone={<Plus className="size-4" />} onClick={() => { setEdicao(null); setModal(true) }}>Adicionar item</Botao>}
          />
        </Cartao>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {itens.map(item => {
            const margem = item.preco > 0 ? ((item.preco - item.custo - item.despesas) / item.preco) * 100 : 0
            return (
              <Cartao key={item.id} className="overflow-hidden p-0">
                <div className="relative h-36 bg-elevado">
                  {item.capa ? (
                    <img src={item.capa} alt={item.nome} className="size-full object-cover" />
                  ) : (
                    <div className="flex size-full items-center justify-center text-suave/40">
                      <ImageIcon className="size-9" />
                    </div>
                  )}
                  <div className="absolute left-2 top-2 flex gap-1.5">
                    <Insignia cor={item.tipo === 'servico' ? 'azul' : item.tipo === 'produto' ? 'ambar' : 'violeta'}>
                      {TIPOS.find(t => t.id === item.tipo)?.rotulo}
                    </Insignia>
                  </div>
                </div>
                <div className="p-4">
                  <b className="block truncate text-sm">{item.nome}</b>
                  <small className="text-xs text-suave">{item.categoria}</small>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-suave">
                    {item.duracao != null && <span className="flex items-center gap-1"><Clock className="size-3" />{item.duracao >= 60 ? `${Math.floor(item.duracao / 60)}h${item.duracao % 60 ? `${item.duracao % 60}m` : ''}` : `${item.duracao}m`}</span>}
                    {item.fotos != null && <span className="flex items-center gap-1"><Images className="size-3" />{item.fotos} fotos</span>}
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs text-suave">{item.descricao}</p>
                  <div className="mt-3 flex items-end justify-between border-t border-linha pt-3">
                    <div>
                      <b className="block text-lg tabular">{moeda(item.preco)}</b>
                      <small className="text-xs text-suave">custo {moeda(item.custo + item.despesas)} · margem {margem.toFixed(0)}%</small>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => { setEdicao(item); setModal(true) }} className="rounded-lg p-1.5 text-suave hover:text-marca" title="Editar">
                        <Pencil className="size-4" />
                      </button>
                      <button onClick={() => setParaExcluir(item)} className="rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400" title="Excluir">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </Cartao>
            )
          })}
        </div>
      )}

      <ModalItem aberto={modal} aoFechar={() => setModal(false)} inicial={edicao} />
      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir item do catálogo"
        texto={`Excluir "${paraExcluir?.nome}"? Projetos existentes não são afetados.`}
        aoConfirmar={() => {
          atualizar(b => { b.catalogo = b.catalogo.filter(x => x.id !== paraExcluir!.id) })
          setParaExcluir(null)
          avisar('Item excluído.')
        }}
        aoCancelar={() => setParaExcluir(null)}
      />
    </div>
  )
}

/* ---------- modal: adicionar/editar item ---------- */
function ModalItem({ aberto, aoFechar, inicial }: { aberto: boolean; aoFechar: () => void; inicial: ItemCatalogo | null }) {
  const { banco, atualizar, avisar } = useApp()
  const [form, setForm] = useState<ItemCatalogo>(() => inicial ?? itemVazio())
  const [erro, setErro] = useState('')
  const inputCapa = useRef<HTMLInputElement>(null)

  useMemo(() => {
    if (aberto) setForm(inicial ? { ...inicial } : itemVazio())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, inicial])

  const categoriasExistentes = [...new Set(banco.catalogo.map(i => i.categoria))]

  const salvar = () => {
    if (!form.nome.trim()) { setErro('Informe o nome do item.'); return }
    if (form.preco <= 0) { setErro('Informe o preço padrão.'); return }
    atualizar(b => {
      const i = b.catalogo.findIndex(x => x.id === form.id)
      if (i >= 0) b.catalogo[i] = form
      else b.catalogo.push(form)
    })
    avisar(inicial ? 'Item atualizado!' : 'Item adicionado ao catálogo!')
    aoFechar()
  }

  const carregarCapa = async (arquivo: File) => {
    const capa = await redimensionarImagem(arquivo, 800, 0.72)
    setForm(f => ({ ...f, capa }))
  }

  return (
    <Modal aberto={aberto} aoFechar={aoFechar} titulo={inicial ? 'Editar item' : 'Adicionar item ao catálogo'} largura="lg"
      rodape={<><Botao variante="contorno" onClick={aoFechar}>Cancelar</Botao><Botao onClick={salvar}>Salvar</Botao></>}>
      {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}

      {/* capa */}
      <div className="mb-4">
        <Campo rotulo="Imagem de capa">
          <input ref={inputCapa} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) void carregarCapa(f) }} />
          <button
            onClick={() => inputCapa.current?.click()}
            className="relative flex h-32 w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-linha transition hover:border-marca"
          >
            {form.capa ? (
              <img src={form.capa} alt="Capa" className="size-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-1 text-suave">
                <ImageIcon className="size-6" />
                <span className="text-xs font-semibold">Adicionar imagem de capa</span>
              </span>
            )}
          </button>
        </Campo>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Nome *" className="sm:col-span-2">
          <Entrada value={form.nome} onChange={e => setForm(x => ({ ...x, nome: e.target.value }))} placeholder="Ex.: Ensaio no externo, Álbum 30x30..." />
        </Campo>
        <Campo rotulo="Tipo">
          <Selecao value={form.tipo} onChange={e => setForm(x => ({ ...x, tipo: e.target.value as TipoCatalogo }))}>
            {TIPOS.map(t => <option key={t.id} value={t.id}>{t.rotulo}</option>)}
          </Selecao>
        </Campo>
        <Campo rotulo="Categoria">
          <Entrada value={form.categoria} onChange={e => setForm(x => ({ ...x, categoria: e.target.value }))} placeholder="Ex.: Ensaio, Impressão..." list="categorias-catalogo" />
          <datalist id="categorias-catalogo">
            {categoriasExistentes.map(c => <option key={c} value={c} />)}
          </datalist>
        </Campo>
        <Campo rotulo="Duração da sessão (min)" dica="Deixe vazio para produtos/extras.">
          <Entrada type="number" min={0} step={15} value={form.duracao ?? ''} onChange={e => setForm(x => ({ ...x, duracao: e.target.value ? Number(e.target.value) : null }))} />
        </Campo>
        <Campo rotulo="Fotos incluídas" dica="Opcional — ex.: 30">
          <Entrada type="number" min={0} value={form.fotos ?? ''} onChange={e => setForm(x => ({ ...x, fotos: e.target.value ? Number(e.target.value) : null }))} />
        </Campo>
        <Campo rotulo="Descrição" className="sm:col-span-2">
          <AreaTexto value={form.descricao} onChange={e => setForm(x => ({ ...x, descricao: e.target.value }))} placeholder="O que está incluso, formato de entrega..." />
        </Campo>

        <p className="mt-2 text-xs font-bold uppercase tracking-wide text-marca sm:col-span-2">Precificação</p>
        <Campo rotulo="Preço padrão (R$) *">
          <Entrada type="number" min={0} step="0.01" value={form.preco || ''} onChange={e => setForm(x => ({ ...x, preco: Number(e.target.value) || 0 }))} />
        </Campo>
        <Campo rotulo="Custo estimado (R$)">
          <Entrada type="number" min={0} step="0.01" value={form.custo || ''} onChange={e => setForm(x => ({ ...x, custo: Number(e.target.value) || 0 }))} />
        </Campo>
        <Campo rotulo="Despesas (R$)" className="sm:col-span-2">
          <Entrada type="number" min={0} step="0.01" value={form.despesas || ''} onChange={e => setForm(x => ({ ...x, despesas: Number(e.target.value) || 0 }))} />
        </Campo>
        <p className="text-xs text-suave sm:col-span-2">
          Lucro por venda: <b className="text-emerald-400">{moeda(form.preco - form.custo - form.despesas)}</b>
        </p>
      </div>
    </Modal>
  )
}

function itemVazio(): ItemCatalogo {
  return { id: novoId(), nome: '', tipo: 'servico', categoria: '', duracao: null, fotos: null, descricao: '', preco: 0, custo: 0, despesas: 0, capa: null }
}
