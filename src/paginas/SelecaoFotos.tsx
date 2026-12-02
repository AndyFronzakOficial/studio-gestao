/* ============================================================
   Studio Gestão — Seleção de fotos
   Cria galerias com link público para o cliente escolher as
   favoritas. Fotos podem vir do Google Fotos, do Drive, de
   links ou do dispositivo (via ModalOrigemFotos) — com Google
   configurado, tudo é enviado ao Drive (raiz → cliente → galeria)
   e servido por thumbnail pública.
   ============================================================ */
import { useMemo, useState } from 'react'
import {
  Camera,
  CloudUpload,
  Copy,
  ExternalLink,
  Heart,
  ImagePlus,
  Loader2,
  Trash2,
  X,
} from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import {
  Botao,
  Campo,
  Cartao,
  Entrada,
  Insignia,
  JanelaConfirmar,
  Modal,
  Dica,
  Vazio,
} from '@/componentes/ui'
import {
  ModalOrigemFotos,
  type OrigemFotos,
} from '@/componentes/ModalOrigemFotos'
import { VisualizadorFotos } from '@/paginas/SelecaoFotosVisualizador'
import { useAvaliacoesClientes } from '@/componentes/useAvaliacoesClientes'
import { clienteNome } from '@/lib/consultas'
import { dataCurta, hojeISO, novoId } from '@/lib/formatadores'
import { copiarTexto, urlPublico } from '@/lib/compartilhar'
import type { Cliente, FotoItem, Galeria } from '@/lib/tipos'
import { supabaseConfigurado } from '@/lib/supabase'
import { excluirGaleriaPublicada, publicarGaleria } from '@/lib/galerias'
import {
  lerGaleriasRecuperaveis,
  removerGaleriaRecuperavel,
} from '@/lib/recuperacaoGalerias'

