# Studio Gestão — CRM para Fotógrafos

Sistema completo de gestão para estúdios de fotografia: **dashboard, clientes, projetos, calendário, financeiro, agendamento online, seleção e entrega de fotos, contratos, catálogo e configurações** — com páginas públicas para o cliente agendar, cadastrar, escolher fotos e assinar contrato.

> **Stack:** React 18 · TypeScript · Tailwind CSS · Supabase · Vite · React Router · Recharts · Lucide Icons
> **Deploy:** Vercel · **Repositório:** GitHub

---

## Índice

1. [Funcionalidades](#funcionalidades)
2. [Como rodar o projeto](#como-rodar-o-projeto)
3. [Configurar o Supabase](#configurar-o-supabase)
4. [Publicar no GitHub](#publicar-no-github)
5. [Deploy na Vercel](#deploy-na-vercel)
6. [Estrutura de pastas](#estrutura-de-pastas)
7. [Modo local vs. Supabase](#modo-local-vs-supabase)
8. [Roteiro de evolução](#roteiro-de-evolução)

---

## Funcionalidades

### Dashboard
- Cards de **meta batida**, **despesas do mês**, **lucro do mês** e **projetos ativos**, com sparkline dos últimos 6 meses e comparação "vs. mês anterior"
- **Agenda da semana** (7 dias a partir de hoje) — ao clicar num dia você vai para a página de **Projetos** com o filtro daquele dia
- **Compromissos de hoje** com botão para adicionar compromisso
- Seção **Rotina**: cobranças vencidas, a receber em 7 dias, projetos em edição, contratos aguardando assinatura
- **Busca global** (clientes e projetos) e cartão flutuante **Primeiros Passos**

### Clientes
- Busca por **nome, e-mail ou telefone**
- **Link de cadastro público** para o cliente preencher (nome, WhatsApp, e-mail, nascimento, observação) — cai no painel como *pré-cadastro*
- Cadastro/edição com **dados pessoais, status (ativo/recorrente/amigo/bloqueado), contato, detalhes & notas, etiquetas**
- Filtro **A–Z / Z–A / recentes**, filtro por status e etiqueta
- Menu de 3 pontos: **selecionar vários, gerenciar etiquetas, importar CSV, exportar lista (CSV)**
- Cards com **valor contratado** e botão **+ Projeto**

### Projetos
- Cadastro completo: título, **cliente principal (+ cadastro rápido)**, categoria, detalhe do evento (data, horário, duração, localização, status, próxima ação), **resumo financeiro** (valor total, entrada, forma de pagamento com parcelas automáticas), **custos do projeto** (descrição, categoria, valor, vencimento, obs.) e **sincronizar com Google Agenda** (.ics)
- Indicadores: **entregas atrasadas, cobrança vencida, esta semana, a receber, próximos projetos**
- Tabela ordenada por data com **status editável** (agendado, em andamento, edição, concluído, arquivado)
- Menu de 3 pontos: **selecionar vários, ocultar valores, gerenciar etapas, gerenciar categorias, exportar CSV, exportar PDF**

### Calendário
- **Mês/ano selecionável** com navegação ‹ › e botão Hoje
- Busca por **cliente, ensaio ou local**; chips de categorias com contagem
- Menu de 3 pontos: **agendamento online, sincronizar Google (.ics), importar Google (.ics)**
- Grade mensal estilo Google Agenda: **feriados nacionais** (fixos + Carnaval/Sexta-feira Santa/Corpus Christi), eventos por dia, **badge de valor** e hoje destacado
- Visões **Mês / Semana / Lista**, densidade **Compacto/Confortável**, destaque de **dias livres (Vagas)** e rodapé com totais

### Financeiro
- **Painel:** sobrou no período (entradas − saídas), card de **meta** com anel de progresso e gráfico, despesas pagas, a receber, margem de lucro, ticket médio, donuts **"Para onde foi o dinheiro"** e **"De onde veio o dinheiro"**
- **Extrato:** adicionar/editar transação, cards entrou/saiu, busca por nome ou categoria, menu com **nova despesa fixa, extrato completo (PDF), resumo financeiro (PDF), detalhe de receitas/despesas (CSV)**
- **A receber / A pagar:** cadastro, consulta, busca, marcar como recebido/pago (lança no extrato automaticamente)
- **Fixas:** CRUD de contas mensais recorrentes + botão **"Lançar no mês"**
- **Projeções:** saldo inicial, entradas/saídas 12 meses, **saldo final projetado**, gráfico de **Projeção de Fluxo de Caixa** e tabela de **Detalhamento Mensal** (Mês, Entradas, Saídas, Saldo do Mês, Saldo Acumulado)

### Agendamento online (wizard 4 passos)
1. **Link** — escolha do slug + fuso horário
2. **Serviço** — nome, duração, preço, local (ou puxar do Catálogo)
3. **Horários** — janelas por dia da semana; projetos e compromissos já marcados removem horários automaticamente
4. **Sinal** — cobrar sinal, chave Pix, política de cancelamento, Olhares Pay (confirmação automática)

### Páginas públicas
- `/publico/cadastro` — formulário de cadastro do cliente
- `/publico/agendar/:slug` — o cliente escolhe dia/horário livre, preenche dados, paga o sinal no Pix e **cria cliente + projeto + compromisso no painel**
- `/publico/galeria/:id` — galeria bonita para o cliente **selecionar as fotos favoritas**
- `/publico/entrega/:id` — entrega final com **download das fotos**
- `/publico/contrato/:id` — leitura e **assinatura** com nome, data e IP

### Contratos
- Modelos com variáveis `{agencia} {cliente} {evento} {data} {local} {valor}`
- Status rascunho → enviado → assinado; envio por **link copiado**; visualização com dados preenchidos

### Produtos e serviços (Catálogo)
- CRUD com **imagem de capa**, tipo (serviço/produto físico/extra digital), categoria, duração, fotos incluídas, descrição e **precificação** (preço padrão, custo estimado, despesas) com margem calculada

### Configurações
- **Meta**, logo, nome da agência, tema escuro/claro
- Integrações: **Google Agenda** (.ics nativo), **Google Drive**, **Olhares Pay** e chave Pix
- **Backup** (exportar/importar JSON), reset de dados de exemplo e **sincronizar Supabase agora**

### Extras
- **Mobile-first**: menu lateral vira drawer, grids adaptativos, tabelas com rolagem
- **Tema escuro por padrão** (como o projeto original) com modo claro
- Dados de exemplo realistas para começar a testar na hora

---

## Como rodar o projeto

```bash
# 1. instalar dependências
npm install

# 2. rodar em desenvolvimento
npm run dev        # http://localhost:5173

# 3. checagem de tipos e build de produção
npm run build

# 4. pré-visualizar o build
npm run preview
```

O app abre com **dados de exemplo** (Studio Aurora) para você testar tudo imediatamente.

---

## Configurar o Supabase

O app funciona **100% em modo local** (localStorage) sem nenhuma configuração. Para ter banco de dados real:

1. Crie um projeto em [supabase.com](https://supabase.com) (plano grátis serve)
2. Abra **SQL Editor → New query**, cole todo o conteúdo de [`supabase/esquema.sql`](supabase/esquema.sql) e execute — ele cria as tabelas, a segurança (RLS) e as políticas públicas
3. Copie as credenciais em **Settings → API**: `Project URL` e `anon public key`
4. Crie o arquivo `.env` na raiz (use o `.env.example` como modelo):

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anonima-publica
```

5. Reinicie o `npm run dev`. Pronto: o painel mostra "Supabase conectado" e os dados passam a sincronizar (carga inicial + gravação automática). Você também pode forçar por **Configurações → Dados → Sincronizar agora**.

**Nota sobre as páginas públicas:** as políticas do `esquema.sql` liberam acesso anônimo apenas ao necessário (cadastro, agendamento, leitura de contrato/galeria/entrega e a própria seleção de fotos). As fotos hoje são salvas comprimidas (base64) — para volume grande, migre para o **Supabase Storage** (tabelas já guardam JSONB com os itens).

---

## Publicar no GitHub

```bash
cd studio-gestao

# inicializa o repositório (já commitado)
git remote add origin https://github.com/SEU-USUARIO/studio-gestao.git
git push -u origin main
```

> O `.gitignore` já protege `.env` e `node_modules`. Nunca versione a chave do Supabase em arquivo público — a `anon key` é pública por design, mas mantenha o `.env` local.

---

## Deploy na Vercel

### Pela interface (recomendado)
1. Acesse [vercel.com/new](https://vercel.com/new) e importe o repositório do GitHub
2. A Vercel detecta o Vite automaticamente (**Framework:** Vite · **Build:** `npm run build` · **Output:** `dist`)
3. Em **Environment Variables**, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`
4. Deploy — o `vercel.json` já cuida do roteamento SPA (as páginas públicas funcionam com link direto)

### Pela CLI
```bash
npm i -g vercel
vercel          # primeiro deploy (link + preview)
vercel --prod   # produção
```

Após o deploy, atualize o **link do agendamento** que aparece no assistente de Agendamento Online — ele usa o domínio do próprio app (`seudominio.vercel.app/publico/agendar/seu-slug`).

---

## Estrutura de pastas

```
studio-gestao/
├── index.html                  # HTML raiz (pt-BR)
├── vercel.json                 # rewrites do SPA para a Vercel
├── supabase/
│   └── esquema.sql             # tabelas + RLS + políticas públicas
├── .env.example                # modelo das variáveis de ambiente
└── src/
    ├── main.tsx                # ponto de entrada
    ├── App.tsx                 # rotas (painel + páginas públicas)
    ├── index.css               # tema (variáveis CSS claro/escuro) + Tailwind
    ├── contexto/
    │   └── ContextoApp.tsx     # estado global, persistência, toasts, tema
    ├── lib/
    │   ├── tipos.ts            # tipos do domínio (Cliente, Projeto, ...)
    │   ├── semente.ts          # dados de exemplo
    │   ├── consultas.ts        # cálculos derivados (lucro, vencidos, ...)
    │   ├── formatadores.ts     # moeda, datas pt-BR, slug, avatares
    │   ├── feriados.ts         # feriados nacionais (fixos + móveis)
    │   ├── arquivos.ts         # CSV, ICS, impressão/PDF, imagens
    │   ├── compartilhar.ts     # copiar links, URL pública
    │   ├── supabase.ts         # cliente do Supabase (env)
    │   └── sincronizacao.ts    # carregar/enviar banco para o Supabase
    ├── componentes/
    │   ├── ui.tsx              # Botao, Cartao, Modal, MenuTresPontos, ...
    │   ├── graficos.tsx        # MiniLinha, Rosca, GraficoArea, AnelProgresso
    │   ├── Layout.tsx          # menu lateral, drawer mobile, Primeiros Passos
    │   └── modais.tsx          # ModalCliente, ModalCompromisso, ModalProjeto
    └── paginas/
        ├── Dashboard.tsx       # indicadores, agenda semana, rotina
        ├── Clientes.tsx        # busca, etiquetas, CSV, link de cadastro
        ├── Projetos.tsx        # KPIs, filtros, tabela, gerenciar etapas
        ├── Calendario.tsx      # mês/semana/lista, feriados, .ics
        ├── Financeiro.tsx      # casca das abas + Painel
        ├── FinanceiroExtrato.tsx
        ├── FinanceiroContas.tsx # A receber, A pagar, Fixas, Projeções
        ├── Agendamento.tsx     # assistente de 4 passos
        ├── SelecaoFotos.tsx    # galerias de seleção
        ├── EntregaFotos.tsx    # entregas + Google Drive
        ├── Contratos.tsx       # modelos, envio, assinatura
        ├── Catalogo.tsx        # produtos e serviços
        ├── Configuracoes.tsx   # meta, logo, integrações, backup
        └── publico/            # páginas que o cliente acessa
            ├── PublicoCadastro.tsx
            ├── PublicoAgendar.tsx
            ├── PublicoGaleria.tsx
            ├── PublicoEntrega.tsx
            └── PublicoContrato.tsx
```

---

## Modo local vs. Supabase

| | Modo local (padrão) | Com Supabase |
|---|---|---|
| Onde os dados ficam | `localStorage` do navegador | Postgres no Supabase |
| Precisa de `.env`? | Não | Sim |
| Sincronização entre dispositivos | Não | Sim (carga + gravação automática) |
| Páginas públicas | Funcionam no mesmo navegador | Funcionam para qualquer cliente via link |
| Custo | Zero | Plano grátis atende estúdios pequenos |

A troca é automática: **assim que o `.env` tem as duas chaves**, o app carrega do Supabase e escreve nele.

---

## Roteiro de evolução

- [ ] Autenticação de equipe (Supabase Auth) com permissões por pessoa
- [ ] Supabase **Storage** para fotos originais (hoje base64 comprimido)
- [ ] Sincronização granular/tempo real (Supabase Realtime)
- [ ] OAuth oficial do Google Agenda e upload direto para o Drive (APIs)
- [ ] Olhares Pay: confirmação automática do Pix via webhook (Stripe/PSP)
- [ ] WhatsApp automático (template + API oficial)
- [ ] PWA para instalação no celular

---

Feito com foco em **fotógrafos independentes** — simples de manter, todo em português, pronto para produção.
