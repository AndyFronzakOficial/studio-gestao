/* ============================================================
   Studio Gestão — Integração Google (Drive + Fotos)
   Mesmo padrão do Garagem SaaS:
   • Client ID pelo .env (VITE_GOOGLE_CLIENT_ID) ou Configurações
   • Pasta raiz no Drive (VITE_GOOGLE_DRIVE_ROOT_FOLDER)
   • Estrutura de pastas: raiz → cliente → projeto/entrega
   • Upload resumável do arquivo ORIGINAL (sem comprimir)
   • Arquivo tornado público (qualquer pessoa com o link)
   • Exibição por thumbnail: drive.google.com/thumbnail?id=...&sz=w...
   Além disso:
   • Google Fotos (Picker API) — selecionar fotos da biblioteca
   ============================================================ */

const API_DRIVE = 'https://www.googleapis.com/drive/v3'
const API_UPLOAD = 'https://www.googleapis.com/upload/drive/v3'
const API_FOTOS = 'https://photospicker.googleapis.com/v1'
const URL_SCRIPT_GIS = 'https://accounts.google.com/gsi/client'

export const ESCOPO_DRIVE = 'https://www.googleapis.com/auth/drive.file'
/** leitura de todo o Drive — necessário para listar pastas JÁ existentes
 *  (o drive.file só enxerga arquivos criados pelo próprio app) */
export const ESCOPO_DRIVE_LEITURA = 'https://www.googleapis.com/auth/drive.readonly'
export const ESCOPO_FOTOS = 'https://www.googleapis.com/auth/photospicker.mediaitems.readonly'
export const ESCOPOS_COMPLETOS = `${ESCOPO_DRIVE} ${ESCOPO_DRIVE_LEITURA} ${ESCOPO_FOTOS}`

let accessToken = ''

/* ---------- configuração (env primeiro, igual ao Garagem SaaS) ---------- */
export function clientIdDoAmbiente(): string {
  return import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
}

export function pastaRaizDoAmbiente(): string {
  return import.meta.env.VITE_GOOGLE_DRIVE_ROOT_FOLDER || 'Studio Gestão'
}

/** true se há Client ID no .env ou colado nas Configurações */
export function googleConfigurado(clientIdConfig?: string): boolean {
  return Boolean(clientIdDoAmbiente() || clientIdConfig?.trim())
}

/* ---------- tipos mínimos do Google Identity Services ---------- */
interface RespostaToken {
  access_token?: string
  error?: string
  error_description?: string
}
interface ConfigClienteToken {
  client_id: string
  scope: string
  callback: (resposta: RespostaToken) => void
  error_callback?: (erro: { type?: string; message?: string }) => void
}
interface ClienteToken {
  requestAccessToken: () => void
}

declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient: (config: ConfigClienteToken) => ClienteToken
        }
      }
    }
  }
}

