/* ============================================================
   Studio Gestão — Seleção de fotos
   Cria galerias com link público para o cliente escolher as
   favoritas. Fotos podem vir do Google Fotos, do Drive, de
   links ou do dispositivo (via ModalOrigemFotos) — com Google
   configurado, tudo é enviado ao Drive (raiz → cliente → galeria)
   e servido por thumbnail pública.
   ============================================================ */
import { useMemo, useState } from 'react'
import { Camera, Copy, ExternalLink, Heart, ImagePlus, Trash2, X } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada, Insignia, JanelaConfirmar, Modal, Dica, Vazio } from '@/componentes/ui'
import { ModalOrigemFotos, type OrigemFotos } from '@/componentes/ModalOrigemFotos'
import { VisualizadorFotos } from '@/paginas/SelecaoFotosVisualizador'
import { useAvaliacoesClientes } from '@/componentes/useAvaliacoesClientes'
import { clienteNome } from '@/lib/consultas'
import { dataCurta, hojeISO, novoId } from '@/lib/formatadores'
import { copiarTexto, urlPublico } from '@/lib/compartilhar'
import type { FotoItem, Galeria } from '@/lib/tipos'

export function SelecaoFotos() {
  const { banco, atualizar, avisar } = useApp()
  const [clienteId, setClienteId] = useState('')
  const [titulo, setTitulo] = useState('')
  const [fotos, setFotos] = useState<FotoItem[]>([])
  const [modalOrigem, setModalOrigem] = useState<OrigemFotos | null>(null)
  const [galeriaAberta, setGaleriaAberta] = useState<Galeria | null>(null)
  const [paraExcluir, setParaExcluir] = useState<Galeria | null>(null)

  const avaliacoes = useAvaliacoesClientes()
  const clientIdConfig = banco.configuracoes.googleDriveClientId

  const criarGaleria = () => {
    if (!clienteId) { avisar('Escolha o cliente da galeria.', 'erro'); return }
    if (!titulo.trim()) { avisar('Dê um título à galeria.', 'erro'); return }
    if (fotos.length === 0) { avisar('Adicione pelo menos uma foto.', 'erro'); return }
    const galeria: Galeria = { id: novoId(), titulo: titulo.trim(), clienteId, fotos, selecionadas: [], criado: hojeISO() }
    atualizar(b => { b.galerias.push(galeria) })
    setFotos([])
    setTitulo('')
    avisar('Galeria criada! Copie o link e envie ao cliente.')
  }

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
            <SelecaoCliente clienteId={clienteId} aoEscolher={setClienteId} clientes={banco.clientes.map(c => ({ id: c.id, nome: c.nome }))} />
          </Campo>
          <Campo rotulo="Título da galeria">
            <Entrada value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ex.: Ensaio gestante — Bia" />
          </Campo>
        </div>

        <div className="mt-3">
          <button
            onClick={() => setModalOrigem('fotos')}
            className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-linha py-7 transition hover:border-marca hover:text-marca"
          >
            <ImagePlus className="size-7" />
            <b className="text-sm">Escolher fotos ({fotos.length} na galeria)</b>
            <span className="text-xs text-suave">Google Fotos · Pasta do Drive · Links · Dispositivo</span>
          </button>

          {fotos.length > 0 && (
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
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
          )}
        </div>

        <div className="mt-4 flex justify-end">
          <Botao icone={<Camera className="size-4" />} onClick={criarGaleria}>Criar galeria</Botao>
        </div>
      </Cartao>

      <Dica className="mb-6">
        Com o Google configurado (Client ID no .env ou nas Configurações), as fotos são enviadas ao Drive em
        "Studio Gestão / {clienteId ? clienteNome(banco, clienteId) : 'cliente'} / {titulo || 'galeria'}" e servidas por
        link público — leve e sem ocupar espaço no navegador.
      </Dica>

      <div className="mb-4 flex flex-wrap items-center gap-3 text-xs text-suave"><Botao tamanho="pequeno" variante="contorno" disabled={avaliacoes.buscando} onClick={() => void avaliacoes.atualizarAvaliacoes()}>Atualizar avaliações</Botao><span>{avaliacoes.erro || (avaliacoes.atualizadoEm ? `Atualizado às ${avaliacoes.atualizadoEm} · Atualização a cada 30s` : '')}</span></div>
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
                  <Insignia cor="vermelha"><Heart className="size-3" /> {g.selecionadas.length} gostei</Insignia><Insignia cor="ambar">{Object.values(g.feedback ?? {}).filter(v => v === 'nao_gostei').length} não gostei</Insignia>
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

      {/* modal de origem */}
      <ModalOrigemFotos
        aberto={modalOrigem !== null}
        aoFechar={() => setModalOrigem(null)}
        aoAdicionar={novas => setFotos(atual => [...atual, ...novas])}
        cliente={clienteId ? clienteNome(banco, clienteId) : undefined}
        subPasta={titulo ? `Galeria ${titulo}` : 'Galerias'}
        clientIdConfig={clientIdConfig}
        origemInicial={modalOrigem ?? 'fotos'}
      />

      {/* visualizador */}
      <Modal aberto={galeriaAberta !== null} aoFechar={() => setGaleriaAberta(null)} titulo={galeriaAberta?.titulo ?? ''} largura="xl">
        {galeriaAberta && <VisualizadorFotos galeria={banco.galerias.find(g => g.id === galeriaAberta.id) ?? galeriaAberta} />}
      </Modal>

      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir galeria"
        texto={`Excluir "${paraExcluir?.titulo}"? O link do cliente deixa de funcionar. As fotos continuam no Drive.`}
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

/* seletor simples de cliente (input nativo) */
function SelecaoCliente({ clienteId, aoEscolher, clientes }: {
  clienteId: string
  aoEscolher: (id: string) => void
  clientes: Array<{ id: string; nome: string }>
}) {
  return (
    <select
      value={clienteId}
      onChange={e => aoEscolher(e.target.value)}
      className="w-full rounded-lg border border-linha bg-fundo px-3 py-2 text-sm outline-none focus:border-marca"
    >
      <option value="">Selecione...</option>
      {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
    </select>
  )
}
