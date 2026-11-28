/* ============================================================
   Studio Gestão — Cliente do Supabase
   Se as variáveis VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
   estiverem preenchidas no .env, o app sincroniza com o Supabase.
   Sem elas, roda em modo local (localStorage) — perfeito para demo.
   ============================================================ */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY

/** true quando o Supabase está configurado */
export const supabaseConfigurado = Boolean(url && chave)

/** instância do cliente (null no modo local) */
export const supabase: SupabaseClient | null = supabaseConfigurado
  ? createClient(url as string, chave as string)
  : null
