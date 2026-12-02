/* A página pública consulta somente a galeria do link e grava somente avaliações.
 * Execute supabase/atualizacao-galeria-historico.sql antes do deploy. */
import { supabase } from './supabase'
import type { Cliente, Galeria } from './tipos'
import { paraLinhaSupabase } from './dadosSupabase'

export type FeedbackGaleria = Record<string, 'gostei' | 'nao_gostei'>
export async function carregarGaleriaPublica(id: string): Promise<{
  galeria: Galeria
  estudio: { nome: string; logo: string }
} | null> {
  if (!supabase) return null
  const { data, error } = await supabase.rpc('obter_galeria_publica', {
    p_id: id,
  })
  if (error)
    throw new Error(
      `${error.message}. Confira se executou a atualização SQL da galeria.`,
    )
  return data
}

export async function salvarAvaliacaoGaleria(
  id: string,
  feedback: FeedbackGaleria,
): Promise<void> {
  if (!supabase) return
  const { error } = await supabase.rpc('salvar_avaliacao_galeria', {
    p_id: id,
    p_feedback: feedback,
  })
  if (error)
    throw new Error(`${error.message}. Confira a atualização SQL da galeria.`)
}

/** Busca as avaliações recentes para o painel sem reenviar o banco inteiro. */
export async function carregarAvaliacoes(): Promise<{
  galerias: Pick<Galeria, 'id' | 'selecionadas' | 'feedback'>[]
  entregas: { id: string; feedback: FeedbackGaleria }[]
} | null> {
  if (!supabase) return null
  const { data: sessao } = await supabase.auth.getSession()
  if (!sessao.session) return null
  const [g, e] = await Promise.all([
    supabase.from('galerias').select('id,selecionadas,feedback'),
    supabase.from('entregas').select('id,feedback'),
  ])
  if (g.error) throw new Error(g.error.message)
  // Entregas antigas podem ainda não ter a coluna feedback; não bloqueia galerias.
  return { galerias: g.data ?? [], entregas: e.error ? [] : (e.data ?? []) }
}

/** Publicação explícita e idempotente, independente da sincronização global.
 * Não altera clientes já cadastrados nem avaliações de galerias existentes.
 * O chamador só libera o link após verificar a leitura pela RPC pública. */
export async function publicarGaleria(
  galeria: Galeria,
  cliente?: Cliente,
): Promise<void> {
  if (!supabase)
    throw new Error(
      'Configure o Supabase para publicar um link acessível em outros aparelhos.',
    )
  const { data, error: erroSessao } = await supabase.auth.getSession()
  if (erroSessao || !data.session)
    throw new Error('Entre com e-mail e senha do Supabase antes de publicar.')
  if (!cliente || cliente.id !== galeria.clienteId)
    throw new Error(
      'O cadastro do cliente desta galeria não foi encontrado. Restaure o cadastro antes de publicar.',
    )
  const linhaCliente = {
    id: cliente.id,
    nome: cliente.nome,
    status: cliente.status,
    email: cliente.email || '',
    telefone: cliente.telefone || '',
    nascimento: cliente.nascimento || null,
    obs: cliente.obs || '',
    infos: cliente.infos || '',
    etiquetas: cliente.etiquetas ?? [],
    precadastro: cliente.precadastro ?? false,
    ...(cliente.criado ? { criado: cliente.criado } : {}),
  }
  const { error: erroCliente } = await supabase
    .from('clientes')
    .upsert(linhaCliente, { onConflict: 'id', ignoreDuplicates: true })
  if (erroCliente)
    throw new Error(`Cadastro do cliente: ${erroCliente.message}`)
  const { error } = await supabase.from('galerias').upsert(
    paraLinhaSupabase({
      id: galeria.id,
      titulo: galeria.titulo,
      clienteId: galeria.clienteId,
      fotos: galeria.fotos,
      selecionadas: galeria.selecionadas ?? [],
      feedback: galeria.feedback ?? {},
      ...(galeria.criado ? { criado: galeria.criado } : {}),
    }),
    { onConflict: 'id', ignoreDuplicates: true },
  )
  if (error) throw new Error(`Publicação da galeria: ${error.message}`)
  const publica = await carregarGaleriaPublica(galeria.id)
  if (!publica?.galeria || publica.galeria.id !== galeria.id)
    throw new Error(
      'A gravação foi solicitada, mas a leitura pública não foi confirmada. Confira se a Vercel e o SQL usam o mesmo projeto Supabase e tente publicar novamente.',
    )
}

export async function excluirGaleriaPublicada(id: string): Promise<void> {
  if (!supabase) return
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error('Entre novamente para excluir a galeria.')
  const { error } = await supabase.from('galerias').delete().eq('id', id)
  if (error) throw new Error(error.message)
}
