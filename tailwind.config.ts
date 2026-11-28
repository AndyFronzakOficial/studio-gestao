import type { Config } from 'tailwindcss'

/**
 * Tema do Tailwind.
 * As cores "fundo / painel / elevado / linha / tinta / suave / marca" são
 * variáveis CSS (veja src/index.css) — assim o modo claro/escuro troca
 * tudo automaticamente sem duplicar classes.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        fundo: 'rgb(var(--cor-fundo) / <alpha-value>)',
        painel: 'rgb(var(--cor-painel) / <alpha-value>)',
        elevado: 'rgb(var(--cor-elevado) / <alpha-value>)',
        linha: 'rgb(var(--cor-linha) / <alpha-value>)',
        tinta: 'rgb(var(--cor-tinta) / <alpha-value>)',
        suave: 'rgb(var(--cor-suave) / <alpha-value>)',
        marca: {
          DEFAULT: 'rgb(var(--cor-marca) / <alpha-value>)',
          forte: 'rgb(var(--cor-marca-forte) / <alpha-value>)',
        },
      },
    },
  },
  plugins: [],
} satisfies Config
