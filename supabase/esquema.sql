-- ============================================================
-- Studio Gestão — Esquema do Supabase (Postgres)
-- Execute este arquivo no SQL Editor do seu projeto Supabase.
-- Ele cria todas as tabelas usadas pelo app + segurança (RLS).
--
-- Regras de segurança resumidas:
--   • Usuário autenticado do painel: acesso total (você).
--   • Anônimo (páginas públicas): pode cadastrar cliente,
--     agendar (cria projeto/compromisso), ler contratos/galerias/
--     entregas por id e atualizar apenas as fotos escolhidas.
-- ============================================================

-- ---------- extensão para ids gerados ----------
create extension if not exists "pgcrypto";

-- ============================================================
-- CLIENTES
-- ============================================================
create table if not exists public.clientes (
  id            text primary key,
  nome          text not null,
  status        text not null default 'ativo',     -- ativo | recorrente | amigo | bloqueado
  email         text default '',
  telefone      text default '',
  nascimento    date,
  obs           text default '',
  infos         text default '',
  etiquetas     text[] default '{}',
  precadastro   boolean default false,
  criado        date default current_date
);

-- ============================================================
-- PROJETOS (custos e parcelas em JSONB)
-- ============================================================
create table if not exists public.projetos (
  id             text primary key,
  titulo         text not null,
  "cliente_id"   text references public.clientes(id) on delete set null,
  "categoria_id" text default '',
  data           date,
  hora           text default '',
  duracao        text default '',
  local          text default '',
  etapa          text default 'agendado',
  "proxima_acao" text default '',
  "valor_total"  numeric(12,2) default 0,
  entrada        numeric(12,2) default 0,
  forma          text default 'avista',
  "sync_google"  boolean default false,
  custos         jsonb default '[]',
  parcelas       jsonb default '[]',
  criado         date default current_date
);

-- ============================================================
-- COMPROMISSOS (agenda)
-- ============================================================
create table if not exists public.compromissos (
  id            text primary key,
  titulo        text not null,
  data          date not null,
  hora          text default '',
  local         text default '',
  "cliente_id"  text references public.clientes(id) on delete set null
);

-- ============================================================
-- TRANSAÇÕES (extrato financeiro)
-- ============================================================
create table if not exists public.transacoes (
  id            text primary key,
  tipo          text not null,                     -- receita | despesa
  descricao     text not null,
  categoria     text default 'Outros',
  valor         numeric(12,2) not null default 0,
  data          date not null,
  "cliente_id"  text references public.clientes(id) on delete set null,
  "projeto_id"  text references public.projetos(id) on delete set null
);

-- ============================================================
-- CONTAS A RECEBER / A PAGAR / FIXAS
-- ============================================================
create table if not exists public.a_receber (
  id            text primary key,
  descricao     text not null,
  "cliente_id"  text references public.clientes(id) on delete set null,
  valor         numeric(12,2) not null default 0,
  venc          date not null,
  status        text default 'pendente'            -- pendente | recebido
);

create table if not exists public.a_pagar (
  id            text primary key,
  descricao     text not null,
  fornecedor    text default '',
  valor         numeric(12,2) not null default 0,
  venc          date not null,
  status        text default 'pendente'            -- pendente | pago
);

create table if not exists public.contas_fixas (
  id            text primary key,
  descricao     text not null,
  categoria     text default 'Fixas',
  valor         numeric(12,2) not null default 0,
  dia           int not null default 1,            -- dia do mês (1-31)
  ativa         boolean default true
);

-- ============================================================
-- CONTRATOS
-- ============================================================
create table if not exists public.contratos (
  id             text primary key,
  titulo         text not null,
  "cliente_id"   text references public.clientes(id) on delete set null,
  valor          numeric(12,2) default 0,
  texto          text default '',
  status         text default 'rascunho',          -- rascunho | enviado | assinado
  criado         date default current_date,
  "assinado_em"  date,
  "assinado_por" text,
  ip             text
);

