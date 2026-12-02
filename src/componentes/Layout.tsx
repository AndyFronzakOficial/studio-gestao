/* ============================================================
   Studio Gestão — Layout principal
   Barra lateral (menu) com modo compacto de ícones + drawer no
   celular, cartão flutuante "Primeiros Passos" e o layout das
   páginas públicas (cadastro, agendar, galeria, contrato).
   ============================================================ */
import { useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Camera, CheckCircle2, CalendarDays, ChevronLeft, ChevronRight, FileText, Home, Link2,
  LayoutGrid, LogOut, Moon, Settings, Share2, Sparkles, Star, Sun, Users, Wallet, X, Circle,
} from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { useAuth } from '@/contexto/ContextoAuth'
import { iniciais } from '@/lib/formatadores'
import { Botao, Modal } from '@/componentes/ui'
import { supabaseConfigurado } from '@/lib/supabase'

const CHAVE_EXPANDIDO = 'studio-gestao:menu-expandido'

/** itens do menu lateral (ordem e grupos) */
const ITENS_MENU = [
  { para: '/', rotulo: 'Dashboard', icone: Home, grupo: 'Principal' },
  { para: '/clientes', rotulo: 'Clientes', icone: Users, grupo: 'Principal' },
  { para: '/projetos', rotulo: 'Projetos', icone: LayoutGrid, grupo: 'Operação' },
  { para: '/calendario', rotulo: 'Calendário', icone: CalendarDays, grupo: 'Operação' },
  { para: '/financeiro', rotulo: 'Financeiro', icone: Wallet, grupo: 'Operação' },
  { para: '/agendamento', rotulo: 'Agendamento online', icone: Link2, grupo: 'Operação' },
  { para: '/selecao-fotos', rotulo: 'Seleção de fotos', icone: Camera, grupo: 'Estúdio' },
  { para: '/entrega-fotos', rotulo: 'Entrega de fotos', icone: Share2, grupo: 'Estúdio' },
  { para: '/contratos', rotulo: 'Contratos', icone: FileText, grupo: 'Estúdio' },
  { para: '/catalogo', rotulo: 'Produtos e serviços', icone: Star, grupo: 'Estúdio' },
  { para: '/configuracoes', rotulo: 'Configurações', icone: Settings, grupo: 'Sistema' },
]

const ORDEM_GRUPOS = ['Principal', 'Operação', 'Estúdio', 'Sistema']