function carregarScriptGis(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  return new Promise((resolver, rejeitar) => {
    const existente = document.querySelector('script[src="' + URL_SCRIPT_GIS + '"]')
    if (existente) {
      existente.addEventListener('load', () => resolver(), { once: true })
      existente.addEventListener('error', () => rejeitar(new Error('Erro ao carregar Google Identity Services.')), { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = URL_SCRIPT_GIS
    script.async = true
    script.defer = true
    script.onload = () => resolver()
    script.onerror = () => rejeitar(new Error('Erro ao carregar Google Identity Services.'))
    document.head.appendChild(script)
  })
}

/* ---------- conexão ---------- */
export async function conectarGoogle(
  escopo: string = ESCOPOS_COMPLETOS,
  clientIdConfig?: string,
): Promise<string> {
  const id = clientIdDoAmbiente() || clientIdConfig?.trim()
  if (!id) {
    throw new Error('Configure VITE_GOOGLE_CLIENT_ID no .env (ou cole o Client ID em Configurações → Integrações).')
  }
  await carregarScriptGis()
  return new Promise((resolver, rejeitar) => {
    const cliente = window.google!.accounts.oauth2.initTokenClient({
      client_id: id,
      scope: escopo,
      callback: resposta => {
        if (resposta?.error || !resposta?.access_token) {
          rejeitar(new Error(resposta?.error_description || resposta?.error || 'Não foi possível autorizar o Google.'))
          return
        }
        accessToken = resposta.access_token!
        resolver(accessToken)
      },
      error_callback: erro => {
        rejeitar(new Error(erro?.message ?? 'Popup bloqueado ou janela fechada.'))
      },
    })
    cliente.requestAccessToken()
  })
}

/** devolve o token em memória ou abre a autorização */
export async function tokenGoogle(clientIdConfig?: string, escopo: string = ESCOPOS_COMPLETOS): Promise<string> {
  return accessToken || (await conectarGoogle(escopo, clientIdConfig))
}

export function desconectarGoogle(): void {
  accessToken = ''
}

/* ---------- requisição autenticada (padrão driveFetch) ---------- */
async function requisicaoGoogle(url: string, opcoes: RequestInit = {}): Promise<Response> {
  const resposta = await fetch(url, {
    ...opcoes,
    headers: {
      ...(opcoes.headers || {}),
      Authorization: `Bearer ${accessToken}`,
    },
  })
  if (!resposta.ok) {
    const texto = await resposta.text().catch(() => '')
    throw new Error(`Google (${resposta.status}): ${texto || resposta.statusText}`)
  }
  return resposta
}

/* ---------- pastas (raiz → cliente → projeto) ---------- */
async function procurarPasta(nome: string, pastaPai?: string): Promise<string | null> {
  const segura = nome.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
  const pai = pastaPai ? ` and '${pastaPai}' in parents` : ''
  const consulta =
    `name='${segura}' and mimeType='application/vnd.google-apps.folder' and trashed=false${pai}`
  const resposta = await requisicaoGoogle(
    `${API_DRIVE}/files?q=${encodeURIComponent(consulta)}&fields=files(id,name)&pageSize=100`,
  )
  const dados = await resposta.json()
  return dados.files?.[0]?.id ?? null
}

async function criarPasta(nome: string, pastaPai?: string): Promise<string> {
  const corpo: Record<string, unknown> = {
    name: nome,
    mimeType: 'application/vnd.google-apps.folder',
  }
  if (pastaPai) corpo.parents = [pastaPai]
  const resposta = await requisicaoGoogle(`${API_DRIVE}/files?fields=id,name`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(corpo),
  })
  const dados = await resposta.json()
  if (!dados.id) throw new Error('O Google Drive não retornou o ID da pasta.')
  return dados.id as string
}

/** procura a pasta pelo nome (ou cria) e devolve o id */
export async function garantirPasta(nome: string, pastaPai?: string): Promise<string> {
  return (await procurarPasta(nome, pastaPai)) ?? (await criarPasta(nome, pastaPai))
}

/** torna o arquivo visível para "qualquer pessoa com o link" */
export async function tornarPublico(fileId: string): Promise<void> {
  await requisicaoGoogle(`${API_DRIVE}/files/${encodeURIComponent(fileId)}/permissions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'reader', type: 'anyone' }),
  })
}

/* ---------- upload resumável (arquivo original, sem comprimir) ---------- */
export interface ResultadoUpload {
  id: string
  nome: string
  /** URL de exibição (thumbnail pública) */
  urlVisual: string
  /** URL de download direto */
  urlDownload: string
  /** id da pasta onde o arquivo caiu */
  pastaId: string
}

export async function enviarArquivoDrive(
  arquivo: File | Blob,
  nomeArquivo: string,
  opcoes?: { cliente?: string; subPasta?: string },
): Promise<ResultadoUpload> {
  if (!arquivo) throw new Error('Nenhuma imagem foi selecionada.')

  await tokenGoogle()

  /* estrutura: raiz → cliente → projeto/entrega */
  const raiz = await garantirPasta(pastaRaizDoAmbiente())
  const pastaCliente = opcoes?.cliente ? await garantirPasta(opcoes.cliente, raiz) : raiz
  const destino = opcoes?.subPasta ? await garantirPasta(opcoes.subPasta, pastaCliente) : pastaCliente

  const tipo = (arquivo as File).type || 'image/jpeg'
  const metadados = {
    name: nomeArquivo,
    parents: [destino],
    mimeType: tipo,
  }

  const inicio = await requisicaoGoogle(
    `${API_UPLOAD}/files?uploadType=resumable&fields=id,name,webViewLink,webContentLink`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': tipo,
        'X-Upload-Content-Length': String(arquivo.size),
      },
      body: JSON.stringify(metadados),
    },
  )

  const urlUpload = inicio.headers.get('Location')
  if (!urlUpload) throw new Error('Google Drive não retornou a URL de upload.')

  const envio = await fetch(urlUpload, {
    method: 'PUT',
    headers: { 'Content-Type': tipo },
    body: arquivo,
  })
  if (!envio.ok) {
    throw new Error(`Falha no upload (${envio.status}): ${await envio.text().catch(() => envio.statusText)}`)
  }

  const dados = await envio.json()
  if (!dados.id) throw new Error('O upload terminou, mas o Google Drive não retornou o ID.')

  // só devolve a URL depois de confirmar o compartilhamento
  await tornarPublico(dados.id)

  return {
    id: dados.id as string,
    nome: (dados.name as string) || nomeArquivo,
    urlVisual: urlThumbnailDrive(dados.id, 1600),
    urlDownload: `https://drive.google.com/uc?export=download&id=${dados.id}`,
    pastaId: destino,
  }
}

/** Importa o original por leitura e cria uma cópia gerenciada pelo app.
 * Não altera permissões do arquivo de origem. Exige permissão para download.
 * A cópia é compartilhada para a página pública, como os demais uploads.
 */
export async function importarArquivoDrive(
  arquivoId: string,
  nomeArquivo: string,
  opcoes?: { cliente?: string; subPasta?: string },
): Promise<ResultadoUpload> {
  await tokenGoogle()
  const resposta = await requisicaoGoogle(
    `${API_DRIVE}/files/${encodeURIComponent(arquivoId)}?alt=media&supportsAllDrives=true`,
  )
  const original = await resposta.blob()
  return enviarArquivoDrive(original, nomeArquivo, opcoes)
}

/* ---------- URL pública de exibição ---------- */
export function urlThumbnailDrive(fileId: string, tamanho = 1200): string {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w${tamanho}`
}

/** converte link de compartilhamento do Drive em link direto de imagem */
export function converterLinkDrive(url: string): string {
  const padrao = url.match(/drive\.google\.com\/file\/d\/([^/]+)/)
    ?? url.match(/drive\.google\.com\/open\?id=([^&]+)/)
    ?? url.match(/drive\.google\.com\/uc\?(?:export=view&)?id=([^&]+)/)
  const id = padrao?.[1]
  return id ? urlThumbnailDrive(id, 1600) : url
}

/** extrai o id de arquivo de um link do Drive (ou null) */
export function extrairIdArquivoDrive(url: string): string | null {
  return url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?[^#]*id=)([A-Za-z0-9_-]{20,})/)?.[1] ?? null
}

/** aceita link da pasta (drive.google.com/drive/folders/...) ou o ID cru */
export function extrairIdPasta(texto: string): string | null {
  const t = texto.trim()
  const porLink = t.match(/folders\/([A-Za-z0-9_-]{10,})/) ?? t.match(/[?&]id=([A-Za-z0-9_-]{10,})/)
  if (porLink) return porLink[1]
  if (/^[A-Za-z0-9_-]{20,}$/.test(t)) return t
  return null
}

/* ---------- listar fotos de uma pasta do Drive ---------- */
export interface ArquivoDrive {
  id: string
  nome: string
}

export async function listarFotosDrive(pastaId: string): Promise<ArquivoDrive[]> {
  await tokenGoogle()
  const consulta = encodeURIComponent(
    `'${pastaId}' in parents and mimeType contains 'image/' and trashed=false`,
  )
  const resposta = await requisicaoGoogle(
    `${API_DRIVE}/files?q=${consulta}&fields=files(id,name)&pageSize=200&orderBy=name_natural`,
  )
  const dados = await resposta.json()
  return (dados.files ?? []).map((arquivo: { id: string; name: string }) => ({
    id: arquivo.id,
    nome: arquivo.name,
  }))
}

/* ---------- Google Fotos — Picker API ---------- */
export interface ItemFotosGoogle {
  id: string
  baseUrl: string
  nome: string
  mimeType: string
}

export interface SessaoPicker {
  id: string
  /** URL que abre o seletor oficial do Google Fotos */
  pickerUri: string
  /** intervalo sugerido de consulta (ms) */
  intervaloMs: number
}

/** cria a sessão do seletor e devolve o link para o usuário escolher as fotos */
export async function iniciarPickerFotos(): Promise<SessaoPicker> {
  await tokenGoogle()
  const resposta = await requisicaoGoogle(`${API_FOTOS}/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  })
  const dados = await resposta.json()
  const intervaloTexto: string | undefined = dados?.pollingConfig?.pollInterval
  const segundos = intervaloTexto ? Number(intervaloTexto.replace(/\D/g, '')) || 5 : 5
  return {
    id: dados.id,
    pickerUri: dados.pickerUri,
    intervaloMs: segundos * 1000,
  }
}

