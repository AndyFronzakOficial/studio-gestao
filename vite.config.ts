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
  server: { host: true, port: 5173 },
  preview: { host: true, port: 4173 },
})
