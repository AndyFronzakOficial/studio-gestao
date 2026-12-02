/* ============================================================
   Studio Gestão — Configurações
   Meta, logo, nome da agência, integrações (Google Agenda,
   Google Drive, Olhares Pay), tema, backup e Supabase.
   ============================================================ */
import { useRef, useState } from 'react'
import {
  Building2, Cloud, Database, Download, Image as ImageIcon, RefreshCw, Target, Upload, Wallet,
} from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada, Dica, Insignia, Interruptor } from '@/componentes/ui'
import { baixarArquivo, redimensionarImagem } from '@/lib/arquivos'
import {
  clientIdDoAmbiente, conectarGoogle, desconectarGoogle, googleConfigurado, pastaRaizDoAmbiente,
} from '@/lib/googleDrive'
import { dataCurta, moeda } from '@/lib/formatadores'
import { criarDadosExemplo } from '@/lib/semente'
import type { Banco } from '@/lib/tipos'

export function Configuracoes() {
  const { banco, atualizar, avisar, supabaseAtivo, sincronizarAgora, sincronizando, ultimaSync, alternarTema } = useApp()
  const inputLogo = useRef<HTMLInputElement>(null)
  const inputBackup = useRef<HTMLInputElement>(null)

  const cfg = banco.configuracoes

  const carregarLogo = async (arquivo: File) => {
    const logo = await redimensionarImagem(arquivo, 300, 0.85)
    atualizar(b => { b.configuracoes.logo = logo })
    avisar('Logo atualizada!')
  }

  const exportarBackup = () => {
    baixarArquivo('studio-gestao-backup.json', JSON.stringify(banco, null, 2), 'application/json')
    avisar('Backup exportado!')
  }

  const importarBackup = async (arquivo: File) => {
    try {
      const texto = await arquivo.text()
      const dados = JSON.parse(texto) as Banco
      if (!dados.clientes || !dados.configuracoes) throw new Error('formato inválido')
      atualizar(b => {
        Object.assign(b, dados)
      })
      avisar('Backup restaurado!')
    } catch (erro) {
      avisar(`Não consegui importar: ${(erro as Error).message}`, 'erro')
    }
  }

  /** carrega a demonstração "Studio Aurora" (dados de exemplo) */
  const carregarDemo = () => {
    atualizar(b => { Object.assign(b, criarDadosExemplo()) })
    avisar('Dados de exemplo carregados! Explore o sistema e depois use "Começar do zero".')
  }

  /* ---------- conexão real com o Google (Drive + Fotos) ---------- */
  const [conectandoDrive, setConectandoDrive] = useState(false)

  const clientIdAmbiente = clientIdDoAmbiente() // vem do .env (VITE_GOOGLE_CLIENT_ID)
  const pastaRaiz = pastaRaizDoAmbiente()       // vem do .env (VITE_GOOGLE_DRIVE_ROOT_FOLDER)
  const googleOk = googleConfigurado(cfg.googleDriveClientId) // .env OU colado aqui

  const conectarDriveConta = async () => {
    const clientId = clientIdAmbiente || cfg.googleDriveClientId.trim()
    if (!clientId) { avisar('Cole o Client ID do Google primeiro (passo a passo no README).', 'erro'); return }
    setConectandoDrive(true)
    try {
      await conectarGoogle(cfg.googleDriveClientId)
      atualizar(b => { b.configuracoes.googleDrive = true })
      avisar('Google conectado! Fotos do Google Fotos, Drive e envios liberados.')
    } catch (erro) {
      atualizar(b => { b.configuracoes.googleDrive = false })
      avisar(`Não consegui conectar: ${(erro as Error).message}`, 'erro')
    } finally {
      setConectandoDrive(false)
    }
  }

  const desconectarDriveConta = async () => {
    desconectarGoogle()
    atualizar(b => { b.configuracoes.googleDrive = false })
    avisar('Conta Google desconectada.', 'info')
  }

  /** apaga TODOS os cadastros e mantém apenas configurações + listas — modo produção */
  const comecarDoZero = () => {
    atualizar(b => {
      b.clientes = []
      b.projetos = []
      b.compromissos = []
      b.transacoes = []
      b.aReceber = []
      b.aPagar = []
      b.fixas = []
      b.contratos = []
      b.catalogo = []
      b.galerias = []
      b.entregas = []
      b.configuracoes.primeirosPassosDispensado = false
    })
    avisar('Tudo limpo! Agora é só cadastrar seus dados de verdade.')
  }

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight md:text-2xl">Configurações</h1>
        <p className="mt-0.5 text-sm text-suave">Estúdio, metas, integrações e dados.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* ---------- estúdio ---------- */}
        <Cartao className="p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-marca/15 text-marca"><Building2 className="size-5" /></span>
            <b>Estúdio</b>
          </div>
          <div className="grid grid-cols-1 gap-3">
            <Campo rotulo="Nome da agência">
              <Entrada value={cfg.nomeAgencia} onChange={e => atualizar(b => { b.configuracoes.nomeAgencia = e.target.value })} />
            </Campo>
            <Campo rotulo="Logo" dica="Aparece no menu e nas páginas públicas.">
              <input ref={inputLogo} type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) void carregarLogo(f) }} />
              <button
                onClick={() => inputLogo.current?.click()}
                className="flex items-center gap-3 rounded-xl border-2 border-dashed border-linha p-3 transition hover:border-marca"
              >
                {cfg.logo ? (
                  <img src={cfg.logo} alt="Logo" className="size-12 rounded-xl object-cover" />
                ) : (
                  <span className="flex size-12 items-center justify-center rounded-xl bg-elevado text-suave"><ImageIcon className="size-5" /></span>
                )}
                <span className="text-sm font-semibold text-suave">Enviar logo</span>
              </button>
            </Campo>
            <Campo rotulo="Tema">
              <div className="flex gap-2">
                <Botao variante={cfg.tema === 'escuro' ? 'primario' : 'contorno'} tamanho="pequeno" onClick={() => { if (cfg.tema !== 'escuro') alternarTema() }}>
                  Escuro
                </Botao>
                <Botao variante={cfg.tema === 'claro' ? 'primario' : 'contorno'} tamanho="pequeno" onClick={() => { if (cfg.tema !== 'claro') alternarTema() }}>
                  Claro
                </Botao>
              </div>
            </Campo>
          </div>
        </Cartao>

        {/* ---------- metas ---------- */}
        <Cartao className="p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400"><Target className="size-5" /></span>
            <b>Metas</b>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo rotulo="Meta mensal (R$)" dica="Acompanhada no Dashboard e no Financeiro.">
              <Entrada type="number" min={0} step="100" value={cfg.metaMensal || ''} onChange={e => atualizar(b => { b.configuracoes.metaMensal = Number(e.target.value) || 0 })} />
            </Campo>
            <Campo rotulo="Saldo inicial (R$)" dica="Base das Projeções de fluxo de caixa.">
              <Entrada type="number" min={0} step="100" value={cfg.saldoInicial || ''} onChange={e => atualizar(b => { b.configuracoes.saldoInicial = Number(e.target.value) || 0 })} />
            </Campo>
          </div>
          <p className="mt-3 text-xs text-suave">
            Meta atual: <b className="text-tinta">{moeda(cfg.metaMensal)}</b> · Saldo inicial: <b className="text-tinta">{moeda(cfg.saldoInicial)}</b>
          </p>
        </Cartao>

        {/* ---------- pagamentos ---------- */}
        <Cartao className="p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400"><Wallet className="size-5" /></span>
            <b>Pagamentos</b>
          </div>
          <div className="mb-3 flex items-center justify-between rounded-xl border border-linha bg-elevado px-3 py-3">
            <div>
              <b className="text-sm">Olhares Pay</b>
              <p className="text-xs text-suave">Confirmação automática do sinal quando o Pix cai.</p>
            </div>
            <Interruptor valor={cfg.olharesPay} aoMudar={v => atualizar(b => { b.configuracoes.olharesPay = v })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo rotulo="Tipo da chave Pix">
              <Entrada value={cfg.pix.tipo} onChange={e => atualizar(b => { b.configuracoes.pix.tipo = e.target.value })} />
            </Campo>
            <Campo rotulo="Chave Pix">
              <Entrada value={cfg.pix.chave} onChange={e => atualizar(b => { b.configuracoes.pix.chave = e.target.value })} />
            </Campo>
            <Campo rotulo="Nome do recebedor">
              <Entrada value={cfg.pix.nome} onChange={e => atualizar(b => { b.configuracoes.pix.nome = e.target.value })} />
            </Campo>
            <Campo rotulo="Cidade">
              <Entrada value={cfg.pix.cidade} onChange={e => atualizar(b => { b.configuracoes.pix.cidade = e.target.value })} />
            </Campo>
          </div>
        </Cartao>

        {/* ---------- integrações ---------- */}
        <Cartao className="p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400"><Cloud className="size-5" /></span>
            <b>Integrações</b>
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between rounded-xl border border-linha bg-elevado px-3 py-3">
              <div>
                <b className="text-sm">Google Agenda</b>
                <p className="text-xs text-suave">Exportação .ics pronta; conexão OAuth direta é o próximo passo (ver README).</p>
              </div>
              <Interruptor valor={cfg.googleAgenda} aoMudar={v => atualizar(b => { b.configuracoes.googleAgenda = v })} />
            </div>

            {/* Google — integração real: Drive + Google Fotos (padrão Garagem SaaS) */}
            <div className="rounded-xl border border-linha bg-elevado px-3 py-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <b className="text-sm">Google Drive + Google Fotos</b>
                  <p className="text-xs text-suave">
                    Escolher fotos do Google Fotos, buscar pastas do Drive e enviar originais — pastas
                    <b className="text-tinta"> {pastaRaiz} → cliente → entrega</b>.
                  </p>
                </div>
                <Interruptor
                  valor={cfg.googleDrive}
                  aoMudar={v => {
                    if (v) { void conectarDriveConta() }
                    else { void desconectarDriveConta() }
                  }}
                />
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2">
                <Campo
                  rotulo="Client ID do Google (OAuth)"
                  dica={clientIdAmbiente
                    ? undefined
                    : 'Opcional se já estiver no .env (VITE_GOOGLE_CLIENT_ID).'}
                >
                  <Entrada
                    value={cfg.googleDriveClientId}
                    onChange={e => atualizar(b => { b.configuracoes.googleDriveClientId = e.target.value })}
                    placeholder={clientIdAmbiente ?? '1234567890-abcdef.apps.googleusercontent.com'}
                  />
                </Campo>
                <div className="flex flex-wrap items-center gap-2">
                  <Botao
                    tamanho="pequeno"
                    variante={googleOk ? 'contorno' : 'primario'}
                    icone={<RefreshCw className={`size-3.5 ${conectandoDrive ? 'animate-spin' : ''}`} />}
                    disabled={conectandoDrive}
                    onClick={() => void conectarDriveConta()}
                  >
                    {conectandoDrive ? 'Conectando...' : googleOk ? 'Reconectar conta' : 'Conectar conta Google'}
                  </Botao>
                  {googleOk && (
                    <Botao tamanho="pequeno" variante="fantasma" onClick={() => void desconectarDriveConta()}>
                      Desconectar
                    </Botao>
                  )}
                  {googleOk
                    ? <Insignia cor="verde">✓ conectado</Insignia>
                    : <Insignia cor="cinza">desconectado</Insignia>}
                  {clientIdAmbiente && <Insignia cor="azul">Client ID do .env</Insignia>}
                </div>
                <Dica>
                  Passo a passo no README (5 min): Google Cloud Console → habilitar <b>Drive API</b>, <b>Picker API</b> →
                  criar Client ID OAuth (origens: localhost:5173 e o domínio na Vercel) → colar no .env
                  (<code>VITE_GOOGLE_CLIENT_ID</code>) ou aqui. O token fica só na memória (dura ~1h) e reconecta com 1 clique.
                  O Google vai pedir 3 permissões: criar arquivos, <b>ver arquivos do Drive</b> (para listar pastas suas) e
                  ler a seleção do Google Fotos.
                </Dica>
              </div>
            </div>

            <Dica>
              As exportações .ics funcionam já com o Google Agenda: Calendário → menu de 3 pontos → "Sincronizar com Google".
            </Dica>
          </div>
        </Cartao>

        {/* ---------- dados ---------- */}
        <Cartao className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400"><Database className="size-5" /></span>
            <b>Dados e sincronização</b>
          </div>

          {/* Supabase */}
          <div className="mb-4 rounded-xl border border-linha bg-elevado p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <b className="text-sm">Supabase</b>
                <p className="text-xs text-suave">
                  {supabaseAtivo
                    ? `Conectado. Sincronização automática ativa${ultimaSync ? ` · última às ${dataCurta(ultimaSync.slice(0, 10))}` : ''}.`
                    : 'Não configurado: o app roda em modo local (navegador). Copie o .env.example, preencha as chaves do Supabase e rode o SQL de supabase/esquema.sql.'}
                </p>
              </div>
              <Botao
                variante={supabaseAtivo ? 'primario' : 'contorno'}
                icone={<RefreshCw className={`size-4 ${sincronizando ? 'animate-spin' : ''}`} />}
                disabled={sincronizando}
                onClick={() => void sincronizarAgora()}
              >
                {sincronizando ? 'Sincronizando...' : 'Sincronizar agora'}
              </Botao>
            </div>
          </div>

          {/* backup */}
          <div className="flex flex-wrap gap-2">
            <Botao variante="contorno" icone={<Download className="size-4" />} onClick={exportarBackup}>Exportar backup (JSON)</Botao>
            <Botao
              variante="contorno"
              icone={<Upload className="size-4" />}
              onClick={() => inputBackup.current?.click()}
            >
              Importar backup
            </Botao>
            <Botao
              variante="suave"
              onClick={() => {
                if (window.confirm('Apagar TODOS os cadastros (clientes, projetos, financeiro, contratos...) e começar do zero? As configurações são mantidas.')) comecarDoZero()
              }}
            >
              Começar do zero (produção)
            </Botao>
            <Botao
              variante="perigo"
              icone={<RefreshCw className="size-4" />}
              onClick={() => {
                if (window.confirm('Carregar a demonstração "Studio Aurora"? Tudo que você cadastrou será substituído pelos dados de exemplo.')) carregarDemo()
              }}
            >
              Carregar dados de exemplo (demo)
            </Botao>
          </div>
        </Cartao>
      </div>
    </div>
  )
}
