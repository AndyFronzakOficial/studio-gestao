/* Galeria responsiva: destaque, grade social e lightbox acessível.
 * Gostei/Não gostei são explícitos; sem avaliação não significa rejeição. */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Expand,
  Heart,
  ImageOff,
  Loader2,
  ThumbsDown,
  X,
} from 'lucide-react'
import { Botao } from '@/componentes/ui'
import { useApp } from '@/contexto/ContextoApp'
import { salvarAvaliacaoGaleria } from '@/lib/galerias'
import type { FotoItem, Galeria } from '@/lib/tipos'

export type Avaliacoes = Record<string, 'gostei' | 'nao_gostei'>
export function avaliacoesDaGaleria(g: Galeria): Avaliacoes {
  return {
    ...Object.fromEntries(g.selecionadas.map((id) => [id, 'gostei' as const])),
    ...g.feedback,
  }
}

export function ImagemGaleria({
  foto,
  className = '',
  prioridade = false,
}: {
  foto: FotoItem
  className?: string
  prioridade?: boolean
}) {
  const [erro, setErro] = useState(false)
  useEffect(() => setErro(false), [foto.url])
  if (erro)
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-elevado p-4 text-center text-xs text-suave ${className}`}
      >
        <ImageOff className="size-6" />
        <span>Não foi possível carregar esta foto.</span>
        <button className="underline" onClick={() => setErro(false)}>
          Tentar novamente
        </button>
      </div>
    )
  return (
    <img
      src={foto.url}
      alt={foto.nome}
      className={className}
      loading={prioridade ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setErro(true)}
      draggable={false}
    />
  )
}

export function VisualizadorFotos({
  galeria,
  modoPublico = false,
  aoConfirmar,
}: {
  galeria: Galeria
  modoPublico?: boolean
  aoConfirmar?: (ids: string[], feedback: Avaliacoes) => Promise<void> | void
}) {
  const { atualizar, avisar } = useApp()
  const [feedback, setFeedback] = useState<Avaliacoes>(() =>
    avaliacoesDaGaleria(galeria),
  )
  const [indice, setIndice] = useState(0)
  const [ampliada, setAmpliada] = useState(false)
  const [filtro, setFiltro] = useState('todas')
  const [salvando, setSalvando] = useState(false)
  const [alterado, setAlterado] = useState(false)
  const inicioToque = useRef<{ x: number; y: number } | null>(null)
  const dialogo = useRef<HTMLDivElement>(null)
  const total = galeria.fotos.length
  const foto = galeria.fotos[indice]
  const gostei = Object.keys(feedback).filter((id) => feedback[id] === 'gostei')
  const naoGostei = Object.values(feedback).filter(
    (v) => v === 'nao_gostei',
  ).length
  const mover = (delta: number) => setIndice((i) => (i + delta + total) % total)

  useEffect(() => {
    if (!alterado) setFeedback(avaliacoesDaGaleria(galeria))
  }, [galeria.feedback, galeria.selecionadas, alterado])

  useEffect(() => {
    if (!ampliada) return
    const anterior = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogo.current?.focus()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAmpliada(false)
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        setIndice((i) => (i + 1) % total)
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        setIndice((i) => (i - 1 + total) % total)
      }
      if (e.key === 'Tab') {
        const itens = dialogo.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href]',
        )
        if (!itens?.length) return
        const primeiro = itens[0],
          ultimo = itens[itens.length - 1]
        if (
          e.shiftKey &&
          (document.activeElement === primeiro ||
            document.activeElement === dialogo.current)
        ) {
          e.preventDefault()
          ultimo.focus()
        } else if (
          !e.shiftKey &&
          (document.activeElement === ultimo ||
            document.activeElement === dialogo.current)
        ) {
          e.preventDefault()
          primeiro.focus()
        }
      }
    }
    document.addEventListener('keydown', tecla)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', tecla)
      anterior?.focus()
    }
  }, [ampliada, total])

  const avaliar = (id: string, valor: 'gostei' | 'nao_gostei') => {
    setFeedback((atual) => {
      const proximo = { ...atual }
      if (proximo[id] === valor) delete proximo[id]
      else proximo[id] = valor
      return proximo
    })
    setAlterado(true)
  }
  const salvar = async () => {
    setSalvando(true)
    try {
      if (modoPublico && aoConfirmar) await aoConfirmar(gostei, feedback)
      else {
        await salvarAvaliacaoGaleria(galeria.id, feedback)
        atualizar((b) => {
          const g = b.galerias.find((x) => x.id === galeria.id)
          if (g) {
            g.selecionadas = gostei
            g.feedback = feedback
          }
        })
        avisar('Avaliações salvas!')
      }
      setAlterado(false)
    } catch (erro) {
      avisar(`Não foi possível enviar: ${(erro as Error).message}`, 'erro')
    } finally {
      setSalvando(false)
    }
  }
  const botoes = (f: FotoItem, grande = false) => (
    <div className={`flex gap-2 ${grande ? 'justify-center' : ''}`}>
      <button
        type="button"
        disabled={salvando}
        aria-label={`Gostei de ${f.nome}`}
        aria-pressed={feedback[f.id] === 'gostei'}
        onClick={() => avaliar(f.id, 'gostei')}
        className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${feedback[f.id] === 'gostei' ? 'bg-rose-500 text-white' : 'bg-elevado text-suave hover:text-rose-400'}`}
      >
        <Heart
          className={`size-4 ${feedback[f.id] === 'gostei' ? 'fill-current' : ''}`}
        />{' '}
        Gostei
      </button>
      <button
        type="button"
        disabled={salvando}
        aria-label={`Não gostei de ${f.nome}`}
        aria-pressed={feedback[f.id] === 'nao_gostei'}
        onClick={() => avaliar(f.id, 'nao_gostei')}
        className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition ${feedback[f.id] === 'nao_gostei' ? 'bg-amber-500 text-black' : 'bg-elevado text-suave hover:text-amber-400'}`}
      >
        <ThumbsDown className="size-4" /> Não gostei
      </button>
    </div>
  )
  const gesto = {
    onTouchStart: (e: React.TouchEvent) => {
      inicioToque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const inicio = inicioToque.current
      inicioToque.current = null
      if (!inicio || total < 2) return
      const dx = e.changedTouches[0].clientX - inicio.x,
        dy = e.changedTouches[0].clientY - inicio.y
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy))
        mover(dx < 0 ? 1 : -1)
    },
  }
  if (!total)
    return (
      <div className="rounded-3xl border border-linha p-10 text-center text-suave">
        As fotos desta galeria serão disponibilizadas em breve.
      </div>
    )

  return (
    <div className="space-y-7">
      <section
        aria-label="Carrossel de fotos"
        className="overflow-hidden rounded-3xl border border-linha bg-painel shadow-xl"
      >
        <div
          className="relative bg-black"
          {...gesto}
          style={{ touchAction: 'pan-y' }}
        >
          <button
            className="block w-full"
            aria-label={`Ampliar ${foto.nome}`}
            onClick={() => setAmpliada(true)}
          >
            <ImagemGaleria
              foto={foto}
              prioridade
              className="h-[360px] w-full object-contain sm:h-[520px]"
            />
          </button>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/75 to-transparent" />
          <span className="absolute bottom-4 left-5 text-xs font-semibold text-white">
            {String(indice + 1).padStart(2, '0')}{' '}
            <span className="text-white/60">
              / {String(total).padStart(2, '0')}
            </span>
          </span>
          <button
            onClick={() => setAmpliada(true)}
            aria-label="Ampliar foto"
            className="absolute right-4 top-4 rounded-full bg-black/50 p-3 text-white"
          >
            <Expand className="size-4" />
          </button>
          {total > 1 && (
            <>
              <button
                onClick={() => mover(-1)}
                aria-label="Foto anterior"
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-3 text-white hover:bg-black/80"
              >
                <ArrowLeft className="size-5" />
              </button>
              <button
                onClick={() => mover(1)}
                aria-label="Próxima foto"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-3 text-white hover:bg-black/80"
              >
                <ArrowRight className="size-5" />
              </button>
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="max-w-[240px] truncate text-sm font-semibold">
              {foto.nome}
            </p>
            <p className="mt-1 text-xs text-suave">
              Deslize para explorar · Toque para ampliar
            </p>
          </div>
          <div className="w-full sm:w-72">{botoes(foto)}</div>
        </div>
      </section>

      <section aria-label="Todas as fotos">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Seus melhores momentos</h2>
            <p className="text-xs text-suave">
              Veja cada detalhe e marque o que achou.
            </p>
          </div>
          <select
            aria-label="Filtrar fotos por avaliação"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            className="rounded-xl border border-linha bg-painel p-2.5 text-xs"
          >
            <option value="todas">Todas ({total})</option>
            <option value="gostei">Gostei ({gostei.length})</option>
            <option value="nao_gostei">Não gostei ({naoGostei})</option>
            <option value="pendentes">
              Sem avaliação ({total - Object.keys(feedback).length})
            </option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-4">
          {galeria.fotos.map((f, i) => {
            if (
              filtro === 'pendentes'
                ? !!feedback[f.id]
                : filtro !== 'todas' && feedback[f.id] !== filtro
            )
              return null
            return (
              <article
                key={f.id}
                className={`overflow-hidden rounded-2xl border bg-painel ${feedback[f.id] === 'gostei' ? 'border-rose-500/60' : feedback[f.id] === 'nao_gostei' ? 'border-amber-500/60' : 'border-linha'}`}
              >
                <button
                  className="group relative block aspect-square w-full overflow-hidden"
                  aria-label={`Ver foto ${i + 1}: ${f.nome}`}
                  onClick={() => {
                    setIndice(i)
                    setAmpliada(true)
                  }}
                >
                  <ImagemGaleria
                    foto={f}
                    className="size-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2 py-1 text-[10px] text-white">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <Expand className="absolute right-2 top-2 size-4 text-white drop-shadow" />
                </button>
                <div className="space-y-2 p-2 sm:p-3">
                  <p className="truncate text-[11px] text-suave">{f.nome}</p>
                  <div className="galeria-acoes">{botoes(f)}</div>
                </div>
              </article>
            )
          })}
        </div>
        {!galeria.fotos.some(
          (f) =>
            filtro === 'todas' ||
            (filtro === 'pendentes'
              ? !feedback[f.id]
              : feedback[f.id] === filtro),
        ) && (
          <p className="py-10 text-center text-sm text-suave">
            Nenhuma foto neste filtro.
          </p>
        )}
      </section>

      <div
        className="sticky bottom-3 z-20 flex flex-wrap items-center gap-3 rounded-2xl border border-linha bg-painel/95 p-4 shadow-2xl backdrop-blur-xl"
        role="status"
      >
        <div className="mr-auto">
          <p className="text-sm font-semibold">
            {gostei.length} gostei{' '}
            <span className="text-suave">· {naoGostei} não gostei</span>
          </p>
          <p className="mt-1 text-[11px] text-suave">
            {alterado
              ? 'Alterações ainda não enviadas.'
              : 'Confirme para enviar suas avaliações ao estúdio.'}
          </p>
        </div>
        <Botao
          onClick={() => void salvar()}
          disabled={salvando}
          icone={
            salvando ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Check className="size-4" />
            )
          }
        >
          {salvando
            ? 'Enviando…'
            : modoPublico
              ? 'Confirmar avaliações'
              : 'Salvar avaliações'}
        </Botao>
      </div>

      {ampliada &&
        createPortal(
          <div
            ref={dialogo}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="Foto ampliada"
            className="fixed inset-0 z-[500] flex flex-col bg-[#05070b] text-white outline-none"
          >
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 p-4">
              <div className="min-w-0">
                <p className="truncate text-sm">{foto.nome}</p>
                <span className="text-xs text-white/50">
                  {indice + 1} de {total} · Use as setas ou deslize
                </span>
              </div>
              <button
                aria-label="Fechar foto ampliada"
                onClick={() => setAmpliada(false)}
                className="rounded-full bg-white/10 p-3"
              >
                <X className="size-5" />
              </button>
            </header>
            <div
              className="relative flex min-h-0 flex-1 items-center justify-center"
              {...gesto}
              style={{ touchAction: 'pan-y pinch-zoom' }}
            >
              <ImagemGaleria
                foto={foto}
                prioridade
                className="h-full w-full object-contain"
              />
              {total > 1 && (
                <>
                  <button
                    aria-label="Foto anterior"
                    onClick={() => mover(-1)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-3 sm:left-6"
                  >
                    <ArrowLeft className="size-6" />
                  </button>
                  <button
                    aria-label="Próxima foto"
                    onClick={() => mover(1)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/60 p-3 sm:right-6"
                  >
                    <ArrowRight className="size-6" />
                  </button>
                </>
              )}
            </div>
            <footer className="shrink-0 border-t border-white/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="mx-auto max-w-sm">
                {botoes(foto, true)}
                <button
                  className="mt-3 w-full py-2 text-xs text-white/60"
                  onClick={() => setAmpliada(false)}
                >
                  Voltar à galeria e confirmar avaliações
                </button>
              </div>
            </footer>
          </div>,
          document.body,
        )}
    </div>
  )
}
