/* Página independente de sessão: busca somente a galeria do link.
 * No modo local, usa os dados deste navegador. Em produção, usa RPC Supabase. */
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Camera, CheckCircle2, Heart, Loader2 } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Cartao } from '@/componentes/ui'
import { LayoutPublico } from '@/componentes/Layout'
import { VisualizadorFotos } from '@/paginas/SelecaoFotosVisualizador'
import { carregarGaleriaPublica, salvarAvaliacaoGaleria } from '@/lib/galerias'
import { supabaseConfigurado } from '@/lib/supabase'
import type { Galeria } from '@/lib/tipos'

export function PublicoGaleria() {
  const { banco, atualizar, avisar } = useApp()
  const { id } = useParams()
  const [remota, setRemota] = useState<Galeria | null>(null)
  const [estudio, setEstudio] = useState<{ nome: string; logo: string }>()
  const [carregando, setCarregando] = useState(supabaseConfigurado)
  const [erro, setErro] = useState('')
  const [confirmada, setConfirmada] = useState(false)
  useEffect(() => {
    if (!supabaseConfigurado || !id) return
    let ativo = true
    setCarregando(true)
    setErro('')
    carregarGaleriaPublica(id)
      .then((dados) => {
        if (!ativo) return
        setRemota(dados?.galeria ?? null)
        setEstudio(dados?.estudio)
      })
      .catch((e) => {
        if (ativo) setErro((e as Error).message)
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [id])
  const galeria = supabaseConfigurado
    ? remota
    : banco.galerias.find((g) => g.id === id)

  return (
    <LayoutPublico
      ocultarPainel
      amplo
      estudio={estudio}
      rodape={
        <span>
          {estudio?.nome ?? banco.configuracoes.nomeAgencia} · Memórias que
          ficam.
        </span>
      }
    >
      {carregando ? (
        <div className="flex items-center justify-center gap-2 py-24 text-suave">
          <Loader2 className="size-5 animate-spin" />
          Preparando seus momentos…
        </div>
      ) : erro ? (
        <Cartao className="p-8 text-center">
          <Camera className="mx-auto mb-3 size-8 text-suave" />
          <h1 className="font-semibold">Não foi possível abrir a galeria</h1>
          <p className="mt-2 text-sm text-suave">
            Tente recarregar a página ou avise o estúdio.
          </p>
          <details className="mt-4 text-left text-xs text-suave">
            <summary>Detalhes técnicos</summary>
            {erro}
          </details>
          <button
            className="mt-5 underline"
            onClick={() => window.location.reload()}
          >
            Tentar novamente
          </button>
        </Cartao>
      ) : !galeria ? (
        <Cartao className="p-10 text-center">
          <Camera className="mx-auto mb-3 size-10 text-suave" />
          <h1 className="text-lg font-bold">Galeria não encontrada</h1>
          <p className="mt-2 text-sm text-suave">
            Confira o link com o estúdio.
          </p>
        </Cartao>
      ) : (
        <>
          <header className="pb-7 pt-3 text-center sm:pb-10 sm:pt-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-rose-400/20 bg-rose-400/5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.2em] text-rose-300">
              <Heart className="size-3" /> Sua galeria de momentos
            </span>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">
              {galeria.titulo}
            </h1>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-suave">
              Cada foto conta um pedacinho da sua história.
              <br />
              Explore, amplie e nos conte quais você mais gostou.
            </p>
            <p className="mt-3 text-xs text-suave">
              {galeria.fotos.length} fotografias · Feito com carinho para você
            </p>
          </header>
          {confirmada && (
            <div
              role="status"
              className="mb-5 flex items-center gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/5 p-4 text-sm text-emerald-400"
            >
              <CheckCircle2 className="size-5 shrink-0" />
              Suas avaliações foram enviadas! Você pode alterá-las e confirmar
              novamente.
            </div>
          )}
          <VisualizadorFotos
            key={galeria.id}
            galeria={galeria}
            modoPublico
            aoConfirmar={async (ids, feedback) => {
              await salvarAvaliacaoGaleria(galeria.id, feedback)
              if (supabaseConfigurado)
                setRemota((g) =>
                  g ? { ...g, selecionadas: ids, feedback } : g,
                )
              else
                atualizar((b) => {
                  const g = b.galerias.find((x) => x.id === galeria.id)
                  if (g) {
                    g.selecionadas = ids
                    g.feedback = feedback
                  }
                })
              setConfirmada(true)
              avisar(
                supabaseConfigurado
                  ? 'Avaliações enviadas ao estúdio!'
                  : 'Avaliações salvas neste navegador (modo local).',
              )
            }}
          />
        </>
      )}
    </LayoutPublico>
  )
}
