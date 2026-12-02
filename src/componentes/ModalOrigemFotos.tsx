/* ============================================================
   Studio Gestão — Modal de origem das fotos
   Usado pela Entrega de fotos e pela Seleção de fotos. Quatro
   origens:
   1. Google Fotos (Picker API) → escolhe na biblioteca, baixa e
      envia ao Drive (raiz → cliente → subPasta)
   2. Pasta do Drive → importa cópias originais para a pasta do app
   3. Colar links públicos do Drive
   4. Do dispositivo → upload original ao Drive (ou compressão
      local quando o Google não está configurado)
   Todas devolvem FotoItem[] para o chamador.
   ============================================================ */
import { useEffect, useRef, useState } from 'react'
import {
  Camera, Check, Cloud, FileImage, FolderOpen, HardDrive, ImagePlus, Link2, Loader2, Plus, Search,
} from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Abas, Botao, Campo, Entrada, AreaTexto, Dica } from '@/componentes/ui'
import { redimensionarImagem } from '@/lib/arquivos'
import {
  baixarItemFotos, converterLinkDrive, enviarArquivoDrive, extrairIdArquivoDrive, extrairIdPasta,
  googleConfigurado, iniciarPickerFotos, itensEscolhidosFotos, listarFotosDrive, nomeSeguro,
  sessaoComSelecao, tokenGoogle, importarArquivoDrive,
  type ItemFotosGoogle, type SessaoPicker,
} from '@/lib/googleDrive'
import { novoId } from '@/lib/formatadores'
import type { FotoItem } from '@/lib/tipos'

type Origem = 'fotos' | 'drive' | 'links' | 'dispositivo'
export type OrigemFotos = Origem

interface Props {
  aberto: boolean
  aoFechar: () => void
  /** recebe as fotos prontas (com URL do Drive quando configurado) */
  aoAdicionar: (fotos: FotoItem[]) => void
  /** nome do cliente — vira pasta no Drive */
  cliente?: string
  /** projeto/entrega/galeria — vira subpasta no Drive */
  subPasta?: string
  /** Client ID colado nas Configurações (o .env tem prioridade) */
  clientIdConfig?: string
  /** aba que abre primeiro (ex.: 'drive' quando o botão é de pasta) */
  origemInicial?: Origem
}

