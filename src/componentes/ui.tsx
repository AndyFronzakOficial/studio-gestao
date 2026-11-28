/* ============================================================
   Studio Gestão — Biblioteca de componentes de interface
   Tudo em português: Botao, Cartao, Entrada, Selecao, Modal...
   ============================================================ */
import {
  useEffect, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react'
import { Info, MoreHorizontal, X } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Menu } from 'lucide-react'

/* ================= Botão ================= */
type VarianteBotao = 'primario' | 'contorno' | 'suave' | 'perigo' | 'fantasma' | 'sucesso'
interface PropsBotao extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBotao
  tamanho?: 'pequeno' | 'medio'
  icone?: ReactNode
}

const classesVariante: Record<VarianteBotao, string> = {
  primario: 'bg-marca text-white hover:bg-marca-forte shadow-lg shadow-marca/25',
  contorno: 'border border-linha bg-painel text-tinta hover:bg-elevado',
  suave: 'bg-marca/15 text-marca hover:bg-marca/25',
  perigo: 'bg-red-500/15 text-red-400 hover:bg-red-500/25',
  fantasma: 'text-suave hover:bg-elevado hover:text-tinta',
  sucesso: 'bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25',
}

export function Botao({ variante = 'primario', tamanho = 'medio', icone, className = '', children, ...resto }: PropsBotao) {
  const tamanhoClasse = tamanho === 'pequeno' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm'
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${tamanhoClasse} ${classesVariante[variante]} ${className}`}
      {...resto}
    >
      {icone}
      {children}
    </button>
  )
}

/* ================= Cartão ================= */
export function Cartao({ className = '', children, aoClicar }: { className?: string; children: ReactNode; aoClicar?: () => void }) {
  return (
    <div
      onClick={aoClicar}
      className={`rounded-2xl border border-linha bg-painel ${aoClicar ? 'cursor-pointer transition hover:border-marca/50' : ''} ${className}`}
    >
      {children}
    </div>
  )
}

/* ================= Campos de formulário ================= */
const classeCampo =
  'w-full rounded-lg border border-linha bg-fundo px-3 py-2 text-sm text-tinta outline-none transition focus:border-marca focus:ring-2 focus:ring-marca/25'

export function Entrada(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${classeCampo} ${props.className ?? ''}`} />
}

export function Selecao(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${classeCampo} ${props.className ?? ''}`} />
}

export function AreaTexto(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${classeCampo} min-h-[80px] resize-y ${props.className ?? ''}`} />
}

export function Campo({ rotulo, dica, className = '', children }: { rotulo: string; dica?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-suave">{rotulo}</label>
      {children}
      {dica && <p className="mt-1 text-xs text-suave">{dica}</p>}
    </div>
  )
}

/* ================= Insignia (etiqueta de status) ================= */
const coresInsignia: Record<string, string> = {
  azul: 'bg-blue-500/15 text-blue-400',
  verde: 'bg-emerald-500/15 text-emerald-400',
  vermelha: 'bg-red-500/15 text-red-400',
  ambar: 'bg-amber-500/15 text-amber-400',
  amarela: 'bg-yellow-500/15 text-yellow-400',
  violeta: 'bg-violet-500/15 text-violet-400',
  cinza: 'bg-suave/15 text-suave',
}

export function Insignia({ cor = 'azul', children, className = '' }: { cor?: keyof typeof coresInsignia; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold ${coresInsignia[cor]} ${className}`}>
      {children}
    </span>
  )
}

/* ================= Abas ================= */
export function Abas({ itens, valor, aoMudar }: { itens: Array<{ id: string; rotulo: string }>; valor: string; aoMudar: (id: string) => void }) {
  return (
    <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-elevado p-1">
      {itens.map(i => (
        <button
          key={i.id}
          onClick={() => aoMudar(i.id)}
          className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${
            valor === i.id ? 'bg-marca text-white shadow' : 'text-suave hover:text-tinta'
          }`}
        >
          {i.rotulo}
        </button>
      ))}
    </div>
  )
}

