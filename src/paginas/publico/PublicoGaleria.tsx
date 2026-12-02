/* ============================================================
   Studio Gestão — Página pública: Galeria de seleção
   O cliente vê as fotos num layout bonito, marca as favoritas
   e confirma. A seleção volta para o painel do estúdio.
   ============================================================ */
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { Camera, CheckCircle2, Heart } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Cartao } from '@/componentes/ui'
import { LayoutPublico } from '@/componentes/Layout'
import { VisualizadorFotos } from '@/paginas/SelecaoFotosVisualizador'
import { cliente } from '@/lib/consultas'

export function PublicoGaleria() {
  const { banco, atualizar, avisar } = useApp()
  const { id } = useParams()
  const galeria = banco.galerias.find(g => g.id === id)
  const [confirmada, setConfirmada] = useState(false)

  if (!galeria) {
    return (
      <LayoutPublico>
        <Cartao className="p-8 text-center">
          <Camera className="mx-auto mb-3 size-10 text-suave" />
          <b className="text-lg">Galeria não encontrada</b>
          <p className="mt-2 text-sm text-suave">Este link expirou ou a galeria foi removida. Fale com o estúdio.</p>
        </Cartao>
      </LayoutPublico>
    )
  }

  const clienteGaleria = cliente(banco, galeria.clienteId)

  return (
    <LayoutPublico rodape={<span>Galeria by {banco.configuracoes.nomeAgencia}</span>}>
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight md:text-2xl">{galeria.titulo}</h1>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-suave">
          <Heart className="size-4 text-red-400" />
          Toque nas fotos que você mais gostou — o estúdio recebe sua seleção na hora.
        </p>
        {clienteGaleria && <p className="mt-1 text-xs text-suave">Olá, {clienteGaleria.nome.split(' ')[0]}!</p>}
      </div>

      {confirmada && (
        <Cartao className="mb-4 border-emerald-500/40 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
            <CheckCircle2 className="size-5" />
            Seleção enviada! O estúdio já recebeu suas {galeria.selecionadas.length} foto(s) escolhida(s).
          </p>
        </Cartao>
      )}

      <Cartao className="p-4">
        <VisualizadorFotos
          galeria={galeria}
          modoPublico
          aoConfirmar={ids => {
            atualizar(b => {
              const alvo = b.galerias.find(g => g.id === galeria.id)
              if (alvo) alvo.selecionadas = ids
            })
            setConfirmada(true)
            avisar('Seleção confirmada! Obrigada.')
          }}
        />
      </Cartao>
    </LayoutPublico>
  )
}
