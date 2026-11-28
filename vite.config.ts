import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Configuração do Vite.
 * - Alias "@" aponta para a pasta src (importações curtas).
 * - host: true permite acessar o app por rede/preview externo.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': new URL('./src', import.meta.url).pathname },
  },
  server: {
    host: true,
    port: 5173,
    // permite o preview externo (ex.: *.e2b.app) — em produção não afeta a Vercel
    allowedHosts: true,
  },
  preview: { host: true, port: 4173, allowedHosts: true },
})
