/* ============================================================
   Studio Gestão — Contexto global do aplicativo
   Guarda o Banco de dados, salva automaticamente (localStorage)
   e sincroniza com o Supabase quando configurado. Também cuida
   do tema, dos avisos (toasts) e do estado do menu mobile.
   ============================================================ */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'
import { criarSemente } from '@/lib/semente'
import { supabase, supabaseConfigurado } from '@/lib/supabase'
import { carregarDoSupabase, enviarParaSupabase } from '@/lib/sincronizacao'
import { mesAtual, novoId } from '@/lib/formatadores'
import type { Banco } from '@/lib/tipos'
import { resguardarGaleriasLocais } from '@/lib/recuperacaoGalerias'

const CHAVE_STORAGE = 'studio-gestao:v1'
const CHAVE_SYNC = 'studio-gestao:ult-sync'

export type TipoAviso = 'sucesso' | 'erro' | 'info'
interface Aviso { id: string; texto: string; tipo: TipoAviso }

interface ContextoProps {
  banco: Banco
  carregando: boolean
  /** modifica o banco de forma imutável: atualizar(b => { b.clientes.push(...) }) */
  atualizar: (fn: (rascunho: Banco) => void) => void
  avisar: (texto: string, tipo?: TipoAviso) => void
  alternarTema: () => void
  /** mês de referência usado por Financeiro/Calendário ('YYYY-MM') */
  mesRef: string
  setMesRef: (mk: string) => void
  menuMobile: boolean
  alternarMenuMobile: (aberto: boolean) => void
  supabaseAtivo: boolean
  sincronizando: boolean
  sincronizarAgora: () => Promise<void>
  ultimaSync: string | null
}

const Contexto = createContext<ContextoProps | null>(null)

/** hook de acesso ao contexto */
export function useApp(): ContextoProps {
  const ctx = useContext(Contexto)
  if (!ctx) throw new Error('useApp precisa estar dentro do <ProvedorApp>')
  return ctx
}

