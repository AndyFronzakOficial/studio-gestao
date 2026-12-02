/* ============================================================
   Studio Gestão — Sincronização com o Supabase
   Estratégia simples e robusta para v1:
   - carregar(): baixa todas as tabelas e monta o Banco
   - enviar():   sobe o Banco completo (upsert + remoção dos
                 registros que saíram do app)
   Para volume de um estúdio pequeno é mais que suficiente.
   Evoluções futuras (realtime / sync granular) estão no README.
   ============================================================ */
import { supabase } from './supabase'
import type { Banco } from './tipos'

/** converte camelCase → snake_case (padrão das colunas no Supabase) */
function paraSnake(obj: Record<string, unknown>): Record<string, unknown> {
  const saida: Record<string, unknown> = {}
  for (const [chave, valor] of Object.entries(obj)) {
    saida[chave.replace(/[A-Z]/g, letra => '_' + letra.toLowerCase())] = valor
  }
  return saida
}

/** converte snake_case → camelCase */
function paraCamel<T>(obj: Record<string, unknown>): T {
  const saida: Record<string, unknown> = {}
  for (const [chave, valor] of Object.entries(obj)) {
    saida[chave.replace(/_([a-z])/g, (_, letra: string) => letra.toUpperCase())] = valor
  }
  return saida as T
}

/** mapa: campo do Banco → tabela no Supabase */
const MAPA_TABELAS: Array<{ chave: keyof Banco; tabela: string }> = [
  { chave: 'clientes', tabela: 'clientes' },
  { chave: 'projetos', tabela: 'projetos' },
  { chave: 'compromissos', tabela: 'compromissos' },
  { chave: 'transacoes', tabela: 'transacoes' },
  { chave: 'aReceber', tabela: 'a_receber' },
  { chave: 'aPagar', tabela: 'a_pagar' },
  { chave: 'fixas', tabela: 'contas_fixas' },
  { chave: 'contratos', tabela: 'contratos' },
  { chave: 'catalogo', tabela: 'catalogo_itens' },
  { chave: 'galerias', tabela: 'galerias' },
  { chave: 'entregas', tabela: 'entregas' },
]

/** baixa tudo do Supabase e monta o Banco (null se vazio/erro) */
export async function carregarDoSupabase(): Promise<Banco | null> {
  if (!supabase) return null
  const banco = {} as Banco

  for (const { chave, tabela } of MAPA_TABELAS) {
    const { data, error } = await supabase.from(tabela).select('*')
    if (error) throw new Error(`${tabela}: ${error.message}`)
    ;(banco as unknown as Record<string, unknown>)[chave as string] = (data ?? []).map(l => paraCamel(l))
  }

  const { data: configRow, error: erroConfig } = await supabase
    .from('configuracoes').select('dados').eq('id', 1).maybeSingle()
  if (erroConfig) throw new Error(`configuracoes: ${erroConfig.message}`)

  if (configRow?.dados) {
    const dados = configRow.dados as { configuracoes: Banco['configuracoes']; listas: Banco['listas'] }
    banco.configuracoes = dados.configuracoes
    banco.listas = dados.listas
  }
  return banco
}

/** sobe o Banco completo para o Supabase */
export async function enviarParaSupabase(banco: Banco): Promise<void> {
  if (!supabase) throw new Error('Supabase não configurado')
  // Uma página pública nunca deve executar a sincronização global do painel.
  const { data: sessao } = await supabase.auth.getSession()
  if (!sessao.session || window.location.pathname.startsWith('/publico/')) return

  for (const { chave, tabela } of MAPA_TABELAS) {
    const linhas = banco[chave] as unknown as Array<Record<string, unknown>>
    const idsLocais = linhas.map(l => String(l.id))

    // 1) remover registros que existiam lá e não existem mais aqui
    const { data: remotas } = await supabase.from(tabela).select('id')
    const idsRemotas = (remotas ?? []).map(r => String(r.id))
    const paraRemover = idsRemotas.filter(id => !idsLocais.includes(id))
    if (paraRemover.length) {
      const { error } = await supabase.from(tabela).delete().in('id', paraRemover)
      if (error) throw new Error(`${tabela} (remover): ${error.message}`)
    }

    // 2) upsert de tudo
    if (linhas.length) {
      // Não sobrescreve avaliações que o cliente acabou de enviar em outro
      // aparelho com o estado antigo do painel. Novos registros recebem tudo;
      // registros existentes deixam as avaliações exclusivamente para a RPC.
      const novos = linhas.filter(l => !idsRemotas.includes(String(l.id)))
      const existentes = linhas.filter(l => idsRemotas.includes(String(l.id)))
      for (const grupo of [novos, existentes]) {
        if (!grupo.length) continue
        const corpo = grupo.map(l => {
          const row = paraSnake(l)
          if (grupo === existentes && (tabela === 'galerias' || tabela === 'entregas')) {
            delete row.feedback
            if (tabela === 'galerias') delete row.selecionadas
          }
          return row
        })
        const { error } = await supabase.from(tabela).upsert(corpo)
        if (error) throw new Error(`${tabela} (upsert): ${error.message}`)
      }
    }
  }

  // 3) configurações + listas em uma linha jsonb
  const { error } = await supabase.from('configuracoes').upsert({
    id: 1,
    dados: { configuracoes: banco.configuracoes, listas: banco.listas },
    atualizado_em: new Date().toISOString(),
  })
  if (error) throw new Error(`configuracoes: ${error.message}`)
}