/** true quando o usuário terminou de selecionar no Google Fotos */
export async function sessaoComSelecao(sessaoId: string): Promise<boolean> {
  const resposta = await requisicaoGoogle(`${API_FOTOS}/sessions/${encodeURIComponent(sessaoId)}`)
  const dados = await resposta.json()
  return dados?.mediaItemsSet === true
}

/** lista os itens que o usuário escolheu no seletor */
export async function itensEscolhidosFotos(sessaoId: string): Promise<ItemFotosGoogle[]> {
  const itens: ItemFotosGoogle[] = []
  let tokenPagina = ''
  do {
    const parametros = new URLSearchParams({ sessionId: sessaoId, pageSize: '50' })
    if (tokenPagina) parametros.set('pageToken', tokenPagina)
    const resposta = await requisicaoGoogle(`${API_FOTOS}/mediaItems?${parametros.toString()}`)
    const dados = await resposta.json()
    for (const item of dados?.mediaItems ?? []) {
      itens.push({
        id: item.id,
        baseUrl: item.baseUrl,
        nome: item.filename || 'foto.jpg',
        mimeType: item.mimeType || 'image/jpeg',
      })
    }
    tokenPagina = dados?.nextPageToken ?? ''
  } while (tokenPagina)
  return itens
}

/** baixa os bytes originais da foto escolhida no Google Fotos */
export async function baixarItemFotos(item: ItemFotosGoogle): Promise<File> {
  const resposta = await requisicaoGoogle(`${item.baseUrl}=d`)
  const blob = await resposta.blob()
  return new File([blob], item.nome, { type: item.mimeType || 'image/jpeg' })
}

/* ---------- util ---------- */
export function dataUrlParaBlob(dataUrl: string): Blob {
  const [cabecalho, base64] = dataUrl.split(',')
  const tipo = cabecalho.match(/data:(.*?);/)?.[1] ?? 'image/jpeg'
  const bytes = atob(base64)
  const matriz = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) matriz[i] = bytes.charCodeAt(i)
  return new Blob([matriz], { type: tipo })
}

/** nome de arquivo seguro (padrão safeFileName do Garagem SaaS) */
export function nomeSeguro(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .toLowerCase() || 'foto.jpg'
}
