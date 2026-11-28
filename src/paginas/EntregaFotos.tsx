/* ============================================================
   Studio Gestão — Entrega de fotos (assistente em 4 passos)
   1. Cliente → 2. Link personalizado → 3. Fotos (Google Drive
   ou dispositivo) → 4. Personalizar e gerar o link.
   O cliente recebe uma página exclusiva, mobile-first, onde
   abre cada foto em tela cheia e marca 👍 Gostei / 👎 Não gostei.
   ============================================================ */
import { useMemo, useState } from 'react'
import {
  ArrowLeft, ArrowRight, Check, CheckCircle2, Cloud, Copy, ExternalLink, Image as ImageIcon,
  Link2, MessageCircle, Plus, Share2, ThumbsDown, ThumbsUp, Trash2, Upload, X,
} from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada, Insignia, JanelaConfirmar, Modal, AreaTexto, Dica, Vazio } from '@/componentes/ui'
import { clienteNome } from '@/lib/consultas'
import { dataCurta, hojeISO, novoId, slugificar } from '@/lib/formatadores'
import { redimensionarImagem } from '@/lib/arquivos'
import { copiarTexto, urlPublico } from '@/lib/compartilhar'
import type { Entrega, FotoItem } from '@/lib/tipos'

/** converte um link de compartilhamento do Drive em link direto de imagem */
export function converterLinkDrive(url: string): string {
  const padrao = url.match(/drive\.google\.com\/file\/d\/([^/]+)/)
    ?? url.match(/drive\.google\.com\/open\?id=([^&]+)/)
    ?? url.match(/drive\.google\.com\/uc\?(?:export=view&)?id=([^&]+)/)
  return padrao ? `https://drive.google.com/uc?export=view&id=${padrao[1]}` : url
}

type Passo = 1 | 2 | 3 | 4