/* ================= Interruptor (switch) ================= */
export function Interruptor({ valor, aoMudar }: { valor: boolean; aoMudar: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={valor}
      onClick={() => aoMudar(!valor)}
      className={`relative h-6 w-10 shrink-0 rounded-full transition ${valor ? 'bg-emerald-500' : 'bg-linha'}`}
    >
      <span
        className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${valor ? 'left-[18px]' : 'left-0.5'}`}
      />
    </button>
  )
}

/* ================= Vazio ================= */
export function Vazio({ icone, titulo, texto, acao }: { icone?: ReactNode; titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
      {icone && <div className="opacity-40">{icone}</div>}
      <b className="text-tinta">{titulo}</b>
      {texto && <p className="max-w-sm text-sm text-suave">{texto}</p>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  )
}

/* ================= Menu de 3 pontos ================= */
export interface ItemMenuPainel {
  rotulo: string
  icone?: ReactNode
  perigo?: boolean
  separadorAntes?: boolean
  aoClicar: () => void
}

export function MenuTresPontos({ itens, titulo }: { itens: ItemMenuPainel[]; titulo?: string }) {
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!aberto) return
    const fechar = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('mousedown', fechar)
    return () => document.removeEventListener('mousedown', fechar)
  }, [aberto])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setAberto(a => !a)}
        title={titulo ?? 'Mais opções'}
        aria-label={titulo ?? 'Mais opções'}
        className="inline-flex size-8 items-center justify-center rounded-lg text-suave transition hover:bg-elevado hover:text-tinta"
      >
        <MoreHorizontal className="size-[18px]" />
      </button>
      {aberto && (
        <div className="absolute right-0 z-40 mt-1 min-w-[230px] rounded-xl border border-linha bg-painel p-1.5 shadow-2xl">
          {itens.map((item, i) => (
            <div key={i}>
              {item.separadorAntes && <div className="my-1 h-px bg-linha" />}
              <button
                onClick={() => { setAberto(false); item.aoClicar() }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
                  item.perigo ? 'text-red-400 hover:bg-red-500/10' : 'text-tinta hover:bg-elevado'
                }`}
              >
                {item.icone}
                {item.rotulo}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/* ================= Modal ================= */
export function Modal({
  aberto, aoFechar, titulo, children, rodape, largura = 'md',
}: {
  aberto: boolean
  aoFechar: () => void
  titulo: string
  children: ReactNode
  rodape?: ReactNode
  largura?: 'md' | 'lg' | 'xl'
}) {
  useEffect(() => {
    if (!aberto) return
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar() }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [aberto, aoFechar])

  if (!aberto) return null
  const larguras = { md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }

  return (
    <div className="fixed inset-0 z-[200] flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm" onClick={aoFechar}>
      <div
        className={`mt-6 mb-10 w-full ${larguras[largura]} rounded-2xl border border-linha bg-painel shadow-2xl`}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-linha px-5 py-3.5">
          <h3 className="font-bold">{titulo}</h3>
          <button onClick={aoFechar} className="rounded-lg p-1.5 text-suave transition hover:bg-elevado hover:text-tinta" aria-label="Fechar">
            <X className="size-[18px]" />
          </button>
        </div>
        <div className="p-5">{children}</div>
        {rodape && <div className="flex justify-end gap-2 border-t border-linha px-5 py-3.5">{rodape}</div>}
      </div>
    </div>
  )
}

/* ================= Janela de confirmação ================= */
export function JanelaConfirmar({
  aberto, titulo, texto, rotuloAcao = 'Excluir', perigo = true, aoConfirmar, aoCancelar,
}: {
  aberto: boolean
  titulo: string
  texto: string
  rotuloAcao?: string
  perigo?: boolean
  aoConfirmar: () => void
  aoCancelar: () => void
}) {
  return (
    <Modal aberto={aberto} aoFechar={aoCancelar} titulo={titulo} largura="md">
      <p className="text-sm text-suave">{texto}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Botao variante="contorno" onClick={aoCancelar}>Cancelar</Botao>
        <Botao variante={perigo ? 'perigo' : 'primario'} onClick={aoConfirmar}>{rotuloAcao}</Botao>
      </div>
    </Modal>
  )
}

/* ================= Dica (nota informativa) ================= */
export function Dica({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`flex items-start gap-2 rounded-lg bg-elevado px-3 py-2.5 text-xs text-suave ${className}`}>
      <Info className="mt-0.5 size-3.5 shrink-0" />
      <div>{children}</div>
    </div>
  )
}

/* ================= Cabeçalho de página ================= */
export function CabecalhoPagina({ titulo, sub, acoes }: { titulo: string; sub?: string; acoes?: ReactNode }) {
  const { alternarMenuMobile } = useApp()
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <button
          onClick={() => alternarMenuMobile(true)}
          className="mt-1 rounded-lg border border-linha bg-painel p-2 text-suave md:hidden"
          aria-label="Abrir menu"
        >
          <Menu className="size-5" />
        </button>
        <div>
          <h1 className="text-xl font-bold tracking-tight md:text-2xl">{titulo}</h1>
          {sub && <p className="mt-0.5 text-sm text-suave">{sub}</p>}
        </div>
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </div>
  )
}

/* ================= Contador de caracteres ================= */
export function Contador({ valor, maximo }: { valor: number; maximo: number }) {
  return <span className="text-[11px] font-normal text-suave">{valor}/{maximo}</span>
}