export function ModalOrigemFotos({ aberto, aoFechar, aoAdicionar, cliente, subPasta, clientIdConfig, origemInicial }: Props) {
  const { avisar } = useApp()
  const driveOk = googleConfigurado(clientIdConfig)

  const [origem, setOrigem] = useState<Origem>(origemInicial ?? 'fotos')

  /* ---------- Google Fotos ---------- */
  const [sessao, setSessao] = useState<SessaoPicker | null>(null)
  const [itensFotos, setItensFotos] = useState<ItemFotosGoogle[]>([])
  const [escolhidasFotos, setEscolhidasFotos] = useState<Set<string>>(new Set())
  const [abrirPicker, setAbrirPicker] = useState(false)
  const [aguardando, setAguardando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [progresso, setProgresso] = useState('')
  const timerSessao = useRef<number | null>(null)

  const limparSessao = () => {
    if (timerSessao.current) { window.clearInterval(timerSessao.current); timerSessao.current = null }
    setSessao(null)
    setItensFotos([])
    setEscolhidasFotos(new Set())
    setAguardando(false)
    setAbrirPicker(false)
  }

  useEffect(() => () => { if (timerSessao.current) window.clearInterval(timerSessao.current) }, [])

  /* volta para a origem pedida cada vez que o modal abre */
  useEffect(() => {
    if (aberto) setOrigem(origemInicial ?? 'fotos')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto])

  const abrirSeletorFotos = async () => {
    try {
      await tokenGoogle(clientIdConfig)
      const nova = await iniciarPickerFotos()
      setSessao(nova)
      setAbrirPicker(true)
      setAguardando(true)
      window.open(nova.pickerUri, '_blank')
      /* consulta a sessão até o usuário terminar a seleção */
      timerSessao.current = window.setInterval(async () => {
        try {
          const pronta = await sessaoComSelecao(nova.id)
          if (!pronta) return
          window.clearInterval(timerSessao.current!)
          timerSessao.current = null
          const itens = await itensEscolhidosFotos(nova.id)
          setItensFotos(itens)
          setEscolhidasFotos(new Set(itens.map(i => i.id)))
          setAguardando(false)
          avisar(`${itens.length} foto(s) selecionadas no Google Fotos!`)
        } catch { /* tenta de novo no próximo ciclo */ }
      }, nova.intervaloMs)
    } catch (excecao) {
      avisar(`Google Fotos: ${(excecao as Error).message}`, 'erro')
    }
  }

  const adicionarDoGoogleFotos = async () => {
    const escolhidas = itensFotos.filter(i => escolhidasFotos.has(i.id))
    if (!escolhidas.length) return
    setEnviando(true)
    try {
      const fotos: FotoItem[] = []
      for (const [indice, item] of escolhidas.entries()) {
        const arquivo = await baixarItemFotos(item)
        const enviado = await enviarArquivoDrive(arquivo, nomeSeguro(arquivo.name), { cliente, subPasta })
        fotos.push({ id: novoId(), nome: enviado.nome, url: enviado.urlVisual, driveId: enviado.id, downloadUrl: enviado.urlDownload })
        setProgresso(`${indice + 1}/${escolhidas.length}`)
      }
      limparSessao()
      aoAdicionar(fotos)
      aoFechar()
      avisar(`${fotos.length} foto(s) do Google Fotos enviadas ao Drive!`)
    } catch (excecao) {
      avisar(`Google Fotos: ${(excecao as Error).message}`, 'erro')
    } finally {
      setEnviando(false)
      setProgresso('')
    }
  }

  /* ---------- Pasta do Drive ---------- */
  const [pastaInput, setPastaInput] = useState('')
  const [arquivosDrive, setArquivosDrive] = useState<Array<{ id: string; nome: string }>>([])
  const [escolhidasDrive, setEscolhidasDrive] = useState<Set<string>>(new Set())
  const [buscando, setBuscando] = useState(false)

  const buscarPasta = async () => {
    const id = extrairIdPasta(pastaInput)
    if (!id) { avisar('Cole o link da pasta (drive.google.com/drive/folders/...) ou o ID dela.', 'erro'); return }
    setBuscando(true)
    try {
      const encontradas = await listarFotosDrive(id)
      setArquivosDrive(encontradas)
      setEscolhidasDrive(new Set(encontradas.map(a => a.id)))
      avisar(encontradas.length ? `${encontradas.length} foto(s) na pasta.` : 'Nenhuma foto nessa pasta.')
    } catch (excecao) {
      avisar(`Drive: ${(excecao as Error).message}`, 'erro')
    } finally {
      setBuscando(false)
    }
  }

  const adicionarDaPasta = async () => {
    const escolhidas = arquivosDrive.filter(a => escolhidasDrive.has(a.id))
    if (!escolhidas.length) { avisar('Marque as fotos que quer adicionar.', 'erro'); return }
    setEnviando(true)
    try {
      const fotos: FotoItem[] = []
      for (const [indice, arquivo] of escolhidas.entries()) {
        setProgresso(`Importando original ${indice + 1}/${escolhidas.length}`)
        const copia = await importarArquivoDrive(arquivo.id, arquivo.nome, { cliente, subPasta })
        fotos.push({
          id: novoId(),
          nome: copia.nome,
          url: copia.urlVisual,
          driveId: copia.id,
          downloadUrl: copia.urlDownload,
        })
        setProgresso(`${indice + 1}/${escolhidas.length}`)
      }
      setArquivosDrive([])
      setPastaInput('')
      aoAdicionar(fotos)
      aoFechar()
      avisar(`${fotos.length} foto(s) da pasta adicionadas!`)
    } catch (excecao) {
      avisar(`Drive: ${(excecao as Error).message}`, 'erro')
    } finally {
      setEnviando(false)
      setProgresso('')
    }
  }

  /* ---------- Colar links ---------- */
  const [inputLinks, setInputLinks] = useState('')

  const adicionarLinks = () => {
    const linhas = inputLinks.split(/\n|\s+/).map(l => l.trim()).filter(l => /^https?:\/\//.test(l))
    if (!linhas.length) { avisar('Cole pelo menos um link de imagem.', 'erro'); return }
    const fotos: FotoItem[] = linhas.map((url, indice) => {
      const driveId = extrairIdArquivoDrive(url) ?? undefined
      return {
        id: novoId(),
        nome: `link-${indice + 1}.jpg`,
        url: converterLinkDrive(url),
        driveId,
        downloadUrl: driveId ? `https://drive.google.com/uc?export=download&id=${driveId}` : undefined,
      }
    })
    setInputLinks('')
    aoAdicionar(fotos)
    aoFechar()
    avisar(`${fotos.length} foto(s) adicionadas pelos links!`)
  }

  /* ---------- Dispositivo ---------- */
  const inputArquivos = useRef<HTMLInputElement>(null)

  const adicionarDoDispositivo = async (arquivos: FileList) => {
    const imagens = Array.from(arquivos).filter(a => a.type.startsWith('image/')).slice(0, 60)
    if (!imagens.length) { avisar('Selecione arquivos de imagem.', 'erro'); return }
    setEnviando(true)
    try {
      const fotos: FotoItem[] = []
      if (driveOk) {
        /* upload ORIGINAL ao Drive (sem comprimir) — mesmo padrão do Garagem SaaS */
        for (const [indice, arquivo] of imagens.entries()) {
          const enviado = await enviarArquivoDrive(arquivo, nomeSeguro(arquivo.name), { cliente, subPasta })
          fotos.push({ id: novoId(), nome: enviado.nome, url: enviado.urlVisual, driveId: enviado.id, downloadUrl: enviado.urlDownload })
          setProgresso(`${indice + 1}/${imagens.length}`)
        }
        avisar(`${fotos.length} foto(s) enviadas ao Drive!`)
      } else {
        /* sem Google configurado: comprime e guarda localmente */
        for (const arquivo of imagens) {
          const url = await redimensionarImagem(arquivo, 1400, 0.74)
          fotos.push({ id: novoId(), nome: arquivo.name, url })
        }
        avisar(`${fotos.length} foto(s) adicionadas (modo local). Conecte o Google para enviar ao Drive.`, 'info')
      }
      aoAdicionar(fotos)
      aoFechar()
    } catch (excecao) {
      avisar(`Falha ao adicionar fotos: ${(excecao as Error).message}`, 'erro')
    } finally {
      setEnviando(false)
      setProgresso('')
    }
  }

  /* ---------- rótulos do rodapé por origem ---------- */
  const acaoRodape = () => {
    if (origem === 'fotos') return void adicionarDoGoogleFotos()
    if (origem === 'drive') return void adicionarDaPasta()
    if (origem === 'links') return adicionarLinks()
  }
  const rotuloRodape =
    origem === 'fotos' ? (enviando ? `Enviando ${progresso}...` : `Adicionar ${escolhidasFotos.size} foto(s)`) :
    origem === 'drive' ? (enviando ? `Adicionando ${progresso}...` : `Adicionar ${escolhidasDrive.size} foto(s)`) :
    origem === 'links' ? 'Adicionar fotos' : ''
  const rodapDesabilitado =
    enviando ||
    (origem === 'fotos' && (escolhidasFotos.size === 0 || aguardando)) ||
    (origem === 'drive' && (escolhidasDrive.size === 0 || buscando)) ||
    origem === 'dispositivo'

  const fechar = () => {
    limparSessao()
    aoFechar()
  }

  return (
    <ModalGenerico aberto={aberto} aoFechar={fechar} enviando={enviando}>
      {/* abas de origem */}
      <Abas
        itens={[
          { id: 'fotos', rotulo: 'Google Fotos' },
          { id: 'drive', rotulo: 'Pasta do Drive' },
          { id: 'links', rotulo: 'Colar links' },
          { id: 'dispositivo', rotulo: 'Dispositivo' },
        ]}
        valor={origem}
        aoMudar={o => setOrigem(o as Origem)}
      />

      <div className="mt-4">
        {/* ---------- Google Fotos ---------- */}
        {origem === 'fotos' && (
          <div>
            {!abrirPicker && (
              <button
                onClick={() => void abrirSeletorFotos()}
                className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-linha py-8 transition hover:border-blue-400 hover:text-blue-400"
              >
                <Camera className="size-8" />
                <b className="text-sm">Abrir o seletor do Google Fotos</b>
                <span className="text-xs text-suave">Escolha as fotos direto da sua biblioteca Google</span>
              </button>
            )}

            {abrirPicker && aguardando && (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-linha bg-elevado py-8">
                <Loader2 className="size-7 animate-spin text-marca" />
                <b className="text-sm">Esperando você escolher no Google Fotos...</b>
                <p className="max-w-sm text-center text-xs text-suave">
                  Selecione as fotos na janela que abriu (guarde a URL: {sessao?.pickerUri.slice(0, 42)}...).
                  Assim que confirmar, elas aparecem aqui automaticamente.
                </p>
                <a href={sessao?.pickerUri} target="_blank" rel="noreferrer" className="text-xs font-bold text-marca hover:underline">
                  Abrir o seletor novamente
                </a>
              </div>
            )}

            {itensFotos.length > 0 && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <b className="text-sm">{itensFotos.length} foto(s) escolhidas no Google Fotos</b>
                  <button onClick={() => setEscolhidasFotos(a => a.size === itensFotos.length ? new Set() : new Set(itensFotos.map(i => i.id)))}
                    className="text-xs font-bold text-marca hover:underline">
                    {escolhidasFotos.size === itensFotos.length ? 'Desmarcar todas' : 'Marcar todas'}
                  </button>
                </div>
                <div className="grid max-h-[280px] grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
                  {itensFotos.map(item => {
                    const marcada = escolhidasFotos.has(item.id)
                    return (
                      <button
                        key={item.id}
                        onClick={() => setEscolhidasFotos(a => {
                          const n = new Set(a)
                          if (n.has(item.id)) n.delete(item.id)
                          else n.add(item.id)
                          return n
                        })}
                        className={`relative aspect-square overflow-hidden rounded-lg ${marcada ? 'ring-2 ring-marca' : 'opacity-70 hover:opacity-100'}`}
                        title={item.nome}
                      >
                        <img src={`${item.baseUrl}=w300-h300`} alt={item.nome} className="size-full object-cover" />
                        {marcada && (
                          <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-marca text-white">
                            <Check className="size-3" />
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
                <Dica className="mt-3">
                  As fotos são copiadas da sua biblioteca para o Drive ({cliente ? `${cliente}/` : ''}{subPasta || 'fotos'}) e servidas
                  por link público — o cliente não precisa de acesso ao Google Fotos.
                </Dica>
              </div>
            )}
          </div>
        )}

        {/* ---------- Pasta do Drive ---------- */}
        {origem === 'drive' && (
          <div>
            <Campo rotulo="Link ou ID da pasta" dica="No Drive: abra a pasta → Copiar link. As fotos selecionadas serão copiadas, sem compressão, para a pasta do app e as cópias ficarão públicas por link. Os originais não são alterados; as cópias ocupam espaço no Drive.">
              <div className="flex gap-2">
                <Entrada value={pastaInput} onChange={e => setPastaInput(e.target.value)} placeholder="https://drive.google.com/drive/folders/..." />
                <Botao variante="contorno" icone={buscando ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />} onClick={() => void buscarPasta()} disabled={buscando}>
                  Buscar
                </Botao>
              </div>
            </Campo>
            {arquivosDrive.length > 0 && (
              <div className="mt-3 max-h-[280px] overflow-y-auto rounded-xl border border-linha">
                {arquivosDrive.map(arquivo => {
                  const marcada = escolhidasDrive.has(arquivo.id)
                  return (
                    <label key={arquivo.id} className={`flex cursor-pointer items-center gap-2.5 border-b border-linha/60 px-3 py-2 text-sm last:border-0 ${marcada ? 'bg-marca/10' : ''}`}>
                      <input
                        type="checkbox"
                        checked={marcada}
                        onChange={() => setEscolhidasDrive(a => { const n = new Set(a); n.has(arquivo.id) ? n.delete(arquivo.id) : n.add(arquivo.id); return n })}
                        className="size-4 accent-[rgb(var(--cor-marca))]"
                      />
                      <FileImage className={`size-4 shrink-0 ${marcada ? 'text-marca' : 'text-suave'}`} />
                      <span className="min-w-0 flex-1 truncate">{arquivo.nome}</span>
                    </label>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ---------- Colar links ---------- */}
        {origem === 'links' && (
          <div>
            <p className="mb-2 text-sm text-suave">
              No Drive: selecione as fotos → <b className="text-tinta">Compartilhar</b> → <b className="text-tinta">Copiar link</b>
              (modo "Qualquer pessoa com o link") e cole um por linha.
            </p>
            <AreaTexto
              value={inputLinks}
              onChange={e => setInputLinks(e.target.value)}
              placeholder={'https://drive.google.com/file/d/.../view?usp=sharing\nhttps://drive.google.com/file/d/.../view?usp=sharing'}
              className="min-h-[130px] font-mono text-xs"
            />
          </div>
        )}

        {/* ---------- Dispositivo ---------- */}
        {origem === 'dispositivo' && (
          <div>
            <input
              ref={inputArquivos}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={e => { if (e.target.files) void adicionarDoDispositivo(e.target.files); e.target.value = '' }}
            />
            <button
              onClick={() => inputArquivos.current?.click()}
              className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-linha py-8 transition hover:border-marca hover:text-marca"
            >
              <HardDrive className="size-8" />
              <b className="text-sm">Escolher fotos do dispositivo</b>
              <span className="text-xs text-suave">
                {driveOk ? `Envia os originais ao Drive (${cliente ? `${cliente}/` : ''}${subPasta || 'fotos'})` : 'Otimizadas e guardadas localmente (Google não configurado)'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* rodapé */}
      <div className="mt-5 flex justify-end gap-2">
        <Botao variante="contorno" onClick={fechar}>Cancelar</Botao>
        {origem !== 'dispositivo' && (
          <Botao
            onClick={acaoRodape}
            disabled={rodapDesabilitado}
            icone={enviando ? <Loader2 className="size-4 animate-spin" /> : origem === 'fotos' ? <Camera className="size-4" /> : origem === 'drive' ? <FolderOpen className="size-4" /> : origem === 'links' ? <Link2 className="size-4" /> : <ImagePlus className="size-4" />}
          >
            {rotuloRodape}
          </Botao>
        )}
      </div>
    </ModalGenerico>
  )
}

/* wrapper visual do modal (usa o mesmo estilo do ui.tsx) */
import { Modal } from '@/componentes/ui'
function ModalGenerico({ aberto, aoFechar, enviando, children }: {
  aberto: boolean
  aoFechar: () => void
  enviando?: boolean
  children: React.ReactNode
}) {
  return (
    <Modal aberto={aberto} aoFechar={() => { if (!enviando) aoFechar() }} titulo="Escolher fotos" largura="lg">
      {children}
    </Modal>
  )
}

/* ícones reutilizados nos botões por origem (para o chamador) */
export { Cloud as IconeDrive, FolderOpen as IconePastaDrive, Camera as IconeGoogleFotos, Plus as IconeAdicionar }
