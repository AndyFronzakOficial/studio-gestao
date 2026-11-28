/* ============================================================
   Studio Gestão — Página pública: Agendamento
   O cliente escolhe o serviço, o dia, o horário, preenche os
   dados e paga o sinal por Pix. Cria cliente + projeto +
   compromisso no painel do estúdio automaticamente.
   ============================================================ */
import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { CalendarDays, Check, Clock, Copy, MapPin, PartyPopper } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada, Insignia, AreaTexto } from '@/componentes/ui'
import { LayoutPublico } from '@/componentes/Layout'
import { dataLonga, hojeISO, novoId, diaSemanaCurto, moeda } from '@/lib/formatadores'
import { copiarTexto } from '@/lib/compartilhar'
import { gerarICS } from '@/lib/arquivos'
import { eventosDoDia } from '@/lib/consultas'
import type { Cliente } from '@/lib/tipos'

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

function paraMinutos(hora: string): number {
  const [h, m] = (hora || '0:0').split(':').map(Number)
  return h * 60 + (m || 0)
}

function paraHora(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function PublicoAgendar() {
  const { banco, atualizar, avisar } = useApp()
  const { slug } = useParams()
  const ag = banco.configuracoes.agendamento

  const naoEncontrado = Boolean(slug && slug !== ag.slug)
  const [diaEscolhido, setDiaEscolhido] = useState<string | null>(null)
  const [horaEscolhida, setHoraEscolhida] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [email, setEmail] = useState('')
  const [obs, setObs] = useState('')
  const [confirmouSinal, setConfirmouSinal] = useState(false)
  const [finalizado, setFinalizado] = useState<{ data: string; hora: string } | null>(null)
  const [erro, setErro] = useState('')

  /* próximos 30 dias com janelas configuradas */
  const diasDisponiveis = useMemo(() => {
    const dias: string[] = []
    const base = new Date(hojeISO() + 'T12:00:00')
    for (let i = 1; i <= 30; i++) {
      const d = new Date(base)
      d.setDate(d.getDate() + i)
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      if ((ag.horarios[d.getDay()] ?? []).length > 0) dias.push(iso)
    }
    return dias
  }, [ag.horarios])

  /* horários livres do dia escolhido */
  const slots = useMemo(() => {
    if (!diaEscolhido) return []
    const diaSemana = new Date(diaEscolhido + 'T12:00:00').getDay()
    const janelas = ag.horarios[diaSemana] ?? []
    const ocupados = eventosDoDia(banco, diaEscolhido)
    const livres: string[] = []
    const passo = 30
    for (const janela of janelas) {
      const [ini, fim] = janela.split('-').map(paraMinutos)
      for (let t = ini; t + ag.servico.duracao <= fim; t += passo) {
        const hora = paraHora(t)
        const fimSlot = t + ag.servico.duracao
        const conflita = ocupados.some(ev => {
          const inicioEv = paraMinutos(ev.hora || '00:00')
          const fimEv = inicioEv + (ev.tipo === 'projeto' ? 120 : 60)
          return inicioEv < fimSlot && fimEv > t
        })
        if (!conflita) livres.push(hora)
      }
    }
    return livres
  }, [diaEscolhido, ag, banco])

  const localServico = ag.servico.local || 'Local a combinar'

  const confirmar = () => {
    setErro('')
    if (!nome.trim()) { setErro('Informe seu nome completo.'); return }
    if (!telefone.trim()) { setErro('Informe seu WhatsApp.'); return }
    if (!diaEscolhido || !horaEscolhida) { setErro('Escolha o dia e o horário.'); return }
    if (ag.sinal.ativo && !confirmouSinal) { setErro('Confirme o pagamento do sinal para segurar o horário.'); return }

    const pagoSinal = ag.sinal.ativo && confirmouSinal
    const primeiroNome = nome.trim().split(/\s+/)[0]

    atualizar(b => {
      /* cliente: reusa se telefone já existe */
      let cliente = b.clientes.find(c => c.telefone.replace(/\D/g, '') === telefone.replace(/\D/g, ''))
      if (!cliente) {
        cliente = {
          id: novoId(), nome: nome.trim(), status: 'ativo', email, telefone,
          nascimento: '', obs, infos: '', etiquetas: [], precadastro: false, criado: hojeISO(),
        }
        b.clientes.push(cliente)
      } else if (obs) {
        cliente.obs = cliente.obs ? `${cliente.obs} | ${obs}` : obs
      }

      /* projeto */
      const valor = ag.servico.preco
      const sinal = ag.sinal.ativo ? ag.sinal.valor : 0
      b.projetos.push({
        id: novoId(),
        titulo: `${ag.servico.nome} · ${primeiroNome}`,
        clienteId: cliente.id,
        categoriaId: b.listas.categorias.find(c => c.nome === 'Ensaio')?.id ?? '',
        data: diaEscolhido!,
        hora: horaEscolhida!,
        duracao: `${Math.round(ag.servico.duracao / 60)}h`,
        local: localServico,
        etapa: 'agendado',
        proximaAcao: 'Confirmar presença com o cliente',
        valorTotal: valor,
        entrada: sinal || valor,
        forma: sinal > 0 && sinal < valor ? '2x' : 'avista',
        syncGoogle: false,
        custos: [],
        parcelas: sinal > 0 && sinal < valor
          ? [
              { label: 'Sinal', valor: sinal, venc: hojeISO(), paga: pagoSinal },
              { label: 'Parcela 1/1', valor: Math.max(0, valor - sinal), venc: diaEscolhido!, paga: false },
            ]
          : [{ label: 'Pagamento único', valor, venc: diaEscolhido!, paga: pagoSinal }],
        criado: hojeISO(),
      })

      /* compromisso */
      b.compromissos.push({
        id: novoId(), titulo: `${ag.servico.nome} · ${primeiroNome}`,
        data: diaEscolhido!, hora: horaEscolhida!, local: localServico, clienteId: cliente.id,
      })

      /* receita do sinal */
      if (pagoSinal) {
        b.transacoes.push({
          id: novoId(), tipo: 'receita', descricao: `Sinal — ${ag.servico.nome} · ${primeiroNome}`,
          categoria: 'Sinal', valor: sinal, data: hojeISO(), clienteId: cliente.id, projetoId: null,
        })
      }
    })

    setFinalizado({ data: diaEscolhido!, hora: horaEscolhida! })
  }

  /* ---------- página não encontrada ---------- */
  if (naoEncontrado) {
    return (
      <LayoutPublico>
        <Cartao className="p-8 text-center">
          <b className="text-lg">Página não encontrada</b>
          <p className="mt-2 text-sm text-suave">Este link de agendamento não existe ou foi desativado. Confirme o endereço com o estúdio.</p>
        </Cartao>
      </LayoutPublico>
    )
  }

  /* ---------- confirmação final ---------- */
  if (finalizado) {
    return (
      <LayoutPublico>
        <Cartao className="p-8 text-center">
          <span className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <PartyPopper className="size-8" />
          </span>
          <h2 className="text-xl font-bold">Agendamento confirmado!</h2>
          <p className="mt-2 text-sm text-suave">
            {ag.servico.nome} · {dataLonga(finalizado.data)} às {finalizado.hora}
          </p>
          <p className="mt-1 text-sm text-suave">{localServico}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Botao
              variante="contorno"
              onClick={() => gerarICS('meu-ensaio.ics', [{
                titulo: `${ag.servico.nome} — ${banco.configuracoes.nomeAgencia}`,
                data: finalizado.data, hora: finalizado.hora, local: localServico,
              }])}
            >
              Salvar na minha agenda (.ics)
            </Botao>
          </div>
          <p className="mt-5 text-xs text-suave">
            Qualquer imprevisto, fale com o {banco.configuracoes.nomeAgencia}. Até logo!
          </p>
        </Cartao>
      </LayoutPublico>
    )
  }

  /* ---------- formulário ---------- */
  return (
    <LayoutPublico>
      {!ag.ativo && (
        <Cartao className="mb-4 border-amber-500/40 p-4 text-sm text-amber-400">
          A página de agendamento está em modo rascunho. Publique no painel para clientes reais agendarem.
        </Cartao>
      )}

      {/* serviço */}
      <Cartao className="mb-4 p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-marca/15 text-marca">
            <CalendarDays className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <b className="text-base">{ag.servico.nome}</b>
            <p className="text-xs text-suave">
              {ag.servico.duracao >= 60 ? `${Math.floor(ag.servico.duracao / 60)}h${ag.servico.duracao % 60 ? String(ag.servico.duracao % 60).padStart(2, '0') : ''}` : `${ag.servico.duracao} min`}
              {' · '}{localServico}
            </p>
          </div>
          <b className="text-lg text-marca tabular">{moeda(ag.servico.preco)}</b>
        </div>
      </Cartao>

      {/* dias */}
      <Cartao className="mb-4 p-5">
        <b className="mb-3 block text-sm">1. Escolha o dia</b>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {diasDisponiveis.map(iso => (
            <button
              key={iso}
              onClick={() => { setDiaEscolhido(iso); setHoraEscolhida(null) }}
              className={`flex w-[52px] shrink-0 flex-col items-center rounded-xl border py-2.5 transition ${
                diaEscolhido === iso ? 'border-marca bg-marca text-white' : 'border-linha bg-fundo hover:border-marca/60'
              }`}
            >
              <small className={`text-[10px] font-bold uppercase ${diaEscolhido === iso ? 'text-white/80' : 'text-suave'}`}>
                {DIAS[new Date(iso + 'T12:00:00').getDay()]}
              </small>
              <b className="text-lg">{Number(iso.slice(8, 10))}</b>
            </button>
          ))}
          {diasDisponiveis.length === 0 && <p className="text-sm text-suave">Sem dias configurados. O estúdio precisa definir os horários no painel.</p>}
        </div>

        {/* horários */}
        {diaEscolhido && (
          <div className="mt-4 border-t border-linha pt-4">
            <b className="mb-3 block text-sm">2. Escolha o horário — {dataLonga(diaEscolhido)}</b>
            <div className="flex flex-wrap gap-2">
              {slots.map(hora => (
                <button
                  key={hora}
                  onClick={() => setHoraEscolhida(hora)}
                  className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                    horaEscolhida === hora ? 'border-marca bg-marca text-white' : 'border-linha bg-fundo hover:border-marca/60'
                  }`}
                >
                  {hora}
                </button>
              ))}
              {slots.length === 0 && <p className="text-sm text-suave">Nenhum horário livre neste dia. Tente outro.</p>}
            </div>
          </div>
        )}
      </Cartao>

      {/* dados */}
      {diaEscolhido && horaEscolhida && (
        <Cartao className="mb-4 p-5">
          <b className="mb-3 block text-sm">3. Seus dados</b>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome completo *">
              <Entrada value={nome} onChange={e => setNome(e.target.value)} placeholder="Seu nome" />
            </Campo>
            <Campo rotulo="WhatsApp *">
              <Entrada value={telefone} onChange={e => setTelefone(e.target.value)} placeholder="(88) 99999-0000" />
            </Campo>
            <Campo rotulo="E-mail" className="sm:col-span-2">
              <Entrada type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@email.com" />
            </Campo>
            <Campo rotulo="Observação" className="sm:col-span-2">
              <AreaTexto value={obs} onChange={e => setObs(e.target.value)} placeholder="Alguma dúvida ou pedido especial?" />
            </Campo>
          </div>
        </Cartao>
      )}

      {/* resumo + sinal */}
      {diaEscolhido && horaEscolhida && (
        <Cartao className="mb-4 p-5">
          <b className="mb-3 block text-sm">4. Resumo e sinal</b>
          <div className="mb-3 flex flex-col gap-1 text-sm">
            <span className="flex items-center gap-2 text-suave"><Clock className="size-4 text-marca" /> {dataLonga(diaEscolhido)} às {horaEscolhida}</span>
            <span className="flex items-center gap-2 text-suave"><MapPin className="size-4 text-marca" /> {localServico}</span>
          </div>

          {ag.sinal.ativo ? (
            <div className="rounded-xl border border-marca/40 bg-marca/5 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <b className="text-sm">Sinal para segurar o horário</b>
                  <p className="text-xs text-suave">{ag.sinal.nomeRecebedor} · Pix {ag.sinal.tipoChave}</p>
                </div>
                <b className="text-xl text-marca tabular">{moeda(ag.sinal.valor)}</b>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-fundo px-3 py-2">
                <span className="text-xs text-suave">Chave Pix:</span>
                <b className="flex-1 truncate text-sm">{ag.sinal.chave}</b>
                <button
                  onClick={async () => { const ok = await copiarTexto(ag.sinal.chave); if (ok) avisar('Chave copiada!') }}
                  className="rounded-lg bg-marca/15 p-1.5 text-marca hover:bg-marca hover:text-white"
                  title="Copiar chave"
                >
                  <Copy className="size-3.5" />
                </button>
              </div>
              <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs text-suave">
                <input
                  type="checkbox"
                  checked={confirmouSinal}
                  onChange={e => setConfirmouSinal(e.target.checked)}
                  className="mt-0.5 size-4 accent-[rgb(var(--cor-marca))]"
                />
                <span>
                  Confirmei o pagamento do sinal. {ag.sinal.politica}
                </span>
              </label>
            </div>
          ) : (
            <p className="text-sm text-suave">Este estúdio não cobra sinal — a reserva é confirmada direto.</p>
          )}

          {erro && <p className="mt-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}

          <Botao className="mt-4 w-full" tamanho="medio" onClick={confirmar} icone={<Check className="size-4" />}>
            Confirmar agendamento
          </Botao>
        </Cartao>
      )}
    </LayoutPublico>
  )
}
