/* ============================================================
   Studio Gestão — Rotas do aplicativo
   Área do estúdio protegida por login (Supabase Auth ou acesso
   local). As páginas públicas (cliente) continuam abertas.
   ============================================================ */
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProvedorApp } from '@/contexto/ContextoApp'
import { ProvedorAuth, useAuth } from '@/contexto/ContextoAuth'
import { Layout } from '@/componentes/Layout'
import { Login } from '@/paginas/Login'
import { Dashboard } from '@/paginas/Dashboard'
import { Clientes } from '@/paginas/Clientes'
import { Projetos } from '@/paginas/Projetos'
import { Calendario } from '@/paginas/Calendario'
import { Financeiro } from '@/paginas/Financeiro'
import { Agendamento } from '@/paginas/Agendamento'
import { SelecaoFotos } from '@/paginas/SelecaoFotos'
import { EntregaFotos } from '@/paginas/EntregaFotos'
import { Contratos } from '@/paginas/Contratos'
import { Catalogo } from '@/paginas/Catalogo'
import { Configuracoes } from '@/paginas/Configuracoes'
import { PublicoCadastro } from '@/paginas/publico/PublicoCadastro'
import { PublicoAgendar } from '@/paginas/publico/PublicoAgendar'
import { PublicoGaleria } from '@/paginas/publico/PublicoGaleria'
import { PublicoEntrega } from '@/paginas/publico/PublicoEntrega'
import { PublicoContrato } from '@/paginas/publico/PublicoContrato'
import { Botao, Cartao } from '@/componentes/ui'

/** protege as telas do estúdio: sem sessão → /login */
function Protegido({ children }: { children: React.ReactNode }) {
  const { autenticado, carregando } = useAuth()
  if (carregando) {
    return (
      <div className="grid min-h-screen place-items-center bg-fundo">
        <div className="size-8 animate-spin rounded-full border-2 border-marca border-t-transparent" />
      </div>
    )
  }
  if (!autenticado) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <ProvedorApp>
      <ProvedorAuth>
        <BrowserRouter>
          <Routes>
            {/* login (fora do layout) */}
            <Route path="/login" element={<Login />} />

            {/* área do estúdio (com menu lateral, protegida) */}
            <Route element={<Protegido><Layout /></Protegido>}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/clientes" element={<Clientes />} />
              <Route path="/projetos" element={<Projetos />} />
              <Route path="/calendario" element={<Calendario />} />
              <Route path="/financeiro" element={<Financeiro />} />
              <Route path="/agendamento" element={<Agendamento />} />
              <Route path="/selecao-fotos" element={<SelecaoFotos />} />
              <Route path="/entrega-fotos" element={<EntregaFotos />} />
              <Route path="/contratos" element={<Contratos />} />
              <Route path="/catalogo" element={<Catalogo />} />
              <Route path="/configuracoes" element={<Configuracoes />} />
            </Route>

            {/* páginas públicas (link para o cliente) */}
            <Route path="/publico/cadastro" element={<PublicoCadastro />} />
            <Route path="/publico/agendar" element={<PublicoAgendar />} />
            <Route path="/publico/agendar/:slug" element={<PublicoAgendar />} />
            <Route path="/publico/galeria/:id" element={<PublicoGaleria />} />
            <Route path="/publico/entrega/:id" element={<PublicoEntrega />} />
            <Route path="/publico/contrato/:id" element={<PublicoContrato />} />

            {/* rota desconhecida */}
            <Route path="*" element={<PaginaNaoEncontrada />} />
          </Routes>
        </BrowserRouter>
      </ProvedorAuth>
    </ProvedorApp>
  )
}

function PaginaNaoEncontrada() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <Cartao className="max-w-sm p-8 text-center">
        <b className="text-lg">Página não encontrada</b>
        <p className="mt-2 text-sm text-suave">O endereço que você abriu não existe.</p>
        <Botao className="mt-4" onClick={() => { window.location.href = '/' }}>Ir para o Dashboard</Botao>
      </Cartao>
    </div>
  )
}
