/* ============================================================
   Studio Gestão — Visualizador de fotos com corações
   Usado pela Seleção de fotos (painel) e pela galeria pública.
   ============================================================ */
import { useState } from 'react'
import { Heart } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao } from '@/componentes/ui'
import type { Galeria } from '@/lib/tipos'

export function VisualizadorFotos({ galeria, modoPublico = false, aoConfirmar }: {
  galeria: Galeria
  modoPublico?: boolean
  aoConfirmar?: (ids: string[]) => void
}) {
  const { atualizar, avisar } = useApp()
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set(galeria.selecionadas))

  const alternar = (id: string) => {
    setSelecionadas(anterior => {
      const novo = new Set(anterior)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  const salvar = () => {
    if (modoPublico && aoConfirmar) {
      aoConfirmar([...selecionadas])
    } else {
      atualizar(b => {
        const alvo = b.galerias.find(g => g.id === galeria.id)
        if (alvo) alvo.selecionadas = [...selecionadas]
      })
      avisar('Seleção salva!')
    }
  }

  return (
    <div>
      <div className="columns-2 gap-2 sm:columns-3 lg:columns-4">
        {galeria.fotos.map((f, i) => {
          const escolhida = selecionadas.has(f.id)
          return (
            <button
              key={f.id}
              onClick={() => alternar(f.id)}
              className={`group relative mb-2 block w-full overflow-hidden rounded-xl transition ${escolhida ? 'ring-2 ring-marca' : ''}`}
            >
              <img src={f.url} alt={`Foto ${i + 1}`} className="w-full" loading="lazy" />
              <span className={`absolute right-2 top-2 flex size-8 items-center justify-center rounded-full backdrop-blur transition ${
                escolhida ? 'bg-red-500 text-white' : 'bg-white/85 text-slate-400 opacity-0 group-hover:opacity-100'
              }`}>
                <Heart className={`size-4 ${escolhida ? 'fill-current' : ''}`} />
              </span>
              <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white">
                {i + 1}
              </span>
            </button>
          )
        })}
        {galeria.fotos.length === 0 && <p className="py-6 text-sm text-suave">Nenhuma foto nesta galeria.</p>}
      </div>
      <div className="sticky bottom-0 mt-2 flex items-center gap-3 rounded-xl border border-linha bg-painel p-3">
        <span className="text-sm text-suave">
          <b className="text-tinta">{selecionadas.size}</b> foto(s) escolhida(s)
        </span>
        <Botao className="ml-auto" icone={<Heart className="size-4" />} onClick={salvar} disabled={selecionadas.size === 0}>
          {modoPublico ? 'Confirmar minha seleção' : 'Salvar seleção'}
        </Botao>
      </div>
    </div>
  )
}
