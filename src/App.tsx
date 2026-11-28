/* ============================================================
   Studio Gestão — Rotas do aplicativo
   ============================================================ */
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProvedorApp } from '@/contexto/ContextoApp'
import { Layout } from '@/componentes/Layout'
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

export default function App() {
  return (
    <ProvedorApp>
      <BrowserRouter>
        <Routes>
          {/* área do estúdio (com menu lateral) */}
          <Route element={<Layout />}>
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