export function SelecaoFotos() {
  const { banco, atualizar, avisar } = useApp()
  const [clienteId, setClienteId] = useState('')
  const [titulo, setTitulo] = useState('')
  const [fotos, setFotos] = useState<FotoItem[]>([])
  const [modalOrigem, setModalOrigem] = useState<OrigemFotos | null>(null)
  const [galeriaAberta, setGaleriaAberta] = useState<Galeria | null>(null)
  const [paraExcluir, setParaExcluir] = useState<Galeria | null>(null)

  const [publicando, setPublicando] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)
  const [idRascunho, setIdRascunho] = useState(novoId)
  const [erroPublicacao, setErroPublicacao] = useState('')
  const [verificadas, setVerificadas] = useState<Set<string>>(new Set())
  const [revisaoRecuperacao, setRevisaoRecuperacao] = useState(0)
  const recuperaveis = useMemo(
    () =>
      lerGaleriasRecuperaveis().filter(
        (x) => !banco.galerias.some((g) => g.id === x.galeria.id),
      ),
    [banco.galerias, revisaoRecuperacao],
  )
  const avaliacoes = useAvaliacoesClientes()
  const clientIdConfig = banco.configuracoes.googleDriveClientId

  const criarGaleria = async () => {
    if (criando || publicando) return
    if (!clienteId) {
      avisar('Escolha o cliente da galeria.', 'erro')
      return
    }
    if (!titulo.trim()) {
      avisar('Dê um título à galeria.', 'erro')
      return
    }
    if (fotos.length === 0) {
      avisar('Adicione pelo menos uma foto.', 'erro')
      return
    }
    const galeria: Galeria = {
      id: idRascunho,
      titulo: titulo.trim(),
      clienteId,
      fotos,
      selecionadas: [],
      criado: hojeISO(),
    }
    setCriando(true)
    setErroPublicacao('')
    try {
      if (supabaseConfigurado)
        await publicarGaleria(
          galeria,
          banco.clientes.find((c) => c.id === clienteId),
        )
      atualizar((b) => {
        if (!b.galerias.some((g) => g.id === galeria.id))
          b.galerias.push(galeria)
      })
      if (supabaseConfigurado) setVerificadas((v) => new Set(v).add(galeria.id))
      setFotos([])
      setTitulo('')
      setIdRascunho(novoId())
      avisar(
        supabaseConfigurado
          ? 'Galeria publicada e leitura pública confirmada! Copie o link.'
          : 'Galeria salva somente neste navegador. Configure o Supabase para compartilhar.',
      )
    } catch (erro) {
      const mensagem = (erro as Error).message
      setErroPublicacao(mensagem)
      avisar(`Não foi possível publicar: ${mensagem}`, 'erro')
    } finally {
      setCriando(false)
    }
  }

  const garantirPublicacao = async (
    galeria: Galeria,
    cliente?: Cliente,
  ): Promise<boolean> => {
    if (publicando || criando) return false
    setPublicando(galeria.id)
    setErroPublicacao('')
    try {
      await publicarGaleria(
        galeria,
        cliente ?? banco.clientes.find((c) => c.id === galeria.clienteId),
      )
      atualizar((b) => {
        if (cliente && !b.clientes.some((c) => c.id === cliente.id))
          b.clientes.push(cliente)
        if (!b.galerias.some((g) => g.id === galeria.id))
          b.galerias.push(galeria)
      })
      setVerificadas((v) => new Set(v).add(galeria.id))
      // Um erro ao limpar o backup não desfaz uma publicação confirmada.
      try {
        removerGaleriaRecuperavel(galeria.id)
      } catch {
        /* cópia de segurança preservada */
      }
      setRevisaoRecuperacao((v) => v + 1)
      return true
    } catch (erro) {
      setErroPublicacao((erro as Error).message)
      avisar(`Não foi possível publicar: ${(erro as Error).message}`, 'erro')
      return false
    } finally {
      setPublicando(null)
    }
  }

  const galeriasOrdenadas = useMemo(
    () => [...banco.galerias].sort((a, b) => b.criado.localeCompare(a.criado)),
    [banco.galerias],
  )

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight md:text-2xl">
          Seleção de fotos
        </h1>
        <p className="mt-0.5 text-sm text-suave">
          Crie páginas elegantes para o cliente escolher as fotos favoritas.
        </p>
      </div>

      {!supabaseConfigurado && (
        <Dica className="mb-4">
          Modo local: as galerias ficam apenas neste navegador. Configure
          VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY na Vercel para compartilhar
          com clientes.
        </Dica>
      )}
      {erroPublicacao && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
        >
          <b>Publicação não confirmada</b>
          <p className="mt-1 break-words">{erroPublicacao}</p>
          <p className="mt-2 text-xs">
            Não envie o link enquanto a publicação não for confirmada. As fotos
            do formulário foram mantidas.
          </p>
        </div>
      )}
      {recuperaveis.length > 0 && (
        <Cartao className="mb-5 border-amber-500/30 p-4">
          <h2 className="font-semibold">
            Galerias locais para recuperar ({recuperaveis.length})
          </h2>
          <p className="mt-1 text-xs text-suave">
            Estas galerias estavam neste navegador, mas não apareceram na
            consulta ao Supabase. Publique sem recriar as fotos; o ID e o link
            original serão mantidos.
          </p>
          <div className="mt-3 space-y-3">
            {recuperaveis.map(({ galeria, cliente }) => (
              <div
                key={galeria.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-elevado p-3"
              >
                <div>
                  <b className="text-sm">{galeria.titulo}</b>
                  <p className="text-xs text-suave">
                    {cliente?.nome ?? 'Cliente não disponível'} ·{' '}
                    {galeria.fotos.length} fotos
                  </p>
                </div>
                <Botao
                  tamanho="pequeno"
                  disabled={!!publicando || criando || !supabaseConfigurado}
                  onClick={async () => {
                    if (await garantirPublicacao(galeria, cliente))
                      avisar(
                        'Galeria recuperada e publicada! O link original pode ser usado.',
                      )
                  }}
                >
                  {publicando === galeria.id
                    ? 'Publicando…'
                    : 'Recuperar e publicar'}
                </Botao>
              </div>
            ))}
          </div>
        </Cartao>
      )}
      {/* criar galeria */}
      <Cartao className="mb-6 p-5">
        <b className="mb-3 block">Nova galeria de seleção</b>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Campo rotulo="Cliente">
            <SelecaoCliente
              clienteId={clienteId}
              aoEscolher={setClienteId}
              clientes={banco.clientes.map((c) => ({ id: c.id, nome: c.nome }))}
            />
          </Campo>
          <Campo rotulo="Título da galeria">
            <Entrada
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Ensaio gestante — Bia"
            />
          </Campo>
        </div>

        <div className="mt-3">
          <button
            onClick={() => setModalOrigem('fotos')}
            className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-linha py-7 transition hover:border-marca hover:text-marca"
          >
            <ImagePlus className="size-7" />
            <b className="text-sm">
              Escolher fotos ({fotos.length} na galeria)
            </b>
            <span className="text-xs text-suave">
              Google Fotos · Pasta do Drive · Links · Dispositivo
            </span>
          </button>

          {fotos.length > 0 && (
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
              {fotos.map((f) => (
                <div
                  key={f.id}
                  className="group relative aspect-square overflow-hidden rounded-lg bg-elevado"
                >
                  <img
                    src={f.url}
                    alt={f.nome}
                    className="size-full object-cover"
                  />
                  <button
                    onClick={() =>
                      setFotos((atual) => atual.filter((x) => x.id !== f.id))
                    }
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
          <Botao
            disabled={criando || !!publicando}
            icone={
              criando ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Camera className="size-4" />
              )
            }
            onClick={() => void criarGaleria()}
          >
            {criando
              ? 'Publicando…'
              : supabaseConfigurado
                ? 'Criar e publicar galeria'
                : 'Salvar galeria local'}
          </Botao>
        </div>
      </Cartao>

      <Dica className="mb-6">
        Com o Google configurado (Client ID no .env ou nas Configurações), as
        fotos são enviadas ao Drive em "Studio Gestão /{' '}
        {clienteId ? clienteNome(banco, clienteId) : 'cliente'} /{' '}
        {titulo || 'galeria'}" e servidas por link público — leve e sem ocupar
        espaço no navegador.
      </Dica>

      <div className="mb-4 flex flex-wrap items-center gap-3 text-xs text-suave">
        <Botao
          tamanho="pequeno"
          variante="contorno"
          disabled={avaliacoes.buscando}
          onClick={() => void avaliacoes.atualizarAvaliacoes()}
        >
          Atualizar avaliações
        </Botao>
        <span>
          {avaliacoes.erro ||
            (avaliacoes.atualizadoEm
              ? `Atualizado às ${avaliacoes.atualizadoEm} · Atualização a cada 30s`
              : '')}
        </span>
      </div>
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
          {galeriasOrdenadas.map((g) => (
            <Cartao key={g.id} className="overflow-hidden p-0">
              <div className="flex gap-0.5 overflow-hidden">
                {g.fotos.slice(0, 3).map((f) => (
                  <img
                    key={f.id}
                    src={f.url}
                    alt=""
                    className="h-28 min-w-0 flex-1 object-cover"
                  />
                ))}
              </div>
              <div className="p-4">
                <b className="block truncate text-sm">{g.titulo}</b>
                <small className="text-xs text-suave">
                  {clienteNome(banco, g.clienteId)} · {g.fotos.length} fotos ·
                  criada em {dataCurta(g.criado)}
                </small>
                <p className="mt-2 text-xs text-suave">
                  {!supabaseConfigurado
                    ? 'Somente neste navegador'
                    : verificadas.has(g.id)
                      ? '✓ Publicação confirmada nesta sessão'
                      : 'Verifique a publicação antes de compartilhar.'}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <Insignia cor="vermelha">
                    <Heart className="size-3" /> {g.selecionadas.length} gostei
                  </Insignia>
                  <Insignia cor="ambar">
                    {
                      Object.values(g.feedback ?? {}).filter(
                        (v) => v === 'nao_gostei',
                      ).length
                    }{' '}
                    não gostei
                  </Insignia>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-linha pt-3">
                  <Botao
                    tamanho="pequeno"
                    variante="contorno"
                    onClick={() => setGaleriaAberta(g)}
                  >
                    Ver fotos
                  </Botao>
                  <Botao
                    tamanho="pequeno"
                    variante="contorno"
                    disabled={!!publicando || criando || !supabaseConfigurado}
                    icone={<CloudUpload className="size-3.5" />}
                    onClick={async () => {
                      if (await garantirPublicacao(g))
                        avisar(
                          'Publicação confirmada. Agora você pode abrir ou copiar o link.',
                        )
                    }}
                  >
                    {publicando === g.id
                      ? 'Publicando…'
                      : verificadas.has(g.id)
                        ? 'Verificar publicação'
                        : 'Publicar / recuperar'}
                  </Botao>
                  <Botao
                    disabled={!!publicando || criando || !supabaseConfigurado}
                    tamanho="pequeno"
                    variante="suave"
                    icone={<Copy className="size-3.5" />}
                    onClick={async () => {
                      if (!(await garantirPublicacao(g))) return
                      const ok = await copiarTexto(
                        urlPublico(`galeria/${g.id}`),
                      )
                      avisar(
                        ok
                          ? 'Link copiado! Envie ao cliente.'
                          : 'Copie pelo botão Abrir.',
                        ok ? 'sucesso' : 'erro',
                      )
                    }}
                  >
                    Copiar link
                  </Botao>
                  {verificadas.has(g.id) && (
                    <a
                      href={urlPublico(`galeria/${g.id}`)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Botao
                        tamanho="pequeno"
                        variante="fantasma"
                        icone={<ExternalLink className="size-3.5" />}
                      >
                        Abrir
                      </Botao>
                    </a>
                  )}
                  <button
                    onClick={() => setParaExcluir(g)}
                    className="ml-auto rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400"
                    title="Excluir galeria"
                  >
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
        aoAdicionar={(novas) => setFotos((atual) => [...atual, ...novas])}
        cliente={clienteId ? clienteNome(banco, clienteId) : undefined}
        subPasta={titulo ? `Galeria ${titulo}` : 'Galerias'}
        clientIdConfig={clientIdConfig}
        origemInicial={modalOrigem ?? 'fotos'}
      />

      {/* visualizador */}
      <Modal
        aberto={galeriaAberta !== null}
        aoFechar={() => setGaleriaAberta(null)}
        titulo={galeriaAberta?.titulo ?? ''}
        largura="xl"
      >
        {galeriaAberta && (
          <VisualizadorFotos
            galeria={
              banco.galerias.find((g) => g.id === galeriaAberta.id) ??
              galeriaAberta
            }
          />
        )}
      </Modal>

      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir galeria"
        texto={`Excluir "${paraExcluir?.titulo}"? O link do cliente deixa de funcionar. As fotos continuam no Drive.`}
        aoConfirmar={async () => {
          if (!paraExcluir) return
          try {
            await excluirGaleriaPublicada(paraExcluir.id)
            atualizar((b) => {
              b.galerias = b.galerias.filter((x) => x.id !== paraExcluir.id)
            })
            try {
              removerGaleriaRecuperavel(paraExcluir.id)
            } catch {
              /* manter backup */
            }
            setParaExcluir(null)
            avisar('Galeria excluída.')
          } catch (erro) {
            avisar(
              `Não foi possível excluir: ${(erro as Error).message}`,
              'erro',
            )
          }
        }}
        aoCancelar={() => setParaExcluir(null)}
      />
    </div>
  )
}

/* seletor simples de cliente (input nativo) */
function SelecaoCliente({
  clienteId,
  aoEscolher,
  clientes,
}: {
  clienteId: string
  aoEscolher: (id: string) => void
  clientes: Array<{ id: string; nome: string }>
}) {
  return (
    <select
      value={clienteId}
      onChange={(e) => aoEscolher(e.target.value)}
      className="w-full rounded-lg border border-linha bg-fundo px-3 py-2 text-sm outline-none focus:border-marca"
    >
      <option value="">Selecione...</option>
      {clientes.map((c) => (
        <option key={c.id} value={c.id}>
          {c.nome}
        </option>
      ))}
    </select>
  )
}