export function ProvedorApp({ children }: { children: ReactNode }) {
  const [banco, setBanco] = useState<Banco>(() => {
    try {
      const bruto = localStorage.getItem(CHAVE_STORAGE)
      if (bruto) return JSON.parse(bruto) as Banco
    } catch { /* ignore e use a semente */ }
    return criarSemente()
  })
  const [carregando, setCarregando] = useState(supabaseConfigurado)
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const [mesRef, setMesRef] = useState(mesAtual())
  const [menuMobile, setMenuMobile] = useState(false)
  const [sincronizando, setSincronizando] = useState(false)
  const [ultimaSync, setUltimaSync] = useState<string | null>(() => localStorage.getItem(CHAVE_SYNC))
  const primeiroCarregamento = useRef(true)

  /* ---------- avisos (toasts) ---------- */
  const avisar = useCallback((texto: string, tipo: TipoAviso = 'sucesso') => {
    const aviso: Aviso = { id: novoId(), texto, tipo }
    setAvisos(atual => [...atual, aviso])
    window.setTimeout(() => setAvisos(atual => atual.filter(a => a.id !== aviso.id)), 3600)
  }, [])

  /* ---------- modificação do banco ---------- */
  const atualizar = useCallback((fn: (rascunho: Banco) => void) => {
    setBanco(anterior => {
      const rascunho = structuredClone(anterior)
      fn(rascunho)
      return rascunho
    })
  }, [])

  /* Carrega o painel após obter sessão, inclusive quando o login acontece
   * depois da montagem do provedor. Público usa sua consulta específica. */
  useEffect(() => {
    if (!supabase) return
    let ativo = true
    const carregar = async () => {
      if (window.location.pathname.startsWith('/publico/galeria/')) { setCarregando(false); return }
      const publico = window.location.pathname.startsWith('/publico/')
      const { data } = await supabase!.auth.getSession()
      if (!data.session && !publico) { if (ativo) setCarregando(false); return }
      if (ativo) setCarregando(true)
      try {
        const remoto = await carregarDoSupabase()
        if (ativo && remoto && (publico || (remoto.configuracoes && remoto.listas))) {
          // Copia as galerias pendentes ANTES de substituir o cache pelo remoto.
          // O backup é feito fora do updater React (que precisa ser puro).
          const brutoLocal = localStorage.getItem(CHAVE_STORAGE)
          if (!publico && brutoLocal) resguardarGaleriasLocais(JSON.parse(brutoLocal) as Banco, remoto)
          setBanco(anterior => ({ ...remoto, configuracoes: remoto.configuracoes ?? anterior.configuracoes, listas: remoto.listas ?? anterior.listas }))
          primeiroCarregamento.current = true
        }
      } catch (erro) { console.warn('Não consegui carregar do Supabase:', erro) }
      finally { if (ativo) setCarregando(false) }
    }
    void carregar()
    const { data: listener } = supabase.auth.onAuthStateChange(evento => {
      if (evento === 'SIGNED_IN') window.setTimeout(() => { if (ativo) void carregar() }, 0)
    })
    return () => { ativo = false; listener.subscription.unsubscribe() }
  }, [])

  /* ---------- persistência local (com debounce) ---------- */
  useEffect(() => {
    if (primeiroCarregamento.current) {
      primeiroCarregamento.current = false
      return
    }
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(CHAVE_STORAGE, JSON.stringify(banco))
      } catch {
        avisar('Armazenamento local cheio. Conecte o Supabase ou limpe fotos antigas.', 'erro')
      }
    }, 400)
    return () => window.clearTimeout(t)
  }, [banco, avisar])

  /* ---------- sincronização automática com o Supabase ---------- */
  useEffect(() => {
    if (!supabaseConfigurado || carregando || primeiroCarregamento.current) return
    const t = window.setTimeout(() => {
      enviarParaSupabase(banco)
        .then(() => {
          const agora = new Date().toISOString()
          localStorage.setItem(CHAVE_SYNC, agora)
          setUltimaSync(agora)
        })
        .catch((erro: Error) => console.warn('Falha ao sincronizar:', erro.message))
    }, 5000)
    return () => window.clearTimeout(t)
  }, [banco, carregando])

  /* ---------- sincronização manual ---------- */
  const sincronizarAgora = useCallback(async () => {
    if (!supabaseConfigurado) {
      avisar('Configure o Supabase em Configurações primeiro.', 'erro')
      return
    }
    setSincronizando(true)
    try {
      await enviarParaSupabase(banco)
      const agora = new Date().toISOString()
      localStorage.setItem(CHAVE_SYNC, agora)
      setUltimaSync(agora)
      avisar('Dados sincronizados com o Supabase!')
    } catch (erro) {
      avisar(`Falha na sincronização: ${(erro as Error).message}`, 'erro')
    } finally {
      setSincronizando(false)
    }
  }, [banco, avisar])

  /* ---------- tema ---------- */
  useEffect(() => {
    document.documentElement.classList.toggle('claro', banco.configuracoes.tema === 'claro')
  }, [banco.configuracoes.tema])

  const alternarTema = useCallback(() => {
    atualizar(b => {
      b.configuracoes.tema = b.configuracoes.tema === 'escuro' ? 'claro' : 'escuro'
    })
  }, [atualizar])

  const valor: ContextoProps = {
    banco,
    carregando,
    atualizar,
    avisar,
    alternarTema,
    mesRef,
    setMesRef,
    menuMobile,
    alternarMenuMobile: setMenuMobile,
    supabaseAtivo: supabaseConfigurado,
    sincronizando,
    sincronizarAgora,
    ultimaSync,
  }

  return (
    <Contexto.Provider value={valor}>
      {children}
      {/* avisos flutuantes */}
      <div className="fixed bottom-4 right-4 z-[500] flex flex-col gap-2">
        {avisos.map(a => (
          <div
            key={a.id}
            className="flex items-center gap-2 rounded-xl border border-linha bg-painel px-4 py-3 text-sm font-semibold shadow-2xl"
          >
            {a.tipo === 'sucesso' && <CheckCircle2 className="size-4 text-emerald-400" />}
            {a.tipo === 'erro' && <XCircle className="size-4 text-red-400" />}
            {a.tipo === 'info' && <Info className="size-4 text-blue-400" />}
            <span className="max-w-[320px]">{a.texto}</span>
          </div>
        ))}
      </div>
    </Contexto.Provider>
  )
}
