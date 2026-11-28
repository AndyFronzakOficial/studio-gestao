/* ============================================================
   Studio Gestão — Agendamento Online (assistente em 4 passos)
   Passo 1: Link público · Passo 2: Serviço · Passo 3: Horários ·
   Passo 4: Sinal (Pix). Publica a página /publico/agendar/:slug.
   ============================================================ */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Copy, ExternalLink, Link2, PauseCircle, Plus, Rocket, Star, X } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Contador, Dica, Entrada, Insignia, Interruptor, AreaTexto } from '@/componentes/ui'
import { slugificar } from '@/lib/formatadores'
import { copiarTexto, urlPublico } from '@/lib/compartilhar'
import type { ConfigAgendamento } from '@/lib/tipos'

const FUSOS = ['America/Fortaleza', 'America/Sao_Paulo', 'America/Manaus', 'America/Belem', 'America/Recife', 'America/Bahia', 'America/Cuiaba']
const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const DURACOES = [30, 60, 90, 120, 180, 240, 480]

export function Agendamento() {
  const { banco, atualizar, avisar } = useApp()
  const navegar = useNavigate()
  const ag = banco.configuracoes.agendamento
  const [passo, setPasso] = useState(1)
  const [janelaInicio, setJanelaInicio] = useState('08:00')
  const [janelaFim, setJanelaFim] = useState('12:00')

  const link = urlPublico(`agendar/${ag.slug}`)

  /** edita um campo do agendamento */
  const mudar = <C extends keyof ConfigAgendamento>(campo: C, valor: ConfigAgendamento[C]) => {
    atualizar(b => { b.configuracoes.agendamento[campo] = valor })
  }

  const adicionarJanela = (dia: number) => {
    atualizar(b => {
      const horarios = { ...b.configuracoes.agendamento.horarios }
      const lista = horarios[dia] ?? []
      if (!lista.includes(`${janelaInicio}-${janelaFim}`)) horarios[dia] = [...lista, `${janelaInicio}-${janelaFim}`]
      b.configuracoes.agendamento.horarios = horarios
    })
  }

  const removerJanela = (dia: number, janela: string) => {
    atualizar(b => {
      const horarios = { ...b.configuracoes.agendamento.horarios }
      horarios[dia] = (horarios[dia] ?? []).filter(j => j !== janela)
      b.configuracoes.agendamento.horarios = horarios
    })
  }

  const passos = [
    { n: 1, titulo: 'Link', desc: 'Escolha o seu link' },
    { n: 2, titulo: 'Serviço', desc: 'O que o cliente reserva' },
    { n: 3, titulo: 'Horários', desc: 'Quando você atende' },
    { n: 4, titulo: 'Sinal', desc: 'Cobrar para segurar?' },
  ]

  const servicosCatalogo = banco.catalogo.filter(i => i.tipo === 'servico')

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight md:text-2xl">Agendamento online</h1>
          <p className="mt-0.5 text-sm text-suave">A cliente escolhe o horário livre e paga o sinal no Pix.</p>
        </div>
        <div className="flex items-center gap-2">
          {ag.ativo ? (
            <Insignia cor="verde"><Check className="size-3" /> página publicada</Insignia>
          ) : (
            <Insignia cor="ambar">rascunho — não publicado</Insignia>
          )}
        </div>
      </div>

      {/* banner de status */}
      <Cartao className={`mb-5 flex flex-wrap items-center gap-3 p-4 ${ag.ativo ? 'border-emerald-500/40' : 'border-amber-500/40'}`}>
        {ag.ativo ? <Rocket className="size-5 text-emerald-400" /> : <PauseCircle className="size-5 text-amber-400" />}
        <div className="min-w-0 flex-1">
          {ag.ativo ? (
            <>
              <b className="block text-sm">Página no ar!</b>
              <span className="truncate text-xs text-suave">{link}</span>
            </>
          ) : (
            <b className="text-sm">Complete os 4 passos e clique em "Publicar página".</b>
          )}
        </div>
        <div className="flex gap-2">
          <Botao tamanho="pequeno" variante="contorno" icone={<Copy className="size-3.5" />} onClick={async () => {
            const ok = await copiarTexto(link)
            avisar(ok ? 'Link copiado!' : 'Copie manualmente.', ok ? 'sucesso' : 'erro')
          }}>Copiar link</Botao>
          <a href={link} target="_blank" rel="noreferrer">
            <Botao tamanho="pequeno" variante="contorno" icone={<ExternalLink className="size-3.5" />}>Abrir</Botao>
          </a>
          {ag.ativo && (
            <Botao tamanho="pequeno" variante="perigo" onClick={() => mudar('ativo', false)}>Pausar</Botao>
          )}
        </div>
      </Cartao>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[250px_1fr]">
        {/* lista de passos */}
        <div className="flex flex-row gap-2 overflow-x-auto lg:flex-col">
          {passos.map(p => (
            <button
              key={p.n}
              onClick={() => setPasso(p.n)}
              className={`flex min-w-[180px] items-center gap-3 rounded-xl border p-3 text-left transition lg:min-w-0 ${
                passo === p.n ? 'border-marca bg-marca/10' : 'border-linha bg-painel hover:bg-elevado'
              }`}
            >
              <span className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                passo === p.n ? 'bg-marca text-white' : 'bg-elevado text-suave'
              }`}>
                {p.n}
              </span>
              <span className="min-w-0">
                <b className="block truncate text-sm">{p.titulo}</b>
                <small className="block truncate text-xs text-suave">{p.desc}</small>
              </span>
            </button>
          ))}
        </div>

        {/* conteúdo do passo */}
        <Cartao className="p-5">
          {/* ---------- passo 1: link ---------- */}
          {passo === 1 && (
            <div>
              <b className="text-base">Link · 1 de 4</b>
              <p className="mb-4 mt-1 text-sm text-suave">É por ele que o cliente agenda. Dá para trocar depois.</p>
              <Campo rotulo="O que você quer vender primeiro?">
                <div className="rounded-xl border border-linha bg-elevado p-3 text-sm">
                  <b className="block">{ag.servico.nome || 'Seu serviço'}</b>
                  <span className="text-suave">{ag.servico.duracao} min · {ag.servico.preco.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                </div>
              </Campo>
              <div className="mt-4">
                <Campo rotulo="Link">
                  <div className="flex items-center overflow-hidden rounded-xl border border-linha bg-elevado">
                    <span className="shrink-0 border-r border-linha px-3 py-2.5 text-sm text-suave">studio-gestao.app/agendar/</span>
                    <input
                      value={ag.slug}
                      onChange={e => mudar('slug', slugificar(e.target.value))}
                      className="w-full bg-transparent px-3 py-2.5 text-sm outline-none"
                      placeholder="seu-estudio"
                    />
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <Insignia cor="verde"><Check className="size-3" /> Livre</Insignia>
                  </div>
                </Campo>
              </div>
              <div className="mt-4">
                <Campo rotulo="Fuso horário">
                  <select
                    value={ag.tz}
                    onChange={e => mudar('tz', e.target.value)}
                    className="w-full rounded-lg border border-linha bg-fundo px-3 py-2 text-sm outline-none focus:border-marca"
                  >
                    {FUSOS.map(f => <option key={f} value={f}>{f.replace('_', ' ')}</option>)}
                  </select>
                </Campo>
              </div>
              <div className="mt-5 flex justify-end">
                <Botao onClick={() => setPasso(2)}>Continuar: Serviço</Botao>
              </div>
            </div>
          )}

          {/* ---------- passo 2: serviço ---------- */}
          {passo === 2 && (
            <div>
              <b className="text-base">Serviço · 2 de 4</b>
              <p className="mb-4 mt-1 text-sm text-suave">Comece com um. Depois você cria outros.</p>

              {servicosCatalogo.length > 0 && (
                <div className="mb-4">
                  <Campo rotulo="Escolher do Catálogo">
                    <select
                      value={ag.servico.catalogoId ?? ''}
                      onChange={e => {
                        const item = banco.catalogo.find(i => i.id === e.target.value)
                        atualizar(b => {
                          const a = b.configuracoes.agendamento.servico
                          if (item) {
                            a.catalogoId = item.id
                            a.nome = item.nome
                            a.duracao = item.duracao ?? 60
                            a.preco = item.preco
                          } else {
                            a.catalogoId = null
                          }
                        })
                      }}
                      className="w-full rounded-lg border border-linha bg-fundo px-3 py-2 text-sm outline-none focus:border-marca"
                    >
                      <option value="">Modelo manual (abaixo)</option>
                      {servicosCatalogo.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
                    </select>
                  </Campo>
                  <Botao tamanho="pequeno" variante="suave" className="mt-2" icone={<Star className="size-3.5" />} onClick={() => navegar('/catalogo')}>
                    Abrir Catálogo
                  </Botao>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Campo rotulo="Nome do serviço" className="sm:col-span-2">
                  <div className="relative">
                    <Entrada
                      value={ag.servico.nome}
                      onChange={e => atualizar(b => { b.configuracoes.agendamento.servico.nome = e.target.value })}
                      maxLength={80}
                      placeholder="Ex.: Ensaio Externo"
                    />
                    <Contador valor={ag.servico.nome.length} maximo={80} />
                  </div>
                </Campo>
                <Campo rotulo="Duração">
                  <select
                    value={ag.servico.duracao}
                    onChange={e => atualizar(b => { b.configuracoes.agendamento.servico.duracao = Number(e.target.value) })}
                    className="w-full rounded-lg border border-linha bg-fundo px-3 py-2 text-sm outline-none focus:border-marca"
                  >
                    {DURACOES.map(d => <option key={d} value={d}>{d >= 60 ? `${Math.floor(d / 60)}h${d % 60 ? String(d % 60).padStart(2, '0') : ''}` : `${d} min`}</option>)}
                  </select>
                </Campo>
                <Campo rotulo="Preço">
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-suave">R$</span>
                    <Entrada
                      type="number" min={0} step="0.01"
                      className="pl-9"
                      value={ag.servico.preco || ''}
                      onChange={e => atualizar(b => { b.configuracoes.agendamento.servico.preco = Number(e.target.value) || 0 })}
                    />
                  </div>
                </Campo>
                <Campo rotulo="Onde acontece" className="sm:col-span-2" dica='O cliente vê "Local a combinar" se você deixar vazio.'>
                  <Entrada
                    value={ag.servico.local}
                    onChange={e => atualizar(b => { b.configuracoes.agendamento.servico.local = e.target.value })}
                    placeholder="Ex.: Parque do Açude, Parambu"
                  />
                </Campo>
              </div>
              <div className="mt-5 flex justify-between">
                <Botao variante="fantasma" onClick={() => setPasso(1)}>Voltar</Botao>
                <Botao onClick={() => setPasso(3)}>Continuar: Horários</Botao>
              </div>
            </div>
          )}

          {/* ---------- passo 3: horários ---------- */}
          {passo === 3 && (
            <div>
              <b className="text-base">Horários · 3 de 4</b>
              <p className="mb-1 mt-1 text-sm text-suave">Quando você atende?</p>
              <Dica>Projeto marcado e folga tiram o horário da página sozinhos.</Dica>

              <div className="mt-4 flex flex-col gap-2">
                {DIAS_SEMANA.map((nome, dia) => {
                  const janelas = ag.horarios[dia] ?? []
                  const ativo = janelas.length > 0
                  return (
                    <div key={dia} className="rounded-xl border border-linha bg-elevado p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Interruptor
                          valor={ativo}
                          aoMudar={v => {
                            if (v) adicionarJanela(dia)
                            else removerJanela(dia, `${janelaInicio}-${janelaFim}`)
                          }}
                        />
                        <b className="text-sm">{nome}</b>
                        <div className="ml-auto flex items-center gap-1.5">
                          <input type="time" value={janelaInicio} onChange={e => setJanelaInicio(e.target.value)}
                            className="rounded-lg border border-linha bg-fundo px-2 py-1.5 text-xs outline-none focus:border-marca" aria-label="Início" />
                          <span className="text-suave">—</span>
                          <input type="time" value={janelaFim} onChange={e => setJanelaFim(e.target.value)}
                            className="rounded-lg border border-linha bg-fundo px-2 py-1.5 text-xs outline-none focus:border-marca" aria-label="Fim" />
                          <button onClick={() => adicionarJanela(dia)} className="rounded-lg bg-marca/15 p-1.5 text-marca hover:bg-marca hover:text-white" title="Adicionar janela">
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                      </div>
                      {janelas.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {janelas.map(j => (
                            <span key={j} className="flex items-center gap-1 rounded-full bg-fundo px-2.5 py-1 text-xs font-bold text-tinta">
                              {j}
                              <button onClick={() => removerJanela(dia, j)} className="text-suave hover:text-red-400" aria-label={`Remover ${j}`}>
                                <X className="size-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
              <div className="mt-5 flex justify-between">
                <Botao variante="fantasma" onClick={() => setPasso(2)}>Voltar</Botao>
                <Botao onClick={() => setPasso(4)}>Continuar: Sinal</Botao>
              </div>
            </div>
          )}

          {/* ---------- passo 4: sinal ---------- */}
          {passo === 4 && (
            <div>
              <b className="text-base">Sinal · 4 de 4</b>
              <p className="mb-4 mt-1 text-sm text-suave">Cobrar sinal para segurar o horário? Com sinal, o cliente paga por Pix e você só confere e confirma.</p>

              <div className="flex items-center justify-between rounded-xl border border-linha bg-elevado px-3 py-3">
                <div>
                  <b className="text-sm">Cobrar sinal</b>
                  <p className="text-xs text-suave">Valor que reserva o horário.</p>
                </div>
                <Interruptor valor={ag.sinal.ativo} aoMudar={v => atualizar(b => { b.configuracoes.agendamento.sinal.ativo = v })} />
              </div>

              {ag.sinal.ativo && (
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Campo rotulo="Valor do sinal">
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-suave">R$</span>
                      <Entrada type="number" min={0} step="0.01" className="pl-9" value={ag.sinal.valor || ''}
                        onChange={e => atualizar(b => { b.configuracoes.agendamento.sinal.valor = Number(e.target.value) || 0 })} />
                    </div>
                  </Campo>
                  <Campo rotulo="Tipo da chave">
                    <select value={ag.sinal.tipoChave} onChange={e => atualizar(b => { b.configuracoes.agendamento.sinal.tipoChave = e.target.value })}
                      className="w-full rounded-lg border border-linha bg-fundo px-3 py-2 text-sm outline-none focus:border-marca">
                      {['CPF', 'CNPJ', 'Telefone', 'E-mail', 'Chave aleatória'].map(t => <option key={t}>{t}</option>)}
                    </select>
                  </Campo>
                  <Campo rotulo="Chave Pix">
                    <Entrada value={ag.sinal.chave} onChange={e => atualizar(b => { b.configuracoes.agendamento.sinal.chave = e.target.value })} />
                  </Campo>
                  <Campo rotulo="Nome do recebedor">
                    <div className="relative">
                      <Entrada value={ag.sinal.nomeRecebedor} maxLength={25} onChange={e => atualizar(b => { b.configuracoes.agendamento.sinal.nomeRecebedor = e.target.value })} />
                      <Contador valor={ag.sinal.nomeRecebedor.length} maximo={25} />
                    </div>
                  </Campo>
                  <Campo rotulo="Cidade">
                    <div className="relative">
                      <Entrada value={ag.sinal.cidade} maxLength={15} onChange={e => atualizar(b => { b.configuracoes.agendamento.sinal.cidade = e.target.value })} />
                      <Contador valor={ag.sinal.cidade.length} maximo={15} />
                    </div>
                  </Campo>
                  <Campo rotulo="Política de cancelamento" className="sm:col-span-2">
                    <div className="relative">
                      <AreaTexto
                        value={ag.sinal.politica}
                        maxLength={1500}
                        onChange={e => atualizar(b => { b.configuracoes.agendamento.sinal.politica = e.target.value })}
                      />
                      <Contador valor={ag.sinal.politica.length} maximo={1500} />
                    </div>
                  </Campo>
                </div>
              )}

              <div className="mt-4 rounded-xl border border-linha bg-elevado p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <b className="text-sm">Olhares Pay — confirmação automática</b>
                    <p className="text-xs text-suave">Confirma a reserva sozinha quando o Pix cai.</p>
                  </div>
                  <Interruptor
                    valor={ag.sinal.autoConfirmar}
                    aoMudar={v => {
                      if (!banco.configuracoes.olharesPay) {
                        avisar('Ative o Olhares Pay em Configurações primeiro (leva uns 5 minutos).', 'info')
                        return
                      }
                      atualizar(b => { b.configuracoes.agendamento.sinal.autoConfirmar = v })
                    }}
                  />
                </div>
                {!banco.configuracoes.olharesPay && (
                  <p className="mt-2 text-xs text-amber-400">Ative o Olhares Pay em Configurações e troque em Ajustes.</p>
                )}
              </div>

              <div className="mt-5 flex flex-wrap justify-between gap-2">
                <Botao variante="fantasma" onClick={() => setPasso(3)}>Voltar</Botao>
                <div className="flex gap-2">
                  <Botao variante="contorno" icone={<Link2 className="size-4" />} onClick={() => mudar('ativo', false)}>Salvar rascunho</Botao>
                  <Botao icone={<Rocket className="size-4" />} onClick={() => {
                    if (!ag.servico.nome.trim()) { avisar('Defina o nome do serviço no passo 2.', 'erro'); setPasso(2); return }
                    mudar('ativo', true)
                    avisar('Página publicada! Compartilhe o link com suas clientes.')
                  }}>
                    Publicar página
                  </Botao>
                </div>
              </div>
            </div>
          )}
        </Cartao>
      </div>
    </div>
  )
}
