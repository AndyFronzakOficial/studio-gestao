/* ============================================================
   Studio Gestão — Tela de Login
   E-mail/senha via Supabase Auth (como no Garagem SaaS).
   Sem Supabase: permite criar um acesso local (demo).
   ============================================================ */
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Camera, Loader2, LogIn, UserPlus } from 'lucide-react'
import { useAuth } from '@/contexto/ContextoAuth'
import { Botao, Entrada } from '@/componentes/ui'

export function Login() {
  const { autenticado, carregando, modoSupabase, acessoLocalExiste, entrar, criarAcessoLocal } = useAuth()
  const navegar = useNavigate()

  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nome, setNome] = useState('')
  const [criando, setCriando] = useState(!modoSupabase && !acessoLocalExiste)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (carregando) {
    return (
      <div className="grid min-h-screen place-items-center bg-fundo">
        <Loader2 className="size-8 animate-spin text-marca" />
      </div>
    )
  }

  if (autenticado) return <Navigate to="/" replace />

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro('')
    setEnviando(true)
    try {
      if (criando) {
        if (!email.trim() || !senha) throw new Error('Preencha e-mail e senha.')
        await criarAcessoLocal(email, nome, senha)
      } else {
        await entrar(email, senha)
      }
      navegar('/', { replace: true })
    } catch (excecao) {
      setErro((excecao as Error).message ?? 'Não foi possível entrar.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-fundo p-5">
      <form onSubmit={enviar} className="w-full max-w-md rounded-2xl border border-linha bg-painel p-7 shadow-2xl">
        {/* marca */}
        <div className="mb-7 text-center">
          <span className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-marca text-white shadow-lg shadow-marca/30">
            <Camera className="size-7" />
          </span>
          <div className="text-2xl font-extrabold tracking-tight text-tinta">Studio Gestão</div>
          <div className="text-sm text-suave">CRM para fotógrafos</div>
        </div>

        {erro && <div className="mb-4 rounded-xl bg-red-500/15 px-3 py-2.5 text-sm font-semibold text-red-400">{erro}</div>}

        {criando && (
          <div className="mb-3">
            <label className="mb-1 block text-xs font-semibold text-suave">Seu nome</label>
            <Entrada value={nome} onChange={e => setNome(e.target.value)} placeholder="Como você se chama" />
          </div>
        )}

        <div className="mb-3">
          <label className="mb-1 block text-xs font-semibold text-suave">E-mail</label>
          <Entrada type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@estudio.com.br" autoComplete="email" />
        </div>

        <div className="mb-5">
          <label className="mb-1 block text-xs font-semibold text-suave">Senha</label>
          <Entrada type="password" value={senha} onChange={e => setSenha(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
        </div>

        <Botao className="w-full" type="submit" disabled={enviando} icone={enviando ? <Loader2 className="size-4 animate-spin" /> : criando ? <UserPlus className="size-4" /> : <LogIn className="size-4" />}>
          {enviando ? 'Entrando...' : criando ? 'Criar meu acesso' : 'Entrar'}
        </Botao>

        {/* alternar criar/entrar — só no modo local */}
        {!modoSupabase && (
          <button
            type="button"
            onClick={() => { setCriando(c => !c); setErro('') }}
            className="mt-4 w-full text-center text-xs font-semibold text-suave transition hover:text-marca"
          >
            {criando ? 'Já tenho acesso — fazer login' : 'Primeiro acesso — criar meu acesso'}
          </button>
        )}

        <p className="mt-5 text-center text-[11px] leading-relaxed text-suave">
          {modoSupabase
            ? 'Acesso gerenciado pelo Supabase Auth. Crie os usuários no painel do Supabase (Authentication → Users).'
            : 'Modo local: o acesso fica salvo apenas neste navegador. Configure o Supabase para login real (veja o README).'}
        </p>
      </form>
    </div>
  )
}
