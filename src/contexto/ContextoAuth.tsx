/* ============================================================
   Studio Gestão — Autenticação
   • Com Supabase configurado: autenticação real por e-mail/senha
     (Supabase Auth — mesmo padrão do Garagem SaaS).
   • Sem Supabase: acesso local (cria e-mail/senha no primeiro uso,
     guardados com hash SHA-256 no navegador — só para demo).
   ============================================================ */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase, supabaseConfigurado } from '@/lib/supabase'

const CHAVE_ACESSO_LOCAL = 'studio-gestao:acesso-local'
const CHAVE_SESSAO_LOCAL = 'studio-gestao:logado'

export interface Usuario {
  email: string
  nome: string
}

interface ContextoProps {
  usuario: Usuario | null
  autenticado: boolean
  carregando: boolean
  /** true quando o Supabase Auth está disponível */
  modoSupabase: boolean
  /** true quando já existe um acesso local criado (modo demo) */
  acessoLocalExiste: boolean
  entrar: (email: string, senha: string) => Promise<void>
  criarAcessoLocal: (email: string, nome: string, senha: string) => Promise<void>
  sair: () => Promise<void>
}

const Contexto = createContext<ContextoProps | null>(null)

export function useAuth(): ContextoProps {
  const ctx = useContext(Contexto)
  if (!ctx) throw new Error('useAuth precisa estar dentro do <ProvedorAuth>')
  return ctx
}

/** hash SHA-256 para guardar a senha local (modo demo, sem servidor) */
async function hashSenha(senha: string): Promise<string> {
  const bytes = new TextEncoder().encode(senha)
  try {
    const digesto = await crypto.subtle.digest('SHA-256', bytes)
    return Array.from(new Uint8Array(digesto)).map(b => b.toString(16).padStart(2, '0')).join('')
  } catch {
    return btoa(unescape(encodeURIComponent(senha)))
  }
}

interface AcessoLocal {
  email: string
  nome: string
  hash: string
}

export function ProvedorAuth({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [acessoLocal, setAcessoLocal] = useState<AcessoLocal | null>(() => {
    try {
      const bruto = localStorage.getItem(CHAVE_ACESSO_LOCAL)
      return bruto ? (JSON.parse(bruto) as AcessoLocal) : null
    } catch {
      return null
    }
  })

  /* sessão inicial + mudanças de auth (modo Supabase) */
  useEffect(() => {
    if (!supabaseConfigurado || !supabase) {
      // modo local: sessão por flag
      const logado = localStorage.getItem(CHAVE_SESSAO_LOCAL) === '1' && acessoLocal
      setUsuario(logado ? { email: acessoLocal!.email, nome: acessoLocal!.nome } : null)
      setCarregando(false)
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user
      setUsuario(u ? { email: u.email ?? '', nome: u.user_metadata?.nome ?? (u.email ?? '').split('@')[0] } : null)
      setCarregando(false)
    })
    const { data: ouvinte } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      const u = sessao?.user
      setUsuario(u ? { email: u.email ?? '', nome: u.user_metadata?.nome ?? (u.email ?? '').split('@')[0] } : null)
    })
    return () => { ouvinte.subscription.unsubscribe() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const entrar = useCallback(async (email: string, senha: string) => {
    if (supabaseConfigurado && supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha })
      if (error) throw error
      return
    }
    // modo local
    if (!acessoLocal) throw new Error('Nenhum acesso criado ainda. Use "Criar meu acesso".')
    const hash = await hashSenha(senha)
    if (email.trim().toLowerCase() !== acessoLocal.email || hash !== acessoLocal.hash) {
      throw new Error('E-mail ou senha incorretos.')
    }
    localStorage.setItem(CHAVE_SESSAO_LOCAL, '1')
    setUsuario({ email: acessoLocal.email, nome: acessoLocal.nome })
  }, [acessoLocal])

  const criarAcessoLocal = useCallback(async (email: string, nome: string, senha: string) => {
    if (senha.length < 4) throw new Error('A senha precisa ter pelo menos 4 caracteres.')
    const acesso: AcessoLocal = {
      email: email.trim().toLowerCase(),
      nome: nome.trim() || email.split('@')[0],
      hash: await hashSenha(senha),
    }
    localStorage.setItem(CHAVE_ACESSO_LOCAL, JSON.stringify(acesso))
    localStorage.setItem(CHAVE_SESSAO_LOCAL, '1')
    setAcessoLocal(acesso)
    setUsuario({ email: acesso.email, nome: acesso.nome })
  }, [])

  const sair = useCallback(async () => {
    if (supabaseConfigurado && supabase) {
      await supabase.auth.signOut()
    }
    localStorage.removeItem(CHAVE_SESSAO_LOCAL)
    setUsuario(null)
  }, [])

  const valor = useMemo<ContextoProps>(() => ({
    usuario,
    autenticado: usuario !== null,
    carregando,
    modoSupabase: supabaseConfigurado,
    acessoLocalExiste: acessoLocal !== null,
    entrar,
    criarAcessoLocal,
    sair,
  }), [usuario, carregando, acessoLocal, entrar, criarAcessoLocal, sair])

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}
