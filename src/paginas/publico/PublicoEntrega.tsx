/* ============================================================
   Studio Gestão — Página pública: Entrega de fotos
   Mobile-first: o cliente abre pelo celular, vê as fotos num
   layout bonito, abre em tela cheia (com swipe), e marca em
   cada foto 👍 Gostei / 👎 Não gostei — o feedback volta
   direto para o painel do estúdio.
   ============================================================ */
import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Camera, CheckCircle2, ChevronLeft, ChevronRight, Heart, Images, ThumbsDown, ThumbsUp, X } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Cartao } from '@/componentes/ui'
import { LayoutPublico } from '@/componentes/Layout'
import { cliente } from '@/lib/consultas'
import { supabase } from '@/lib/supabase'
import { dataCurta } from '@/lib/formatadores'
import { Cloud, Download } from 'lucide-react'
import type { Entrega } from '@/lib/tipos'

type Avaliacao = 'gostei' | 'nao_gostei'

export function PublicoEntrega() {
  const { banco, atualizar, avisar } = useApp()
  const { id } = useParams()

  /* localiza a entrega pelo slug personalizado (ou pelo id) */
  const entrega = useMemo(
    () => banco.entregas.find(e => (e.slug ?? e.id) === id) ?? null,
    [banco.entregas, id],
  )

  /* avaliação local (sincronizada ao clicar) */
  const [avaliacoes, setAvaliacoes] = useState<Record<string, Avaliacao>>({})
  const [confirmado, setConfirmado] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [toqueX, setToqueX] = useState<number | null>(null)

  /* visualizador em tela cheia */
  const [aberta, setAberta] = useState<number | null>(null)

  useEffect(() => {
    if (entrega) setAvaliacoes({ ...(entrega.feedback ?? {}) })
  }, [entrega])

  /* teclado no visualizador */
  useEffect(() => {
    if (aberta === null || !entrega) return
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberta(null)
      if (e.key === 'ArrowRight') setAberta(a => (a === null ? a : Math.min(entrega.fotos.length - 1, a + 1)))
      if (e.key === 'ArrowLeft') setAberta(a => (a === null ? a : Math.max(0, a - 1)))
    }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [aberta, entrega])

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

  const clienteEntrega = cliente(banco, entrega.clienteId)
  const primeiroNome = clienteEntrega?.nome.split(' ')[0] ?? ''

  const avaliadas = entrega.fotos.filter(f => avaliacoes[f.id]).length
  const gostei = entrega.fotos.filter(f => avaliacoes[f.id] === 'gostei').length
  const naoGostei = entrega.fotos.filter(f => avaliacoes[f.id] === 'nao_gostei').length

  /* melhor endereço para baixar: arquivo original no Drive (downloadUrl) */
  const urlDownload = (foto: Entrega['fotos'][number]) => foto.downloadUrl ?? foto.url

  const baixarTodas = () => {
    entrega.fotos.forEach((foto, i) => {
      const a = document.createElement('a')
      a.href = urlDownload(foto)
      a.download = foto.nome || `foto-${i + 1}.jpg`
      a.target = '_blank'
      a.rel = 'noreferrer'
      a.click()
    })
  }
  const temDownload = Boolean(entrega.driveLink) || entrega.fotos.some(f => f.downloadUrl)

  /** marca 👍/👎 e envia na hora para o estúdio */
  const avaliar = async (fotoId: string, valor: Avaliacao) => {
    if (salvando) return
    const novo: Record<string, Avaliacao> = { ...avaliacoes }
    if (novo[fotoId] === valor) delete novo[fotoId] // tocar de novo remove
    else novo[fotoId] = valor
    setSalvando(true)
    try {
      if (supabase) {
        const { data, error } = await supabase.from('entregas').update({ feedback: novo }).eq('id', entrega.id).select('id')
        if (error) throw error
        if (!data?.length) throw new Error('Entrega não encontrada ou sem permissão.')
      }
    } catch (erro) {
      avisar(`Não foi possível enviar: ${(erro as Error).message}`, 'erro')
      return
    } finally { setSalvando(false) }
    setAvaliacoes(novo)
    setConfirmado(true)
    atualizar(b => {
      const alvo = b.entregas.find(x => x.id === entrega.id)
      if (alvo) alvo.feedback = novo
    })
    avisar('Sua avaliação foi enviada ao estúdio!')
  }

  /* swipe no visualizador */
  const aoTocarInicio = (x: number) => setToqueX(x)
  const aoTocarFim = (x: number) => {
    if (toqueX === null || !entrega) return
    const delta = x - toqueX
    if (delta > 60) setAberta(a => (a === null ? a : Math.max(0, a - 1)))
    if (delta < -60) setAberta(a => (a === null ? a : Math.min(entrega.fotos.length - 1, a + 1)))
    setToqueX(null)
  }

  return (
    <LayoutPublico rodape={<span>Entrega exclusiva · {banco.configuracoes.nomeAgencia}</span>}>
      {/* ---------- capa personalizada ---------- */}
      <Cartao className="mb-4 overflow-hidden p-0">
        <div className="bg-gradient-to-br from-[rgb(var(--cor-marca))] to-[rgb(var(--cor-marca-forte))] px-5 pb-6 pt-7 text-white">
          {banco.configuracoes.logo ? (
            <img src={banco.configuracoes.logo} alt="Logo" className="mb-3 size-12 rounded-xl border border-white/30 object-cover" />
          ) : (
            <span className="mb-3 flex size-12 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <Camera className="size-6" />
            </span>
          )}
          <p className="text-xs font-bold uppercase tracking-widest text-white/70">{banco.configuracoes.nomeAgencia}</p>
          <h1 className="mt-1 text-2xl font-extrabold leading-tight tracking-tight">
            {primeiroNome ? `Olá, ${primeiroNome}!` : 'Suas fotos estão prontas'}
          </h1>
          <p className="mt-0.5 text-sm font-semibold text-white/90">{entrega.titulo}</p>
          {entrega.mensagem && <p className="mt-3 rounded-xl bg-white/10 p-3 text-sm leading-relaxed text-white/90 backdrop-blur">{entrega.mensagem}</p>}
        </div>

        {/* barra de progresso das avaliações */}
        <div className="flex items-center gap-3 px-5 py-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-linha">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${entrega.fotos.length ? (avaliadas / entrega.fotos.length) * 100 : 0}%` }}
            />
          </div>
          <small className="shrink-0 text-xs font-bold text-suave tabular">
            {avaliadas}/{entrega.fotos.length} avaliadas
            {gostei + naoGostei > 0 && (
              <span className="ml-2">
                <ThumbsUp className="mb-0.5 inline size-3 text-emerald-400" /> {gostei}
                {' '}<ThumbsDown className="mb-0.5 inline size-3 text-red-400" /> {naoGostei}
              </span>
            )}
          </small>
        </div>
        {confirmado && (
          <p className="flex items-center gap-1.5 border-t border-linha px-5 py-2 text-xs font-semibold text-emerald-400">
            <CheckCircle2 className="size-3.5" /> Suas escolhas já foram enviadas ao estúdio. Pode mudar quando quiser!
          </p>
        )}
      </Cartao>

      {/* ---------- grade de fotos (masonry mobile) ---------- */}
      <div className="columns-2 gap-2 sm:columns-3">
        {entrega.fotos.map((foto, i) => {
          const marcada = avaliacoes[foto.id]
          return (
            <button
              key={foto.id}
              onClick={() => setAberta(i)}
              className="group relative mb-2 block w-full overflow-hidden rounded-xl bg-elevado"
            >
              <img src={foto.url} alt={`Foto ${i + 1}`} className="w-full" loading="lazy" />
              {/* número */}
              <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white">
                {i + 1}
              </span>
              {/* selo do feedback na capa */}
              {marcada && (
                <span
                  className={`absolute right-2 top-2 flex size-8 items-center justify-center rounded-full shadow-lg ${
                    marcada === 'gostei' ? 'bg-emerald-500' : 'bg-red-500'
                  }`}
                >
                  {marcada === 'gostei' ? <ThumbsUp className="size-4 text-white" /> : <ThumbsDown className="size-4 text-white" />}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <p className="mt-4 text-center text-xs text-suave">
        Toque em uma foto para abrir em tela cheia e marcar o que você achou.
      </p>

      {/* ---------- downloads (fotos no Drive do estúdio) ---------- */}
      {temDownload && (
        <Cartao className="mt-4 p-5">
          <b className="text-sm">Quer levar as fotos com você?</b>
          <p className="mt-0.5 text-xs text-suave">Baixe em qualidade original — cada foto abre em uma nova aba.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {entrega.driveLink && (
              <a href={entrega.driveLink} target="_blank" rel="noreferrer">
                <Botao variante="suave" icone={<Cloud className="size-4" />}>Abrir pasta no Drive</Botao>
              </a>
            )}
            <Botao variante="contorno" icone={<Download className="size-4" />} onClick={baixarTodas}>
              Baixar todas
            </Botao>
          </div>
        </Cartao>
      )}

      {/* ---------- visualizador em tela cheia ---------- */}
      {aberta !== null && entrega.fotos[aberta] && (
        <div
          className="fixed inset-0 z-[400] flex flex-col bg-black/95 backdrop-blur-sm"
          onTouchStart={e => aoTocarInicio(e.touches[0].clientX)}
          onTouchEnd={e => aoTocarFim(e.changedTouches[0].clientX)}
        >
          {/* topo */}
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <b className="text-sm tabular">{aberta + 1} de {entrega.fotos.length}</b>
            <button onClick={() => setAberta(null)} className="rounded-full bg-white/10 p-2 transition hover:bg-white/20" aria-label="Fechar">
              <X className="size-5" />
            </button>
          </div>

          {/* foto */}
          <div className="flex flex-1 items-center justify-center overflow-hidden px-2">
            <img
              src={entrega.fotos[aberta].url}
              alt={`Foto ${aberta + 1}`}
              className="max-h-full max-w-full rounded-xl object-contain"
            />
          </div>

          {/* navegação */}
          <div className="flex items-center justify-center gap-4 py-2">
            <button
              onClick={() => setAberta(a => (a === null ? a : Math.max(0, a - 1)))}
              disabled={aberta === 0}
              className="rounded-full bg-white/10 p-3 text-white transition enabled:hover:bg-white/20 disabled:opacity-30"
              aria-label="Foto anterior"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              onClick={() => setAberta(a => (a === null ? a : Math.min(entrega.fotos.length - 1, a + 1)))}
              disabled={aberta === entrega.fotos.length - 1}
              className="rounded-full bg-white/10 p-3 text-white transition enabled:hover:bg-white/20 disabled:opacity-30"
              aria-label="Próxima foto"
            >
              <ChevronRight className="size-5" />
            </button>
          </div>

          {/* feedback */}
          <div className="px-4 pb-6 pt-1">
            <p className="mb-2 text-center text-xs font-semibold text-white/70">O que você achou desta foto?</p>
            <div className="mx-auto flex max-w-xs gap-3">
              <button
                onClick={() => avaliar(entrega.fotos[aberta].id, 'gostei')}
                className={`flex flex-1 items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold transition active:scale-95 ${
                  avaliacoes[entrega.fotos[aberta].id] === 'gostei'
                    ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <ThumbsUp className="size-5" /> Gostei
              </button>
              <button
                onClick={() => avaliar(entrega.fotos[aberta].id, 'nao_gostei')}
                className={`flex flex-1 items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold transition active:scale-95 ${
                  avaliacoes[entrega.fotos[aberta].id] === 'nao_gostei'
                    ? 'bg-red-500 text-white shadow-lg shadow-red-500/30'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                <ThumbsDown className="size-5" /> Não gostei
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-white/50">Deslize para o lado para trocar de foto</p>
          </div>
        </div>
      )}
    </LayoutPublico>
  )
}
