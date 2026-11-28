/* ============================================================
   Studio Gestão — Seleção de fotos
   Cria galerias bonitas com link público para o cliente escolher
   as fotos favoritas. As fotos ficam no navegador (localStorage);
   com Supabase configurado, podem ir para o Storage no futuro.
   ============================================================ */
import { useMemo, useRef, useState } from 'react'
import { Camera, Copy, ExternalLink, Heart, Plus, Trash2, Upload, X } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada, Insignia, JanelaConfirmar, Modal, Selecao, Dica, Vazio } from '@/componentes/ui'
import { dataCurta, novoId } from '@/lib/formatadores'
import { redimensionarImagem } from '@/lib/arquivos'
import { copiarTexto, urlPublico } from '@/lib/compartilhar'
import { clienteNome } from '@/lib/consultas'
import type { FotoItem, Galeria } from '@/lib/tipos'

export function SelecaoFotos() {
  const { banco, atualizar, avisar } = useApp()
  const [clienteId, setClienteId] = useState('')
  const [titulo, setTitulo] = useState('')
  const [fotos, setFotos] = useState<FotoItem[]>([])
  const [galeriaAberta, setGaleriaAberta] = useState<Galeria | null>(null)
  const [paraExcluir, setParaExcluir] = useState<Galeria | null>(null)
  const inputArquivos = useRef<HTMLInputElement>(null)

  const carregarFotos = async (arquivos: FileList) => {
    const novas: FotoItem[] = []
    for (const arquivo of Array.from(arquivos).slice(0, 60)) {
      if (!arquivo.type.startsWith('image/')) continue
      const url = await redimensionarImagem(arquivo, 1000, 0.7)
      novas.push({ id: novoId(), nome: arquivo.name, url })
    }
    setFotos(anterior => [...anterior, ...novas])
    if (novas.length) avisar(`${novas.length} foto(s) prontas para a galeria.`)
  }

  const criarGaleria = () => {
    if (!clienteId) { avisar('Escolha o cliente da galeria.', 'erro'); return }
    if (!titulo.trim()) { avisar('Dê um título à galeria.', 'erro'); return }
    if (fotos.length === 0) { avisar('Envie pelo menos uma foto.', 'erro'); return }
    const galeria: Galeria = { id: novoId(), titulo: titulo.trim(), clienteId, fotos, selecionadas: [], criado: dataCurtaISO() }
    atualizar(b => { b.galerias.push(galeria) })
    setFotos([])
    setTitulo('')
    avisar('Galeria criada! Copie o link e envie ao cliente.')
  }

  const dataCurtaISO = () => new Date().toISOString().slice(0, 10)

  const galeriasOrdenadas = useMemo(
    () => [...banco.galerias].sort((a, b) => b.criado.localeCompare(a.criado)),
    [banco.galerias],
  )

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight md:text-2xl">Seleção de fotos</h1>
        <p className="mt-0.5 text-sm text-suave">Crie páginas elegantes para o cliente escolher as fotos favoritas.</p>
      </div>

      {/* criar galeria */}
      <Cartao className="mb-6 p-5">
        <b className="mb-3 block">Nova galeria de seleção</b>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Campo rotulo="Cliente">
            <Selecao value={clienteId} onChange={e => setClienteId(e.target.value)}>
              <option value="">Selecione...</option>
              {banco.clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </Selecao>
          </Campo>
          <Campo rotulo="Título da galeria">
            <Entrada value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ex.: Ensaio gestante — Bia" />
          </Campo>
        </div>

        <div className="mt-3">
          <input
            ref={inputArquivos}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={e => { if (e.target.files) void carregarFotos(e.target.files); e.target.value = '' }}
          />
          <button
            onClick={() => inputArquivos.current?.click()}
            className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-linha py-8 text-suave transition hover:border-marca hover:text-marca"
          >
            <Upload className="size-7" />
            <b className="text-sm">Enviar fotos ({fotos.length} na fila)</b>
            <span className="text-xs">As fotos são otimizadas automaticamente.</span>
          </button>

          {fotos.length > 0 && (
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
              {fotos.map(f => (
                <div key={f.id} className="group relative aspect-square overflow-hidden rounded-lg">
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
          )}
        </div>

        <div className="mt-4 flex justify-end">
          <Botao icone={<Plus className="size-4" />} onClick={criarGaleria}>Criar galeria</Botao>
        </div>
      </Cartao>

      <Dica className="mb-6">
        Fotos ficam salvas neste navegador. Para acesso permanente e compartilhável, conecte o Supabase (o esquema já
        tem as tabelas de galerias) ou envie os arquivos finais pela Entrega de fotos / Google Drive.
      </Dica>

      {/* lista de galerias */}
      {galeriasOrdenadas.length === 0 ? (
        <Cartao className="p-2">
          <Vazio
            icone={<Camera className="size-10 text-suave" />}
            titulo="Nenhuma galeria ainda"
            texto="Crie a primeira galeria para o cliente escolher as fotos."
          />
        </Cartao>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {galeriasOrdenadas.map(g => (
            <Cartao key={g.id} className="overflow-hidden p-0">
              <div className="flex gap-0.5 overflow-hidden">
                {g.fotos.slice(0, 3).map(f => (
                  <img key={f.id} src={f.url} alt="" className="h-28 min-w-0 flex-1 object-cover" />
                ))}
              </div>
              <div className="p-4">
                <b className="block truncate text-sm">{g.titulo}</b>
                <small className="text-xs text-suave">
                  {clienteNome(banco, g.clienteId)} · {g.fotos.length} fotos · criada em {dataCurta(g.criado)}
                </small>
                <div className="mt-2 flex items-center gap-2">
                  <Insignia cor="vermelha"><Heart className="size-3" /> {g.selecionadas.length} escolhida(s)</Insignia>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-linha pt-3">
                  <Botao tamanho="pequeno" variante="contorno" onClick={() => setGaleriaAberta(g)}>Ver fotos</Botao>
                  <Botao
                    tamanho="pequeno" variante="suave" icone={<Copy className="size-3.5" />}
                    onClick={async () => {
                      const ok = await copiarTexto(urlPublico(`galeria/${g.id}`))
                      avisar(ok ? 'Link copiado! Envie ao cliente.' : 'Copie pelo botão Abrir.', ok ? 'sucesso' : 'erro')
                    }}
                  >
                    Copiar link
                  </Botao>
                  <a href={urlPublico(`galeria/${g.id}`)} target="_blank" rel="noreferrer">
                    <Botao tamanho="pequeno" variante="fantasma" icone={<ExternalLink className="size-3.5" />}>Abrir</Botao>
                  </a>
                  <button onClick={() => setParaExcluir(g)} className="ml-auto rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400" title="Excluir galeria">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </Cartao>
          ))}
        </div>
      )}

      {/* visualizador */}
      <Modal aberto={galeriaAberta !== null} aoFechar={() => setGaleriaAberta(null)} titulo={galeriaAberta?.titulo ?? ''} largura="xl">
        {galeriaAberta && (
          <VisualizadorFotos galeria={galeriaAberta} />
        )}
      </Modal>

      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir galeria"
        texto={`Excluir "${paraExcluir?.titulo}" e suas fotos?`}
        aoConfirmar={() => {
          atualizar(b => { b.galerias = b.galerias.filter(x => x.id !== paraExcluir!.id) })
          setParaExcluir(null)
          avisar('Galeria excluída.')
        }}
        aoCancelar={() => setParaExcluir(null)}
      />
    </div>
  )
}

/* visualizador com corações — também usado na página pública */
export function VisualizadorFotos({ galeria, modoPublico = false, aoConfirmar }: {
  galeria: Galeria
  modoPublico?: boolean
  aoConfirmar?: (ids: string[]) => void
}) {
  const { atualizar, avisar } = useApp()
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set(galeria.selecionadas))

  const alternar = (id: string) => {
    setSelecionadas(anterior => {
      const novo = new Set(anterior)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  const salvar = () => {
    if (modoPublico && aoConfirmar) {
      aoConfirmar([...selecionadas])
    } else {
      atualizar(b => {
        const alvo = b.galerias.find(g => g.id === galeria.id)
        if (alvo) alvo.selecionadas = [...selecionadas]
      })
      avisar('Seleção salva!')
    }
  }

  return (
    <div>
      <div className="columns-2 gap-2 sm:columns-3 lg:columns-4">
        {galeria.fotos.map((f, i) => {
          const escolhida = selecionadas.has(f.id)
          return (
            <button
              key={f.id}
              onClick={() => alternar(f.id)}
              className={`group relative mb-2 block w-full overflow-hidden rounded-xl transition ${escolhida ? 'ring-2 ring-marca' : ''}`}
            >
              <img src={f.url} alt={`Foto ${i + 1}`} className="w-full" loading="lazy" />
              <span className={`absolute right-2 top-2 flex size-8 items-center justify-center rounded-full backdrop-blur transition ${
                escolhida ? 'bg-red-500 text-white' : 'bg-white/85 text-slate-400 opacity-0 group-hover:opacity-100'
              }`}>
                <Heart className={`size-4 ${escolhida ? 'fill-current' : ''}`} />
              </span>
              <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white">
                {i + 1}
              </span>
            </button>
          )
        })}
        {galeria.fotos.length === 0 && <p className="py-6 text-sm text-suave">Nenhuma foto nesta galeria.</p>}
      </div>
      <div className="sticky bottom-0 mt-2 flex items-center gap-3 rounded-xl border border-linha bg-painel p-3">
        <span className="text-sm text-suave">
          <b className="text-tinta">{selecionadas.size}</b> foto(s) escolhida(s)
        </span>
        <Botao className="ml-auto" icone={<Heart className="size-4" />} onClick={salvar} disabled={selecionadas.size === 0}>
          {modoPublico ? 'Confirmar minha seleção' : 'Salvar seleção'}
        </Botao>
      </div>
    </div>
  )
}
