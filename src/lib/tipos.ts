/* ============================================================
   Studio Gestão — Tipos do domínio (todos em português)
   Estes tipos são usados no app local E espelhados no Supabase
   (veja supabase/esquema.sql para as tabelas correspondentes).
   ============================================================ */

export type StatusCliente = 'ativo' | 'recorrente' | 'amigo' | 'bloqueado'
export type TipoTransacao = 'receita' | 'despesa'
export type StatusContrato = 'rascunho' | 'enviado' | 'assinado'
export type TipoCatalogo = 'servico' | 'produto' | 'digital'

export interface Cliente {
  id: string
  nome: string
  status: StatusCliente
  email: string
  telefone: string
  /** ISO: yyyy-MM-dd */
  nascimento: string
  obs: string
  infos: string
  /** ids de etiquetas (banco.listas.etiquetas) */
  etiquetas: string[]
  /** true = veio da página pública de cadastro */
  precadastro?: boolean
  criado: string
}

export interface Parcela {
  label: string
  valor: number
  /** ISO: yyyy-MM-dd */
  venc: string
  paga: boolean
}

export interface ProjetoCusto {
  id: string
  descricao: string
  categoria: string
  valor: number
  vencimento: string
  obs: string
}

export interface Projeto {
  id: string
  titulo: string
  clienteId: string
  categoriaId: string
  /** ISO: yyyy-MM-dd */
  data: string
  /** HH:mm */
  hora: string
  duracao: string
  local: string
  /** id de banco.listas.etapas */
  etapa: string
  proximaAcao: string
  valorTotal: number
  entrada: number
  /** 'avista' | '2x' | '3x' | '4x' | '6x' */
  forma: string
  syncGoogle: boolean
  custos: ProjetoCusto[]
  parcelas: Parcela[]
  criado: string
}

export interface Compromisso {
  id: string
  titulo: string
  /** ISO: yyyy-MM-dd */
  data: string
  /** HH:mm (vazio = sem horário) */
  hora: string
  local: string
  clienteId: string | null
}

export interface Transacao {
  id: string
  tipo: TipoTransacao
  descricao: string
  categoria: string
  valor: number
  /** ISO: yyyy-MM-dd */
  data: string
  clienteId: string | null
  projetoId: string | null
}

export interface ContaReceber {
  id: string
  descricao: string
  clienteId: string | null
  valor: number
  venc: string
  status: 'pendente' | 'recebido'
}

export interface ContaPagar {
  id: string
  descricao: string
  fornecedor: string
  valor: number
  venc: string
  status: 'pendente' | 'pago'
}

export interface ContaFixa {
  id: string
  descricao: string
  categoria: string
  valor: number
  /** dia do mês (1-31) */
  dia: number
  ativa: boolean
}

export interface Contrato {
  id: string
  titulo: string
  clienteId: string
  valor: number
  /** modelo com variáveis {agencia} {cliente} {evento} {data} {local} {valor} */
  texto: string
  status: StatusContrato
  criado: string
  assinadoEm: string | null
  assinadoPor: string | null
  ip: string | null
}

export interface ItemCatalogo {
  id: string
  nome: string
  tipo: TipoCatalogo
  categoria: string
  /** duração em minutos (null = não se aplica) */
  duracao: number | null
  /** fotos incluídas (null = opcional) */
  fotos: number | null
  descricao: string
  preco: number
  custo: number
  despesas: number
  capa: string | null
}

export interface FotoItem {
  id: string
  nome: string
  /** URL de exibição: thumbnail do Drive (pública) ou dataURL local */
  url: string
  /** id do arquivo no Google Drive (quando a foto veio do Drive/Fotos) */
  driveId?: string
  /** URL de download direto (Drive) */
  downloadUrl?: string
}

export interface Galeria {
  id: string
  titulo: string
  clienteId: string
  fotos: FotoItem[]
  /** ids das fotos escolhidas pelo cliente */
  selecionadas: string[]
  /** Avaliação explícita; ausência = sem avaliação. */
  feedback?: Record<string, 'gostei' | 'nao_gostei'>
  criado: string
}

export interface Entrega {
  id: string
  titulo: string
  clienteId: string
  projetoId: string | null
  mensagem: string
  fotos: FotoItem[]
  criado: string
  /** link personalizado da entrega (parte da URL pública) */
  slug?: string
  /** avaliação do cliente por foto: 'gostei' | 'nao_gostei' */
  feedback?: Record<string, 'gostei' | 'nao_gostei'>
  /** link da pasta no Drive onde o backup foi enviado */
  driveLink?: string
  driveEnviado?: boolean
}

export interface Categoria { id: string; nome: string }
export interface Etapa { id: string; label: string; cor: string }
export interface Etiqueta { id: string; nome: string; cor: string }

export interface ConfigSinal {
  ativo: boolean
  valor: number
  tipoChave: string
  chave: string
  nomeRecebedor: string
  cidade: string
  politica: string
  /** confirmação automática via Olhares Pay (mockado) */
  autoConfirmar: boolean
}

export interface ConfigAgendamento {
  ativo: boolean
  slug: string
  /** fuso horário IANA, ex.: America/Fortaleza */
  tz: string
  servico: {
    nome: string
    /** minutos */
    duracao: number
    preco: number
    local: string
    catalogoId: string | null
  }
  /** janelas por dia da semana (0=domingo … 6=sábado), ex.: { 1: ['08:00-12:00'] } */
  horarios: Record<number, string[]>
  sinal: ConfigSinal
}

export interface Configuracoes {
  nomeAgencia: string
  logo: string | null
  metaMensal: number
  saldoInicial: number
  tema: 'escuro' | 'claro'
  pix: { tipo: string; chave: string; nome: string; cidade: string }
  olharesPay: boolean
  googleAgenda: boolean
  googleDrive: boolean
  /** Client ID OAuth do Google (console.cloud.google.com) — habilita a integração real do Drive */
  googleDriveClientId: string
  agendamento: ConfigAgendamento
  primeirosPassosDispensado?: boolean
}

export interface Listas {
  categorias: Categoria[]
  etapas: Etapa[]
  etiquetas: Etiqueta[]
}

/** Estrutura completa de dados do app */
export interface Banco {
  configuracoes: Configuracoes
  listas: Listas
  clientes: Cliente[]
  projetos: Projeto[]
  compromissos: Compromisso[]
  transacoes: Transacao[]
  aReceber: ContaReceber[]
  aPagar: ContaPagar[]
  fixas: ContaFixa[]
  contratos: Contrato[]
  catalogo: ItemCatalogo[]
  galerias: Galeria[]
  entregas: Entrega[]
}

/** Evento consolidado usado no calendário */
export interface EventoAgenda {
  tipo: 'projeto' | 'compromisso'
  id: string
  data: string
  hora: string
  titulo: string
  clienteId: string | null
  local: string
  valor?: number
  etapa?: string
}

/** Item do menu lateral */
export interface ItemMenu {
  para: string
  rotulo: string
  icone: string
  grupo: string
}
