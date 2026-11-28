/* ============================================================
   Studio Gestão — Página pública: Entrega de fotos
   O cliente visualiza e baixa as fotos finais do ensaio.
   ============================================================ */
import { useParams } from 'react-router-dom'
import { Download, Images } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Cartao } from '@/componentes/ui'
import { LayoutPublico } from '@/componentes/Layout'
import { dataCurta } from '@/lib/formatadores'

export function PublicoEntrega() {
  const { banco } = useApp()
  const { id } = useParams()
  const entrega = banco.entregas.find(e => e.id === id)

  if (!entrega) {
    return (
      <LayoutPublico>
        <Cartao className="p-8 text-center">
          <Images className="mx-auto mb-3 size-10 text-suave" />
          <b className="text-lg">Entrega não encontrada</b>
          <p className="mt-2 text-sm text-suave">Este link expirou ou a entrega foi removida. Fale com o estúdio.</p>
        </Cartao>
      </LayoutPublico>
    )
  }

  const baixarTodas = () => {
    entrega.fotos.forEach((foto, i) => {
      const a = document.createElement('a')
      a.href = foto.url
      a.download = foto.nome || `foto-${i + 1}.jpg`
      a.click()
    })
  }

  return (
    <LayoutPublico rodape={<span>Entrega by {banco.configuracoes.nomeAgencia}</span>}>
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight md:text-2xl">{entrega.titulo}</h1>
        <p className="mt-1 text-sm text-suave">
          {entrega.fotos.length} foto(s) · entregue em {dataCurta(entrega.criado)}
        </p>
        {entrega.mensagem && (
          <Cartao className="mt-3 p-4 text-sm text-suave">{entrega.mensagem}</Cartao>
        )}
        <Botao className="mt-3" icone={<Download className="size-4" />} onClick={baixarTodas}>
          Baixar todas
        </Botao>
      </div>

      <div className="columns-2 gap-2 sm:columns-3">
        {entrega.fotos.map((foto, i) => (
          <a
            key={foto.id}
            href={foto.url}
            download={foto.nome || `foto-${i + 1}.jpg`}
            className="group relative mb-2 block overflow-hidden rounded-xl"
            title="Baixar foto"
          >
            <img src={foto.url} alt={`Foto ${i + 1}`} className="w-full transition group-hover:opacity-90" loading="lazy" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/35">
              <span className="flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-800 opacity-0 transition group-hover:opacity-100">
                <Download className="size-3.5" /> Baixar
              </span>
            </span>
          </a>
        ))}
      </div>
    </LayoutPublico>
  )
}