/* ================= Barra lateral ================= */
function BarraLateral() {
  const { banco, alternarTema, menuMobile, alternarMenuMobile } = useApp()
  const { usuario, sair } = useAuth()
  const [expandido, setExpandido] = useState(() => localStorage.getItem(CHAVE_EXPANDIDO) === '1')
  const localizacao = useLocation()
  const navegar = useNavigate()

  const fazerLogout = async () => {
    await sair()
    navegar('/login', { replace: true })
  }

  const alternarExpandido = () => {
    setExpandido(v => {
      localStorage.setItem(CHAVE_EXPANDIDO, v ? '0' : '1')
      return !v
    })
  }

  const largura = expandido ? 'md:w-60' : 'md:w-[68px]'
  const emRotulo = expandido ? 'opacity-100' : 'md:opacity-0 md:pointer-events-none'

  return (
    <>
      {/* overlay mobile */}
      {menuMobile && (
        <div className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm md:hidden" onClick={() => alternarMenuMobile(false)} />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-[100] flex w-60 flex-col border-r border-linha bg-painel transition-transform duration-200 md:translate-x-0 ${largura} ${
          menuMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* marca */}
        <div className="flex items-center gap-2.5 px-3 py-4">
          <button
            onClick={() => navegar('/')}
            className={`flex items-center gap-2.5 overflow-hidden rounded-xl p-1 ${expandido ? 'md:flex-1' : ''}`}
            title="Studio Gestão"
          >
            {banco.configuracoes.logo ? (
              <img src={banco.configuracoes.logo} alt="Logo" className="size-9 rounded-xl object-cover" />
            ) : (
              <span className="flex size-9 items-center justify-center rounded-xl bg-marca text-white shadow-lg shadow-marca/30">
                <Camera className="size-[18px]" />
              </span>
            )}
            <span className={`min-w-0 text-left transition-opacity ${emRotulo}`}>
              <b className="block truncate text-sm text-tinta">{banco.configuracoes.nomeAgencia}</b>
              <small className="block text-[11px] text-suave">CRM para fotógrafos</small>
            </span>
          </button>
          <button
            onClick={alternarExpandido}
            className="hidden size-7 shrink-0 items-center justify-center rounded-lg text-suave transition hover:bg-elevado hover:text-tinta md:inline-flex"
            title={expandido ? 'Recolher menu' : 'Expandir menu'}
          >
            {expandido ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
          </button>
          <button
            onClick={() => alternarMenuMobile(false)}
            className="inline-flex size-7 items-center justify-center rounded-lg text-suave hover:text-tinta md:hidden"
            aria-label="Fechar menu"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* navegação */}
        <nav className="flex-1 overflow-y-auto px-2.5 pb-4">
          {ORDEM_GRUPOS.map(grupo => (
            <div key={grupo}>
              <p className={`mb-1 mt-3 px-2 text-[10px] font-bold uppercase tracking-widest text-suave/70 transition-opacity ${emRotulo}`}>
                {grupo}
              </p>
              {ITENS_MENU.filter(i => i.grupo === grupo).map(item => {
                const ativo = localizacao.pathname === item.para
                const Icone = item.icone
                return (
                  <NavLink
                    key={item.para}
                    to={item.para}
                    onClick={() => alternarMenuMobile(false)}
                    title={item.rotulo}
                    className={`mb-0.5 flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-semibold transition ${
                      ativo ? 'bg-marca text-white shadow-lg shadow-marca/30' : 'text-suave hover:bg-elevado hover:text-tinta'
                    } ${expandido ? '' : 'md:justify-center md:px-0'}`}
                  >
                    <Icone className="size-[18px] shrink-0" />
                    <span className={`truncate transition-opacity ${emRotulo}`}>{item.rotulo}</span>
                  </NavLink>
                )
              })}
            </div>
          ))}
        </nav>

        {/* rodapé: tema + agência + usuário logado */}
        <div className="border-t border-linha px-3 py-3">
          <div className="flex items-center gap-2">
            <button
              onClick={alternarTema}
              className="flex size-9 items-center justify-center rounded-lg text-suave transition hover:bg-elevado hover:text-tinta"
              title="Alternar tema claro/escuro"
            >
              {banco.configuracoes.tema === 'escuro' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
            </button>
            <span className={`flex size-9 items-center justify-center rounded-lg bg-marca/15 text-xs font-bold text-marca ${expandido ? '' : 'md:hidden'}`}>
              {iniciais(usuario?.nome || banco.configuracoes.nomeAgencia)}
            </span>
            <span className={`min-w-0 flex-1 text-xs transition-opacity ${emRotulo}`}>
              <b className="block truncate text-tinta">{usuario?.nome ?? banco.configuracoes.nomeAgencia}</b>
              <small className="block truncate text-suave">
                {usuario?.email ?? (supabaseConfigurado ? 'Supabase conectado' : 'Modo local (demo)')}
              </small>
            </span>
            <button
              onClick={() => void fazerLogout()}
              className="flex size-9 shrink-0 items-center justify-center rounded-lg text-suave transition hover:bg-red-500/10 hover:text-red-400"
              title="Sair da conta"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}

/* ================= Primeiros Passos ================= */
export function PrimeirosPassos() {
  const { banco, atualizar, avisar } = useApp()
  const [aberto, setAberto] = useState(false)
  const navegar = useNavigate()

  const passos = useMemo(() => [
    { rotulo: 'Cadastrar o primeiro cliente', pronto: banco.clientes.length > 0, para: '/clientes' },
    { rotulo: 'Criar o primeiro projeto', pronto: banco.projetos.length > 0, para: '/projetos' },
    { rotulo: 'Definir a meta do mês', pronto: banco.configuracoes.metaMensal > 0, para: '/configuracoes' },
    { rotulo: 'Publicar o agendamento online', pronto: banco.configuracoes.agendamento.ativo, para: '/agendamento' },
    { rotulo: 'Conectar o Supabase', pronto: supabaseConfigurado, para: '/configuracoes' },
  ], [banco])

  const feitos = passos.filter(p => p.pronto).length
  if (banco.configuracoes.primeirosPassosDispensado) return null
  if (feitos === passos.length) return null

  return (
    <>
      <button
        onClick={() => setAberto(true)}
        className="fixed bottom-4 right-4 z-[80] flex items-center gap-2.5 rounded-full border border-linha bg-painel/95 px-4 py-2.5 text-sm font-semibold shadow-2xl backdrop-blur transition hover:border-marca/60"
      >
        <Sparkles className="size-4 text-marca" />
        Primeiros Passos
        <span className="text-suave">{feitos} de {passos.length}</span>
        <ChevronRight className="size-4 text-suave" />
      </button>

      <Modal aberto={aberto} aoFechar={() => setAberto(false)} titulo="Primeiros Passos" largura="md">
        <p className="mb-4 text-sm text-suave">Configure o essencial do seu estúdio em minutos.</p>
        <div className="flex flex-col gap-1">
          {passos.map((p, i) => (
            <button
              key={i}
              onClick={() => { setAberto(false); navegar(p.para) }}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-elevado"
            >
              {p.pronto
                ? <CheckCircle2 className="size-5 text-emerald-400" />
                : <Circle className="size-5 text-suave/50" />}
              <span className={`text-sm font-semibold ${p.pronto ? 'text-suave line-through' : 'text-tinta'}`}>{p.rotulo}</span>
              <ChevronRight className="ml-auto size-4 text-suave" />
            </button>
          ))}
        </div>
        <div className="mt-5 flex justify-between">
          <Botao
            variante="fantasma"
            onClick={() => {
              atualizar(b => { b.configuracoes.primeirosPassosDispensado = true })
              avisar('Primeiros Passos ocultado. Você pode reativar em Configurações.', 'info')
            }}
          >
            Dispensar
          </Botao>
          <Botao variante="contorno" onClick={() => setAberto(false)}>Fechar</Botao>
        </div>
      </Modal>
    </>
  )
}

/* ================= Layout do app (sidebar + páginas) ================= */
export function Layout() {
  return (
    <div className="min-h-screen">
      <BarraLateral />
      <main className="min-h-screen px-4 py-5 md:ml-[68px] md:px-7 md:py-6">
        <Outlet />
      </main>
      <PrimeirosPassos />
    </div>
  )
}

/* ================= Layout das páginas públicas ================= */
export function LayoutPublico({ children, rodape, ocultarPainel = false, amplo = false, estudio }: { children: React.ReactNode; rodape?: React.ReactNode; ocultarPainel?: boolean; amplo?: boolean; estudio?: { nome: string; logo: string } }) {
  const { banco } = useApp()
  return (
    <div className="flex min-h-screen flex-col bg-fundo">
      <header className="border-b border-linha bg-painel px-4 py-3">
        <div className="mx-auto flex max-w-3xl items-center gap-2.5">
          {(estudio?.logo ?? banco.configuracoes.logo) ? (
            <img src={(estudio?.logo ?? banco.configuracoes.logo) || undefined} alt="Logo" className="size-8 rounded-lg object-cover" />
          ) : (
            <span className="flex size-8 items-center justify-center rounded-lg bg-marca text-white">
              <Camera className="size-4" />
            </span>
          )}
          <b className="text-tinta">{estudio?.nome ?? banco.configuracoes.nomeAgencia}</b>
          {!ocultarPainel && <Link to="/" className="ml-auto text-xs font-semibold text-suave hover:text-marca">Painel do estúdio</Link>}
        </div>
      </header>
      <main className={`mx-auto w-full ${amplo ? 'max-w-5xl' : 'max-w-3xl'} flex-1 px-4 py-6`}>{children}</main>
      <footer className="px-4 py-5 text-center text-xs text-suave">
        {rodape ?? <span>Feito com Studio Gestão</span>}
      </footer>
    </div>
  )
}
