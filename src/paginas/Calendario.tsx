/* ============================================================
   Studio Gestão — Calendário
   Mês completo estilo Google Agenda: feriados, eventos por dia,
   badge de valor, filtros por categoria, busca, sincronização
   .ics com o Google, visões mês/semana/lista e modo compacto.
   ============================================================ */
import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CalendarDays, ChevronLeft, ChevronRight, Copy, Download, ExternalLink, List, MoreHorizontal,
  Plus, RefreshCw, Search, Upload, Eye,
} from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Cartao, Entrada, Insignia, MenuTresPontos } from '@/componentes/ui'
import { ModalCompromisso } from '@/componentes/modais'
import { clienteNome, diasLivresDoMes, eventosDoMes, valorDoDia } from '@/lib/consultas'
import { dataLonga, hojeISO, mesAtual, mesTitulo, moedaCurta, moeda, novoId, numero } from '@/lib/formatadores'
import { feriadoISO } from '@/lib/feriados'
import { gerarICS, lerArquivoTexto, lerICS } from '@/lib/arquivos'
import { copiarTexto, urlPublico } from '@/lib/compartilhar'
import type { Compromisso, EventoAgenda } from '@/lib/tipos'

type Visao = 'mes' | 'semana' | 'lista'

export function Calendario() {
  const { banco, atualizar, avisar, mesRef, setMesRef } = useApp()
  const navegar = useNavigate()

  const [visao, setVisao] = useState<Visao>('mes')
  const [busca, setBusca] = useState('')
  const [compacto, setCompacto] = useState(false)
  const [mostrarVagas, setMostrarVagas] = useState(false)
  const [categoriasAtivas, setCategoriasAtivas] = useState<Set<string>>(new Set())
  const [compromissoEdicao, setCompromissoEdicao] = useState<Compromisso | null>(null)
  const [novoCompromissoData, setNovoCompromissoData] = useState<string | null>(null)
  const inputICS = useRef<HTMLInputElement>(null)

  /* ---- navegação entre meses ---- */
  const mudarMes = (delta: number) => {
    const [ano, mes] = mesRef.split('-').map(Number)
    const d = new Date(ano, mes - 1 + delta, 1)
    setMesRef(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  /* ---- eventos do mês com filtros ---- */
  const eventos = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    let evs = eventosDoMes(banco, mesRef)
    if (termo) {
      evs = evs.filter(e => {
        const cliente = e.clienteId ? clienteNome(banco, e.clienteId).toLowerCase() : ''
        return e.titulo.toLowerCase().includes(termo) || e.local.toLowerCase().includes(termo) || cliente.includes(termo)
      })
    }
    if (categoriasAtivas.size > 0) {
      evs = evs.filter(e => {
        if (e.tipo === 'compromisso') return true
        const p = banco.projetos.find(x => x.id === e.id)
        return p && categoriasAtivas.has(p.categoriaId)
      })
    }
    return evs
  }, [banco, mesRef, busca, categoriasAtivas])

  /* contagem por categoria (chips) */
  const contagemCategorias = useMemo(() => {
    const evs = eventosDoMes(banco, mesRef)
    return banco.listas.categorias.map(c => ({
      ...c,
      n: evs.filter(e => e.tipo === 'projeto' && banco.projetos.find(p => p.id === e.id)?.categoriaId === c.id).length,
    }))
  }, [banco, mesRef])

  /* valores do rodapé */
  const evsMes = eventosDoMes(banco, mesRef)
  const ensaios = evsMes.filter(e => e.tipo === 'projeto')
  const valorMes = ensaios.reduce((s, e) => s + (e.valor ?? 0), 0)
  const aReceberMes = banco.projetos
    .filter(p => p.data.slice(0, 7) === mesRef)
    .flatMap(p => p.parcelas)
    .filter(x => !x.paga && x.venc.slice(0, 7) === mesRef)
    .reduce((s, x) => s + x.valor, 0)
  const diasLivres = diasLivresDoMes(banco, mesRef)

  /* grade do mês (células, incluindo dias de outros meses) */
  const celulas = useMemo(() => {
    const [ano, mes] = mesRef.split('-').map(Number)
    const primeiro = new Date(ano, mes - 1, 1)
    const totalDias = new Date(ano, mes, 0).getDate()
    const inicio = primeiro.getDay()
    const linhas = Math.ceil((inicio + totalDias) / 7)
    const celulas: Array<{ iso: string; doMes: boolean }> = []
    for (let i = 0; i < linhas * 7; i++) {
      const d = new Date(ano, mes - 1, 1 - inicio + i)
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      celulas.push({ iso, doMes: d.getMonth() === mes - 1 })
    }
    return celulas
  }, [mesRef])

  const eventosPorDia = useMemo(() => {
    const mapa = new Map<string, EventoAgenda[]>()
    eventos.forEach(e => {
      const lista = mapa.get(e.data) ?? []
      lista.push(e)
      mapa.set(e.data, lista)
    })
    return mapa
  }, [eventos])

  /* semana para a visão semanal (semana do dia 15 do mês selecionado) */
  const diasSemana = useMemo(() => {
    const [ano, mes] = mesRef.split('-').map(Number)
    const d = new Date(ano, mes - 1, Math.min(15, new Date(ano, mes, 0).getDate()))
    d.setDate(d.getDate() - d.getDay())
    return Array.from({ length: 7 }, (_, i) => {
      const x = new Date(d)
      x.setDate(x.getDate() + i)
      return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
    })
  }, [mesRef])

  /* ---- ações do menu ---- */
  const sincronizarGoogle = () => {
    gerarICS('studio-gestao-agenda.ics', eventos.map(e => ({ titulo: e.titulo, data: e.data, hora: e.hora || '09:00', local: e.local })))
    avisar('Arquivo .ics baixado! Importe no Google Agenda (Configurações → Importar e exportar).')
  }

  const importarGoogle = async (arquivo: File) => {
    const texto = await lerArquivoTexto(arquivo)
    const eventosImportados = lerICS(texto)
    if (!eventosImportados.length) { avisar('Nenhum evento encontrado no arquivo.', 'erro'); return }
    atualizar(b => {
      eventosImportados.forEach(ev => {
        b.compromissos.push({ id: novoId(), titulo: ev.titulo, data: ev.data, hora: '', local: ev.local, clienteId: null })
      })
    })
    avisar(`${eventosImportados.length} evento(s) importado(s) do Google!`)
  }

  const alturaCelula = compacto ? 'min-h-[84px]' : 'min-h-[108px]'

  return (
    <div>
      {/* ---------- cabeçalho ---------- */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navegar('/')}
            className="rounded-lg p-2 text-suave transition hover:bg-elevado hover:text-tinta md:hidden"
            aria-label="Voltar ao dashboard"
          >
            <CalendarDays className="size-5" />
          </button>
          <h1 className="text-xl font-bold tracking-tight md:text-2xl">{mesTitulo(mesRef)}</h1>
          <div className="flex gap-1">
            <button onClick={() => mudarMes(-1)} className="rounded-lg p-2 text-suave transition hover:bg-elevado hover:text-tinta" aria-label="Mês anterior">
              <ChevronLeft className="size-[18px]" />
            </button>
            <button onClick={() => mudarMes(1)} className="rounded-lg p-2 text-suave transition hover:bg-elevado hover:text-tinta" aria-label="Próximo mês">
              <ChevronRight className="size-[18px]" />
            </button>
          </div>
          <Botao tamanho="pequeno" variante="contorno" onClick={() => setMesRef(mesAtual())}>Hoje</Botao>

          {/* visões */}
          <div className="ml-1 flex gap-1 rounded-xl bg-elevado p-1">
            {([
              { id: 'mes', rotulo: 'Mês' },
              { id: 'semana', rotulo: 'Semana' },
              { id: 'lista', rotulo: 'Lista' },
            ] as Array<{ id: Visao; rotulo: string }>).map(v => (
              <button
                key={v.id}
                onClick={() => setVisao(v.id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${visao === v.id ? 'bg-marca text-white' : 'text-suave hover:text-tinta'}`}
              >
                {v.rotulo}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* chips de categoria com contagem */}
          <div className="flex max-w-full gap-1.5 overflow-x-auto pb-1">
            {contagemCategorias.map(c => {
              const ativo = categoriasAtivas.has(c.id)
              return (
                <button
                  key={c.id}
                  onClick={() => setCategoriasAtivas(a => {
                    const n = new Set(a)
                    if (n.has(c.id)) n.delete(c.id)
                    else n.add(c.id)
                    return n
                  })}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-bold transition ${
                    ativo ? 'border-marca bg-marca/15 text-marca' : 'border-linha bg-painel text-suave hover:text-tinta'
                  }`}
                >
                  <span className="size-2 rounded-full" style={{ background: ativo ? 'rgb(var(--cor-marca))' : 'rgb(var(--cor-suave))' }} />
                  {c.nome} {c.n > 0 && <span>({c.n})</span>}
                </button>
              )
            })}
          </div>

          <div className="relative min-w-[160px] flex-1 sm:max-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-suave" />
            <Entrada value={busca} onChange={e => setBusca(e.target.value)} placeholder="Cliente, ensaio ou local" className="pl-9" />
          </div>

          <Insignia cor={banco.configuracoes.googleAgenda ? 'verde' : 'cinza'}>
            {banco.configuracoes.googleAgenda ? 'Google' : 'Local'}
          </Insignia>

          <MenuTresPontos
            titulo="Opções do calendário"
            itens={[
              { rotulo: 'Agendamento online', icone: <ExternalLink className="size-4" />, aoClicar: () => navegar('/agendamento') },
              { rotulo: 'Sincronizar com Google (.ics)', icone: <Download className="size-4" />, aoClicar: sincronizarGoogle },
              { rotulo: 'Importar do Google (.ics)', icone: <Upload className="size-4" />, aoClicar: () => inputICS.current?.click() },
              { rotulo: 'Novo compromisso', icone: <Plus className="size-4" />, separadorAntes: true, aoClicar: () => setNovoCompromissoData(hojeISO()) },
              { rotulo: 'Novo ensaio (projeto)', icone: <CalendarDays className="size-4" />, aoClicar: () => navegar('/projetos?novo=1') },
            ]}
          />
          <Botao icone={<Plus className="size-4" />} onClick={() => navegar('/projetos?novo=1')}>Novo ensaio</Botao>
        </div>
      </div>

      {/* input invisível para importar .ics */}
      <input
        ref={inputICS}
        type="file"
        accept=".ics,text/calendar"
        className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) void importarGoogle(f); e.target.value = '' }}
      />

      {/* ---------- visão MÊS ---------- */}
      {visao === 'mes' && (
        <Cartao className="overflow-hidden p-0">
          <div className="grid grid-cols-7 border-b border-linha bg-elevado/60">
            {['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'].map(d => (
              <div key={d} className="px-2 py-2 text-center text-[11px] font-bold tracking-widest text-suave">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {celulas.map((celula, i) => {
              const evs = eventosPorDia.get(celula.iso) ?? []
              const feriado = feriadoISO(celula.iso)
              const ehHoje = celula.iso === hojeISO()
              const valor = valorDoDia(banco, celula.iso)
              const vaga = celula.doMes && evs.length === 0 && mostrarVagas
              return (
                <div
                  key={i}
                  className={`relative border-b border-linha/60 px-1.5 py-1.5 [&:nth-child(7n)]:border-r-0 [&:nth-child(7n+1)]:border-l-0 ${alturaCelula} border-l border-r border-t-0 border-linha/50 ${
                    vaga ? 'ring-1 ring-inset ring-emerald-500/40' : ''
                  } ${!celula.doMes ? 'opacity-45' : ''}`}
                >
                  <div className="flex items-start justify-between">
                    <span className={`flex size-6 items-center justify-center rounded-full text-xs font-bold ${ehHoje ? 'bg-marca text-white' : 'text-suave'}`}>
                      {Number(celula.iso.slice(8, 10))}
                    </span>
                    {valor > 0 && !celula.doMes === false && (
                      <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400 tabular">
                        {moedaCurta(valor)}
                      </span>
                    )}
                  </div>
                  {feriado && <p className="mt-0.5 truncate text-[10px] font-bold text-amber-400">{feriado}</p>}
                  <div className="mt-1 flex flex-col gap-0.5">
                    {evs.slice(0, compacto ? 1 : 3).map(ev => (
                      <button
                        key={`${ev.tipo}-${ev.id}`}
                        onClick={() => {
                          if (ev.tipo === 'projeto') navegar(`/projetos?editar=${ev.id}`)
                          else {
                            const c = banco.compromissos.find(x => x.id === ev.id)
                            if (c) setCompromissoEdicao(c)
                          }
                        }}
                        className={`truncate rounded px-1.5 py-0.5 text-left text-[11px] font-semibold ${
                          ev.tipo === 'projeto' ? 'bg-marca/15 text-marca hover:bg-marca/25' : 'bg-amber-500/15 text-amber-400 hover:bg-amber-500/25'
                        }`}
                        title={ev.titulo}
                      >
                        {ev.hora ? `${ev.hora} ` : ''}{ev.titulo}
                      </button>
                    ))}
                    {evs.length > (compacto ? 1 : 3) && (
                      <button onClick={() => setNovoCompromissoData(celula.iso)} className="px-1 text-left text-[10px] font-bold text-suave hover:text-marca">
                        +{evs.length - (compacto ? 1 : 3)} mais
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          {/* rodapé */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-linha bg-elevado/40 px-3 py-2 text-xs text-suave">
            <span><b className="text-tinta">{numero(ensaios.length)}</b> ensaio(s)</span>
            <span>no mês <b className="text-tinta tabular">{moeda(valorMes)}</b></span>
            <span>a receber <b className="text-tinta tabular">{moeda(aReceberMes)}</b></span>
            <span><b className="text-tinta">{numero(diasLivres)}</b> dias livres</span>
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={() => setMostrarVagas(v => !v)}
                className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold transition ${mostrarVagas ? 'bg-emerald-500/15 text-emerald-400' : 'text-suave hover:text-tinta'}`}
              >
                <Eye className="size-3.5" /> Vagas
              </button>
              <span className="hidden text-[10px] sm:inline">muda de período</span>
              <div className="flex gap-1 rounded-full bg-painel p-0.5">
                <button onClick={() => setCompacto(true)} className={`rounded-full px-2.5 py-1 text-xs font-bold ${compacto ? 'bg-marca text-white' : 'text-suave'}`}>Compacto</button>
                <button onClick={() => setCompacto(false)} className={`rounded-full px-2.5 py-1 text-xs font-bold ${!compacto ? 'bg-marca text-white' : 'text-suave'}`}>Confortável</button>
              </div>
            </div>
          </div>
        </Cartao>
      )}

      {/* ---------- visão SEMANA ---------- */}
      {visao === 'semana' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {diasSemana.map(iso => {
            const evs = (eventosPorDia.get(iso) ?? []).slice()
            const ehHoje = iso === hojeISO()
            return (
              <Cartao key={iso} className={`p-3 ${ehHoje ? 'border-marca' : ''}`}>
                <div className="mb-2 flex items-center justify-between">
                  <b className={`text-sm ${ehHoje ? 'text-marca' : ''}`}>{dataLonga(iso).replace('sábado, ', 'sáb, ').split(',')[0]}, {Number(iso.slice(8, 10))}</b>
                  <button onClick={() => setNovoCompromissoData(iso)} className="rounded-lg p-1 text-suave hover:text-marca" title="Novo compromisso no dia">
                    <Plus className="size-4" />
                  </button>
                </div>
                <div className="flex flex-col gap-1.5">
                  {evs.length === 0 && <p className="text-xs text-suave">Livre</p>}
                  {evs.map(ev => (
                    <button
                      key={`${ev.tipo}-${ev.id}`}
                      onClick={() => ev.tipo === 'projeto' ? navegar(`/projetos?editar=${ev.id}`) : setCompromissoEdicao(banco.compromissos.find(c => c.id === ev.id) ?? null)}
                      className={`rounded-lg px-2 py-1.5 text-left text-xs font-semibold ${ev.tipo === 'projeto' ? 'bg-marca/15 text-marca' : 'bg-amber-500/15 text-amber-400'}`}
                    >
                      <b className="block">{ev.hora || 'livre'}</b>
                      {ev.titulo}
                    </button>
                  ))}
                </div>
              </Cartao>
            )
          })}
        </div>
      )}

      {/* ---------- visão LISTA ---------- */}
      {visao === 'lista' && (
        <Cartao className="p-4">
          <div className="flex flex-col">
            {eventos.length === 0 && <p className="py-6 text-center text-sm text-suave">Nenhum evento neste mês.</p>}
            {eventos.map(ev => (
              <button
                key={`${ev.tipo}-${ev.id}`}
                onClick={() => ev.tipo === 'projeto' ? navegar(`/projetos?editar=${ev.id}`) : setCompromissoEdicao(banco.compromissos.find(c => c.id === ev.id) ?? null)}
                className="flex items-center gap-3 border-b border-linha/60 py-2.5 text-left last:border-0 hover:bg-elevado/50"
              >
                <span className="w-24 shrink-0 text-xs font-bold text-suave">{dataLonga(ev.data).split(',')[0]}, {Number(ev.data.slice(8, 10))}/{ev.data.slice(5, 7)}</span>
                <Insignia cor={ev.tipo === 'projeto' ? 'azul' : 'ambar'}>{ev.tipo === 'projeto' ? 'ensaio' : 'compromisso'}</Insignia>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{ev.titulo}</span>
                <span className="hidden text-xs text-suave sm:block">{ev.hora || 'livre'}</span>
              </button>
            ))}
          </div>
        </Cartao>
      )}

      <ModalCompromisso aberto={novoCompromissoData !== null} aoFechar={() => setNovoCompromissoData(null)} dataFixa={novoCompromissoData ?? undefined} />
      <ModalCompromisso aberto={compromissoEdicao !== null} aoFechar={() => setCompromissoEdicao(null)} inicial={compromissoEdicao} />
    </div>
  )
}
