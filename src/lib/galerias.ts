/* A página pública consulta somente a galeria do link e grava somente avaliações.
 * Execute supabase/atualizacao-galeria-historico.sql antes do deploy. */
import { supabase } from './supabase'
import type { Galeria } from './tipos'

export type FeedbackGaleria = Record<string, 'gostei' | 'nao_gostei'>
export async function carregarGaleriaPublica(
  id: string,
): Promise<{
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
