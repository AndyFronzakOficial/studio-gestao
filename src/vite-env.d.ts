/// <reference types="vite/client" />

/** Variáveis de ambiente do projeto (arquivo .env na raiz). */
interface ImportMetaEnv {
  /** URL do projeto Supabase (Dashboard → Settings → API) */
  readonly VITE_SUPABASE_URL?: string
  /** Chave pública anônima do Supabase */
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