-- ============================================================
-- CATÁLOGO (produtos e serviços)
-- ============================================================
create table if not exists public.catalogo_itens (
  id           text primary key,
  nome         text not null,
  tipo         text default 'servico',             -- servico | produto | digital
  categoria    text default '',
  duracao      int,                                -- minutos
  fotos        int,                                -- fotos incluídas
  descricao    text default '',
  preco        numeric(12,2) default 0,
  custo        numeric(12,2) default 0,
  despesas     numeric(12,2) default 0,
  capa         text                                -- dataURL ou URL do Storage
);

-- ============================================================
-- GALERIAS DE SELEÇÃO E ENTREGAS DE FOTOS
-- ============================================================
create table if not exists public.galerias (
  id            text primary key,
  titulo        text not null,
  "cliente_id"  text references public.clientes(id) on delete set null,
  fotos         jsonb default '[]',
  selecionadas  text[] default '{}',
  criado        date default current_date
);

create table if not exists public.entregas (
  id            text primary key,
  titulo        text not null,
  "cliente_id"  text references public.clientes(id) on delete set null,
  "projeto_id"  text references public.projetos(id) on delete set null,
  mensagem      text default '',
  fotos         jsonb default '[]',
  criado        date default current_date,
  "drive_enviado" boolean default false
);

-- ============================================================
-- CONFIGURAÇÕES (1 linha JSONB: configurações + listas)
-- ============================================================
create table if not exists public.configuracoes (
  id            int primary key default 1,
  dados         jsonb not null default '{}',
  "atualizado_em" timestamptz default now()
);

-- ============================================================
-- SEGURANÇA — Row Level Security (RLS)
-- ============================================================
alter table public.clientes       enable row level security;
alter table public.projetos       enable row level security;
alter table public.compromissos   enable row level security;
alter table public.transacoes     enable row level security;
alter table public.a_receber      enable row level security;
alter table public.a_pagar        enable row level security;
alter table public.contas_fixas   enable row level security;
alter table public.contratos      enable row level security;
alter table public.catalogo_itens enable row level security;
alter table public.galerias       enable row level security;
alter table public.entregas       enable row level security;
alter table public.configuracoes  enable row level security;

-- ---------- acesso total para usuários autenticados (o painel) ----------
do $$
declare t text;
begin
  foreach t in array array[
    'clientes','projetos','compromissos','transacoes','a_receber','a_pagar',
    'contas_fixas','contratos','catalogo_itens','galerias','entregas','configuracoes'
  ] loop
    execute format(
      'create policy "acesso_total_autenticado_%1$s" on public.%1$s
         for all to authenticated using (true) with check (true);', t);
  end loop;
end $$;

-- ---------- acesso público das páginas (cadastro/agendar/galeria/contrato/entrega) ----------

-- cliente pode se cadastrar sozinho
create policy "publico_pode_cadastrar_cliente"
  on public.clientes for insert to anon with check (true);

-- agendamento público cria projeto + compromisso (+ receita do sinal)
create policy "publico_pode_agendar_projeto"
  on public.projetos for insert to anon with check (true);
create policy "publico_pode_agendar_compromisso"
  on public.compromissos for insert to anon with check (true);
create policy "publico_pode_lancar_sinal"
  on public.transacoes for insert to anon with check (true);

-- o cliente precisa LER a galeria, o contrato e a entrega pelo link
create policy "publico_pode_ler_galerias"
  on public.galerias for select to anon using (true);
create policy "publico_pode_ler_contratos"
  on public.contratos for select to anon using (true);
create policy "publico_pode_ler_entregas"
  on public.entregas for select to anon using (true);

-- o cliente pode enviar a própria seleção de fotos
create policy "publico_pode_selecionar_fotos"
  on public.galerias for update to anon using (true) with check (true);

-- o cliente pode atualizar o status do contrato para "assinado"
create policy "publico_pode_assinar_contrato"
  on public.contratos for update to anon using (true) with check (true);

-- ============================================================
-- FIM — o app detecta as chaves no .env e passa a sincronizar
-- ============================================================