export function EntregaFotos() {
  const { banco, atualizar, avisar } = useApp()

  /* ---------- estado do assistente ---------- */
  const [passo, setPasso] = useState<Passo>(1)
  const [clienteId, setClienteId] = useState('')
  const [projetoId, setProjetoId] = useState('')
  const [slug, setSlug] = useState('')
  const [slugEditado, setSlugEditado] = useState(false)
  const [titulo, setTitulo] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [fotos, setFotos] = useState<FotoItem[]>([])
  const [entregaCriada, setEntregaCriada] = useState<Entrega | null>(null)

  /* modais auxiliares */
  const [modalDrive, setModalDrive] = useState(false)
  const [paraExcluir, setParaExcluir] = useState<Entrega | null>(null)
  const [avaliacoes, setAvaliacoes] = useState<Entrega | null>(null)
  const [inputDrive, setInputDrive] = useState('')

  const projetoEscolhido = banco.projetos.find(p => p.id === projetoId) ?? null
  const projetosDoCliente = banco.projetos.filter(p => p.clienteId === clienteId)

  /** slug sugerido a partir do projeto + cliente */
  const slugSugerido = useMemo(() => {
    if (!projetoId && !clienteId) return ''
    const projeto = banco.projetos.find(p => p.id === projetoId)
    const base = projeto ? projeto.titulo : clienteNome(banco, clienteId)
    return slugificar(base) || 'minha-entrega'
  }, [projetoId, clienteId, banco.projetos])

  const slugFinal = slugEditado && slug ? slug : slugSugerido
  const slugEmUso = banco.entregas.some(e => (e.slug ?? e.id) === slugFinal)
  const linkFinal = urlPublico(`entrega/${slugFinal}`)

  /* ---------- passos do assistente ---------- */
  const escolherCliente = (id: string) => {
    setClienteId(id)
    setProjetoId('')
    setSlugEditado(false)
  }

  const escolherProjeto = (id: string) => {
    setProjetoId(id)
    setSlugEditado(false)
    const p = banco.projetos.find(x => x.id === id)
    if (p && !titulo) setTitulo(p.titulo)
  }

  const validarPasso = (alvo: Passo): boolean => {
    if (alvo > 1 && !clienteId) { avisar('Escolha o cliente da entrega.', 'erro'); setPasso(1); return false }
    if (alvo > 2 && !slugFinal) { avisar('Personalize o link da entrega.', 'erro'); setPasso(2); return false }
    if (alvo > 2 && slugEmUso) { avisar('Este link já está em uso por outra entrega.', 'erro'); setPasso(2); return false }
    if (alvo > 3 && fotos.length === 0) { avisar('Adicione pelo menos uma foto.', 'erro'); setPasso(3); return false }
    return true
  }

  const avancar = () => { if (validarPasso(Math.min(4, passo + 1) as Passo)) setPasso(Math.min(4, passo + 1) as Passo) }

  /* ---------- fotos ---------- */
  const adicionarLinksDrive = () => {
    const linhas = inputDrive.split(/\n|\s+/).map(l => l.trim()).filter(l => /^https?:\/\//.test(l))
    if (linhas.length === 0) { avisar('Cole pelo menos um link de imagem.', 'erro'); return }
    const novas: FotoItem[] = linhas.map((url, i) => ({
      id: novoId(),
      nome: `drive-${fotos.length + i + 1}.jpg`,
      url: converterLinkDrive(url),
    }))
    setFotos(atual => [...atual, ...novas])
    setInputDrive('')
    setModalDrive(false)
    avisar(`${novas.length} foto(s) do Drive adicionadas!`)
  }

  const carregarDoDispositivo = async (arquivos: FileList) => {
    const novas: FotoItem[] = []
    for (const arquivo of Array.from(arquivos).slice(0, 60)) {
      if (!arquivo.type.startsWith('image/')) continue
      const url = await redimensionarImagem(arquivo, 1400, 0.74)
      novas.push({ id: novoId(), nome: arquivo.name, url })
    }
    setFotos(atual => [...atual, ...novas])
    if (novas.length) avisar(`${novas.length} foto(s) prontas.`)
  }

  /* ---------- gerar a entrega ---------- */
  const gerarEntrega = () => {
    if (!validarPasso(4)) return
    if (!titulo.trim()) { avisar('Dê um título à página de entrega.', 'erro'); return }
    const entrega: Entrega = {
      id: novoId(),
      titulo: titulo.trim(),
      clienteId,
      projetoId: projetoId || null,
      mensagem,
      fotos,
      criado: hojeISO(),
      slug: slugFinal,
      feedback: {},
    }
    atualizar(b => { b.entregas.push(entrega) })
    setEntregaCriada(entrega)
    avisar('Entrega gerada! Copie o link e envie ao cliente.')
  }

  const limparAssistente = () => {
    setPasso(1); setClienteId(''); setProjetoId(''); setSlug(''); setSlugEditado(false)
    setTitulo(''); setMensagem(''); setFotos([]); setEntregaCriada(null)
  }

  /* ---------- lista de entregas ---------- */
  const entregasOrdenadas = useMemo(
    () => [...banco.entregas].sort((a, b) => b.criado.localeCompare(a.criado)),
    [banco.entregas],
  )

  const contagemFeedback = (entrega: Entrega) => {
    const fb = entrega.feedback ?? {}
    const gostei = entrega.fotos.filter(f => fb[f.id] === 'gostei').length
    const nao = entrega.fotos.filter(f => fb[f.id] === 'nao_gostei').length
    return { gostei, nao, avaliadas: gostei + nao, total: entrega.fotos.length }
  }

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight md:text-2xl">Entrega de fotos</h1>
        <p className="mt-0.5 text-sm text-suave">
          Monte uma página exclusiva para o cliente ver as fotos e marcar o que gostou.
        </p>
      </div>

      {/* ---------- entrega recém-criada (sucesso) ---------- */}
      {entregaCriada && (
        <Cartao className="mb-6 border-emerald-500/40 p-5">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="size-5" />
            </span>
            <div>
              <b className="block">Página gerada: {entregaCriada.titulo}</b>
              <small className="text-suave">{clienteNome(banco, entregaCriada.clienteId)} · {entregaCriada.fotos.length} fotos</small>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-elevado px-3 py-2.5">
            <Link2 className="size-4 shrink-0 text-marca" />
            <input readOnly value={urlPublico(`entrega/${entregaCriada.slug}`)} className="w-full bg-transparent text-sm outline-none" onFocus={e => e.target.select()} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Botao
              onClick={async () => {
                const ok = await copiarTexto(urlPublico(`entrega/${entregaCriada.slug}`))
                avisar(ok ? 'Link copiado! Cole no WhatsApp do cliente.' : 'Copie manualmente.', ok ? 'sucesso' : 'erro')
              }}
            >
              <Copy className="size-4" /> Copiar link
            </Botao>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Olá! Suas fotos estão prontas 📸✨ Veja aqui: ${urlPublico(`entrega/${entregaCriada.slug}`)}`)}`}
              target="_blank" rel="noreferrer"
            >
              <Botao variante="suave" icone={<MessageCircle className="size-4" />}>Enviar por WhatsApp</Botao>
            </a>
            <a href={urlPublico(`entrega/${entregaCriada.slug}`)} target="_blank" rel="noreferrer">
              <Botao variante="contorno" icone={<ExternalLink className="size-4" />}>Abrir página</Botao>
            </a>
            <Botao variante="fantasma" onClick={limparAssistente}>Nova entrega</Botao>
          </div>
        </Cartao>
      )}

      {/* ---------- assistente ---------- */}
      <Cartao className="mb-6 p-5">
        {/* indicador de passos */}
        <div className="mb-4 flex gap-1.5">
          {([1, 2, 3, 4] as Passo[]).map(n => (
            <button
              key={n}
              onClick={() => setPasso(n)}
              className={`h-1.5 flex-1 rounded-full transition ${passo >= n ? 'bg-marca' : 'bg-linha'}`}
              aria-label={`Passo ${n}`}
            />
          ))}
        </div>

        {/* passo 1 — cliente e projeto */}
        {passo === 1 && (
          <div>
            <b className="text-base">1. Cliente e projeto</b>
            <p className="mb-4 mt-1 text-sm text-suave">Para quem é a entrega e de qual ensaio.</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Campo rotulo="Cliente *">
                <select
                  value={clienteId}
                  onChange={e => escolherCliente(e.target.value)}
                  className="w-full rounded-lg border border-linha bg-fundo px-3 py-2 text-sm outline-none focus:border-marca"
                >
                  <option value="">Selecione o cliente...</option>
                  {banco.clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </Campo>
              <Campo rotulo="Projeto" dica="Somente projetos deste cliente.">
                <select
                  value={projetoId}
                  onChange={e => escolherProjeto(e.target.value)}
                  className="w-full rounded-lg border border-linha bg-fundo px-3 py-2 text-sm outline-none focus:border-marca"
                  disabled={!clienteId}
                >
                  <option value="">—</option>
                  {projetosDoCliente.map(p => <option key={p.id} value={p.id}>{p.titulo}</option>)}
                </select>
              </Campo>
            </div>
            {projetoEscolhido && (
              <Dica>
                <span>Projeto selecionado: <b className="text-tinta">{projetoEscolhido.titulo}</b> · {dataCurta(projetoEscolhido.data)} · {projetoEscolhido.local}</span>
              </Dica>
            )}
            <div className="mt-4 flex justify-end">
              <Botao onClick={avancar} disabled={!clienteId}>
                Próximo: Link <ArrowRight className="size-4" />
              </Botao>
            </div>
          </div>
        )}

        {/* passo 2 — link personalizado */}
        {passo === 2 && (
          <div>
            <b className="text-base">2. Link personalizado</b>
            <p className="mb-4 mt-1 text-sm text-suave">O endereço exclusivo que o cliente vai abrir. Pode trocar.</p>
            <Campo rotulo="Endereço da entrega">
              <div className="flex items-stretch overflow-hidden rounded-lg border border-linha bg-fundo focus-within:border-marca">
                <span className="flex shrink-0 items-center border-r border-linha px-3 text-xs text-suave">studio-gestao/publico/entrega/</span>
                <input
                  value={slugFinal}
                  onChange={e => { setSlugEditado(true); setSlug(slugificar(e.target.value)) }}
                  className="w-full bg-transparent px-3 py-2.5 text-sm outline-none"
                  placeholder="casamento-ana-e-pedro"
                />
              </div>
            </Campo>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {slugEmUso
                ? <Insignia cor="vermelha">em uso — escolha outro</Insignia>
                : slugFinal && <Insignia cor="verde"><Check className="size-3" /> disponível</Insignia>}
              <span className="truncate text-xs text-suave">{linkFinal}</span>
            </div>
            <div className="mt-4 flex justify-between">
              <Botao variante="fantasma" icone={<ArrowLeft className="size-4" />} onClick={() => setPasso(1)}>Voltar</Botao>
              <Botao onClick={avancar} disabled={slugEmUso || !slugFinal}>Próximo: Fotos <ArrowRight className="size-4" /></Botao>
            </div>
          </div>
        )}

        {/* passo 3 — fotos */}
        {passo === 3 && (
          <div>
            <b className="text-base">3. Fotos da entrega</b>
            <p className="mb-4 mt-1 text-sm text-suave">Selecione as fotos do Google Drive ou envie do dispositivo.</p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                onClick={() => setModalDrive(true)}
                className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-linha py-7 transition hover:border-blue-400 hover:text-blue-400"
              >
                <Cloud className="size-7" />
                <b className="text-sm">Google Drive</b>
                <span className="text-xs text-suave">Cole os links de compartilhamento</span>
              </button>
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-linha py-7 transition hover:border-marca hover:text-marca">
                <Upload className="size-7" />
                <b className="text-sm">Do dispositivo</b>
                <span className="text-xs text-suave">Otimizamos automaticamente</span>
                <input type="file" accept="image/*" multiple className="hidden" onChange={e => { if (e.target.files) void carregarDoDispositivo(e.target.files); e.target.value = '' }} />
              </label>
            </div>

            {fotos.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-sm text-suave">{fotos.length} foto(s) na entrega</p>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {fotos.map(f => (
                    <div key={f.id} className="group relative aspect-square overflow-hidden rounded-lg bg-elevado">
                      <img src={f.url} alt={f.nome} className="size-full object-cover" />
                      <button
                        onClick={() => setFotos(atual => atual.filter(x => x.id !== f.id))}
                        className="absolute right-1 top-1 rounded-lg bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100"
                        title="Remover"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 flex justify-between">
              <Botao variante="fantasma" icone={<ArrowLeft className="size-4" />} onClick={() => setPasso(2)}>Voltar</Botao>
              <Botao onClick={avancar} disabled={fotos.length === 0}>Próximo: Personalizar <ArrowRight className="size-4" /></Botao>
            </div>
          </div>
        )}

        {/* passo 4 — personalizar e gerar */}
        {passo === 4 && (
          <div>
            <b className="text-base">4. Personalizar e gerar</b>
            <p className="mb-4 mt-1 text-sm text-suave">Título e mensagem que aparecem na página do cliente.</p>
            <div className="grid grid-cols-1 gap-3">
              <Campo rotulo="Título da página *">
                <Entrada value={titulo} onChange={e => setTitulo(e.target.value)} placeholder={projetoEscolhido?.titulo ?? 'Ex.: Suas fotos ficaram prontas!'} />
              </Campo>
              <Campo rotulo="Mensagem para o cliente">
                <AreaTexto value={mensagem} onChange={e => setMensagem(e.target.value)} placeholder="Ex.: Ficamos muito felizes com o resultado! Toque nas fotos, abra em tela cheia e marque o que você gostou 💜" />
              </Campo>
            </div>
            <div className="mt-4 rounded-xl border border-linha bg-elevado p-4 text-sm">
              <b className="mb-1.5 block text-xs uppercase tracking-wide text-suave">Resumo</b>
              <div className="flex flex-wrap gap-x-5 gap-y-1">
                <span>Cliente: <b className="text-tinta">{clienteNome(banco, clienteId)}</b></span>
                {projetoEscolhido && <span>Projeto: <b className="text-tinta">{projetoEscolhido.titulo}</b></span>}
                <span>Fotos: <b className="text-tinta">{fotos.length}</b></span>
                <span>Link: <b className="text-tinta">/{slugFinal}</b></span>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap justify-between gap-2">
              <Botao variante="fantasma" icone={<ArrowLeft className="size-4" />} onClick={() => setPasso(3)}>Voltar</Botao>
              <Botao onClick={gerarEntrega} icone={<CheckCircle2 className="size-4" />}>Gerar página da entrega</Botao>
            </div>
          </div>
        )}
      </Cartao>

      {/* ---------- lista de entregas ---------- */}
      <div className="mb-3 flex items-center gap-3">
        <span className="text-xs font-bold uppercase tracking-widest text-suave">Entregas enviadas</span>
        <div className="h-px flex-1 bg-linha" />
      </div>

      {entregasOrdenadas.length === 0 ? (
        <Cartao className="p-2">
          <Vazio
            icone={<Share2 className="size-10 text-suave" />}
            titulo="Nenhuma entrega ainda"
            texto="Use o assistente acima para gerar a primeira página de fotos do cliente."
          />
        </Cartao>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {entregasOrdenadas.map(ent => {
            const fb = contagemFeedback(ent)
            const link = urlPublico(`entrega/${ent.slug ?? ent.id}`)
            return (
              <Cartao key={ent.id} className="overflow-hidden p-0">
                <div className="relative h-32 bg-elevado">
                  {ent.fotos[0] ? (
                    <img src={ent.fotos[0].url} alt="" className="size-full object-cover" />
                  ) : (
                    <div className="flex size-full items-center justify-center text-suave/40"><ImageIcon className="size-8" /></div>
                  )}
                  <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white">
                    {ent.fotos.length} fotos
                  </span>
                </div>
                <div className="p-4">
                  <b className="block truncate text-sm">{ent.titulo}</b>
                  <small className="text-xs text-suave">
                    {clienteNome(banco, ent.clienteId)} · {dataCurta(ent.criado)} · /{ent.slug ?? ent.id}
                  </small>

                  {/* avaliações do cliente */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <button onClick={() => setAvaliacoes(ent)} className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-400 transition hover:bg-emerald-500/25">
                      <ThumbsUp className="size-3" /> {fb.gostei}
                    </button>
                    <button onClick={() => setAvaliacoes(ent)} className="flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-1 text-[11px] font-bold text-red-400 transition hover:bg-red-500/25">
                      <ThumbsDown className="size-3" /> {fb.nao}
                    </button>
                    <Insignia cor={fb.avaliadas === fb.total && fb.total > 0 ? 'verde' : 'cinza'}>
                      {fb.avaliadas}/{fb.total} avaliadas
                    </Insignia>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-linha pt-3">
                    <Botao tamanho="pequeno" variante="suave" icone={<Copy className="size-3.5" />}
                      onClick={async () => {
                        const ok = await copiarTexto(link)
                        avisar(ok ? 'Link copiado!' : 'Copie pelo botão Abrir.', ok ? 'sucesso' : 'erro')
                      }}
                    >
                      Copiar link
                    </Botao>
                    <a href={`https://wa.me/?text=${encodeURIComponent(`Olá! Suas fotos estão prontas 📸✨ Veja aqui: ${link}`)}`} target="_blank" rel="noreferrer">
                      <Botao tamanho="pequeno" variante="contorno" icone={<MessageCircle className="size-3.5" />}>WhatsApp</Botao>
                    </a>
                    <a href={link} target="_blank" rel="noreferrer">
                      <Botao tamanho="pequeno" variante="fantasma" icone={<ExternalLink className="size-3.5" />}>Abrir</Botao>
                    </a>
                    <button onClick={() => setParaExcluir(ent)} className="ml-auto rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400" title="Excluir entrega">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              </Cartao>
            )
          })}
        </div>
      )}

      {/* ---------- modais ---------- */}
      <Modal
        aberto={modalDrive}
        aoFechar={() => setModalDrive(false)}
        titulo="Adicionar fotos do Google Drive"
        rodape={
          <>
            <Botao variante="contorno" onClick={() => setModalDrive(false)}>Cancelar</Botao>
            <Botao icone={<Plus className="size-4" />} onClick={adicionarLinksDrive}>Adicionar fotos</Botao>
          </>
        }
      >
        <p className="mb-2 text-sm text-suave">
          No Drive, selecione as fotos → <b className="text-tinta">Compartilhar</b> → <b className="text-tinta">Copiar link</b> (modo
          "Qualquer pessoa com o link") e cole um por linha aqui. A conversão para visualização é automática.
        </p>
        <AreaTexto
          value={inputDrive}
          onChange={e => setInputDrive(e.target.value)}
          placeholder={'https://drive.google.com/file/d/.../view?usp=sharing\nhttps://drive.google.com/file/d/.../view?usp=sharing'}
          className="min-h-[120px] font-mono text-xs"
        />
        <Dica className="mt-3">
          Para importar uma pasta inteira de uma vez (sem colar link por link), ative a integração Google Drive em
          Configurações — a API oficial importa tudo automaticamente (roteiro no README).
        </Dica>
      </Modal>

      {/* avaliações do cliente */}
      <Modal aberto={avaliacoes !== null} aoFechar={() => setAvaliacoes(null)} titulo={`Avaliações — ${avaliacoes?.titulo ?? ''}`} largura="xl">
        {avaliacoes && (() => {
          const fb = avaliacoes.feedback ?? {}
          return (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {avaliacoes.fotos.map(f => (
                <div key={f.id} className="relative overflow-hidden rounded-lg bg-elevado">
                  <img src={f.url} alt="" className="aspect-square w-full object-cover" />
                  {fb[f.id] === 'gostei' && (
                    <span className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-emerald-500 text-white"><ThumbsUp className="size-3" /></span>
                  )}
                  {fb[f.id] === 'nao_gostei' && (
                    <span className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-red-500 text-white"><ThumbsDown className="size-3" /></span>
                  )}
                </div>
              ))}
            </div>
          )
        })()}
        <p className="mt-3 text-xs text-suave">
          O cliente marca direto na página dele — as escolhas aparecem aqui automaticamente.
        </p>
      </Modal>

      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir entrega"
        texto={`Excluir "${paraExcluir?.titulo}" e as fotos? O link do cliente deixa de funcionar.`}
        aoConfirmar={() => {
          atualizar(b => { b.entregas = b.entregas.filter(x => x.id !== paraExcluir!.id) })
          setParaExcluir(null)
          avisar('Entrega excluída.')
        }}
        aoCancelar={() => setParaExcluir(null)}
      />
    </div>
  )
}
