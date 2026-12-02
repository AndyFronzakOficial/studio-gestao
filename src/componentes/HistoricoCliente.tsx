/* Visão consolidada do cadastro e dos registros vinculados ao cliente.
 * Trata histórico como os registros reais existentes, sem inventar eventos. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Calendar, ExternalLink, Heart, ThumbsDown } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Cartao, Modal } from './ui'
import { dataCurta, moeda } from '@/lib/formatadores'
import {
  ImagemGaleria,
  avaliacoesDaGaleria,
} from '@/paginas/SelecaoFotosVisualizador'
import type { Cliente, FotoItem } from '@/lib/tipos'

export function HistoricoCliente({
  cliente,
  aoFechar,
}: {
  cliente: Cliente
  aoFechar: () => void
}) {
  const { banco } = useApp()
  const [aba, setAba] = useState('resumo')
  const [filtro, setFiltro] = useState('todas')
  const projetos = banco.projetos.filter((p) => p.clienteId === cliente.id)
  const compromissos = banco.compromissos.filter(
    (p) => p.clienteId === cliente.id,
  )
  const contratos = banco.contratos.filter((p) => p.clienteId === cliente.id)
  const transacoes = banco.transacoes.filter((p) => p.clienteId === cliente.id)
  const receber = banco.aReceber.filter((p) => p.clienteId === cliente.id)
  const galerias = banco.galerias.filter((p) => p.clienteId === cliente.id)
  const entregas = banco.entregas.filter((p) => p.clienteId === cliente.id)
  const colecoes = [
    ...galerias.map((g) => ({
      ...g,
      tipo: 'Seleção',
      feedback: avaliacoesDaGaleria(g),
      link: `/publico/galeria/${g.id}`,
    })),
    ...entregas.map((e) => ({
      ...e,
      tipo: 'Entrega',
      feedback: e.feedback ?? {},
      link: `/publico/entrega/${e.slug ?? e.id}`,
    })),
  ].sort((a, b) => b.criado.localeCompare(a.criado))
  const todas = colecoes.flatMap((g) =>
    g.fotos.map((f) => ({ foto: f, avaliacao: g.feedback[f.id] })),
  )
  const gostou = todas.filter((f) => f.avaliacao === 'gostei').length
  const naoGostou = todas.filter((f) => f.avaliacao === 'nao_gostei').length
  const eventos = [
    {
      id: `cadastro-${cliente.id}`,
      data: cliente.criado,
      titulo: 'Cliente cadastrado',
      tipo: 'Cadastro',
      detalhe: cliente.nome,
    },
    ...projetos.map((p) => ({
      id: `p-${p.id}`,
      data: p.data || p.criado,
      titulo: p.titulo,
      tipo: 'Projeto',
      detalhe: `${p.local || 'Local não informado'} · ${moeda(p.valorTotal)}`,
    })),
    ...compromissos.map((p) => ({
      id: `a-${p.id}`,
      data: p.data,
      titulo: p.titulo,
      tipo: 'Agenda',
      detalhe: `${p.hora || 'Sem horário'} · ${p.local || 'Sem local'}`,
    })),
    ...contratos.map((p) => ({
      id: `c-${p.id}`,
      data: p.criado,
      titulo: p.titulo,
      tipo: 'Contrato',
      detalhe: `${p.status} · ${moeda(p.valor)}`,
    })),
    ...transacoes.map((p) => ({
      id: `t-${p.id}`,
      data: p.data,
      titulo: p.descricao,
      tipo: p.tipo === 'receita' ? 'Receita' : 'Despesa',
      detalhe: moeda(p.valor),
    })),
    ...colecoes.map((g) => ({
      id: `${g.tipo}-${g.id}`,
      data: g.criado,
      titulo: g.titulo,
      tipo: g.tipo,
      detalhe: `${g.fotos.length} fotos · ${Object.values(g.feedback).filter((v) => v === 'gostei').length} gostei · ${Object.values(g.feedback).filter((v) => v === 'nao_gostei').length} não gostei`,
    })),
  ].sort((a, b) => b.data.localeCompare(a.data))
  const fotoCard = (foto: FotoItem, avaliacao?: string) => (
    <div
      key={foto.id}
      className="overflow-hidden rounded-xl border border-linha bg-painel"
    >
      <a
        href={foto.downloadUrl ?? foto.url}
        target="_blank"
        rel="noreferrer"
        className="group relative block aspect-square"
        aria-label={`Abrir ${foto.nome}`}
      >
        <ImagemGaleria foto={foto} className="size-full object-cover" />
        <ExternalLink className="absolute right-2 top-2 size-4 text-white drop-shadow" />
      </a>
      <div className="p-2">
        <p className="truncate text-[11px]">{foto.nome}</p>
        <span
          className={`mt-1 flex items-center gap-1 text-[10px] ${avaliacao === 'gostei' ? 'text-rose-400' : avaliacao === 'nao_gostei' ? 'text-amber-400' : 'text-suave'}`}
        >
          {avaliacao === 'gostei' ? (
            <>
              <Heart className="size-3 fill-current" />
              Gostei
            </>
          ) : avaliacao === 'nao_gostei' ? (
            <>
              <ThumbsDown className="size-3" />
              Não gostei
            </>
          ) : (
            'Sem avaliação'
          )}
        </span>
      </div>
    </div>
  )
  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={`Histórico · ${cliente.nome}`}
      largura="xl"
    >
      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          [projetos.length, 'Projetos'],
          [todas.length, 'Fotos enviadas'],
          [gostou, 'Gostei'],
          [naoGostou, 'Não gostei'],
        ].map(([valor, texto]) => (
          <div
            key={texto}
            className="rounded-xl border border-linha bg-elevado p-3"
          >
            <b className="text-xl">{valor}</b>
            <p className="text-xs text-suave">{texto}</p>
          </div>
        ))}
      </div>
      <nav
        aria-label="Seções do histórico"
        className="mb-5 flex gap-2 overflow-x-auto border-b border-linha pb-3"
      >
        {[
          ['resumo', 'Cadastro'],
          ['linha', 'Histórico'],
          ['fotos', 'Fotos e avaliações'],
          ['financeiro', 'Financeiro'],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => setAba(id)}
            className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold ${aba === id ? 'bg-marca text-white' : 'bg-elevado text-suave'}`}
          >
            {label}
          </button>
        ))}
      </nav>
      {aba === 'resumo' && (
        <div className="space-y-5">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              ['Nome', cliente.nome],
              ['Status', cliente.status],
              ['E-mail', cliente.email],
              ['Telefone', cliente.telefone],
              [
                'Nascimento',
                cliente.nascimento
                  ? dataCurta(cliente.nascimento)
                  : 'Não informado',
              ],
              ['Cliente desde', dataCurta(cliente.criado)],
              [
                'Etiquetas',
                cliente.etiquetas
                  .map(
                    (id) =>
                      banco.listas.etiquetas.find((e) => e.id === id)?.nome,
                  )
                  .filter(Boolean)
                  .join(', '),
              ],
              [
                'Origem',
                cliente.precadastro
                  ? 'Cadastro público'
                  : 'Cadastro pelo estúdio',
              ],
            ].map(([label, valor]) => (
              <div key={label}>
                <dt className="text-xs text-suave">{label}</dt>
                <dd className="mt-1 break-words text-sm">
                  {valor || 'Não informado'}
                </dd>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="text-xs text-suave">Observações</h3>
            <p className="mt-1 whitespace-pre-wrap text-sm">
              {cliente.obs || 'Sem observações.'}
            </p>
          </div>
          <div>
            <h3 className="text-xs text-suave">Informações adicionais</h3>
            <p className="mt-1 whitespace-pre-wrap text-sm">
              {cliente.infos || 'Sem informações adicionais.'}
            </p>
          </div>
          <Link to={`/projetos?novo=1&cliente=${cliente.id}`}>
            <Botao tamanho="pequeno">Criar projeto</Botao>
          </Link>
        </div>
      )}
      {aba === 'linha' && (
        <div>
          <p className="mb-5 text-xs text-suave">
            Registros vinculados ao cliente, do mais recente ao mais antigo.
            Inclui compromissos futuros; não é um log de alterações excluídas.
          </p>
          <ol className="space-y-5 border-l border-linha pl-5">
            {eventos.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute -left-[25px] top-1 size-2 rounded-full bg-marca" />
                <div className="flex flex-wrap justify-between gap-2 text-xs text-suave">
                  <span>{e.tipo}</span>
                  <time>{dataCurta(e.data)}</time>
                </div>
                <h3 className="mt-1 font-semibold">{e.titulo}</h3>
                <p className="text-xs text-suave">{e.detalhe}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
      {aba === 'fotos' && (
        <div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-sm text-xs text-suave">
              Avaliações explícitas das galerias de seleção e entregas. Sem
              avaliação não significa “Não gostei”.
            </p>
            <select
              aria-label="Filtrar avaliações do cliente"
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              className="rounded-lg border border-linha bg-elevado p-2 text-xs"
            >
              <option value="todas">Todas</option>
              <option value="gostei">Gostei ({gostou})</option>
              <option value="nao_gostei">Não gostei ({naoGostou})</option>
              <option value="pendentes">Sem avaliação</option>
            </select>
          </div>
          {!colecoes.length && (
            <p className="py-8 text-center text-suave">
              Nenhuma galeria ou entrega para este cliente.
            </p>
          )}
          <div className="space-y-6">
            {colecoes.map((g) => {
              const fotos = g.fotos.filter(
                (f) =>
                  filtro === 'todas' ||
                  (filtro === 'pendentes'
                    ? !g.feedback[f.id]
                    : g.feedback[f.id] === filtro),
              )
              return (
                <section key={`${g.tipo}-${g.id}`}>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold">{g.titulo}</h3>
                      <p className="text-xs text-suave">
                        {g.tipo} · {dataCurta(g.criado)} · {fotos.length} fotos
                        no filtro
                      </p>
                    </div>
                    <a
                      href={g.link}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-xs text-marca"
                    >
                      Abrir galeria <ExternalLink className="size-3" />
                    </a>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {fotos.map((f) => fotoCard(f, g.feedback[f.id]))}
                  </div>
                  {!fotos.length && (
                    <p className="py-3 text-xs text-suave">
                      Nenhuma foto neste filtro.
                    </p>
                  )}
                </section>
              )
            })}
          </div>
        </div>
      )}
      {aba === 'financeiro' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <Cartao className="p-3">
              <p className="text-xs text-suave">Total contratado</p>
              <b>{moeda(projetos.reduce((s, p) => s + p.valorTotal, 0))}</b>
            </Cartao>
            <Cartao className="p-3">
              <p className="text-xs text-suave">Recebimentos lançados</p>
              <b>
                {moeda(
                  transacoes
                    .filter((t) => t.tipo === 'receita')
                    .reduce((s, t) => s + t.valor, 0),
                )}
              </b>
            </Cartao>
          </div>
          <h3 className="font-semibold">Contas a receber</h3>
          {receber.length ? (
            receber.map((r) => (
              <div
                key={r.id}
                className="flex justify-between gap-3 rounded-xl border border-linha p-3"
              >
                <div>
                  <p className="text-sm">{r.descricao}</p>
                  <p className="text-xs text-suave">
                    {dataCurta(r.venc)} · {r.status}
                  </p>
                </div>
                <b className="text-sm">{moeda(r.valor)}</b>
              </div>
            ))
          ) : (
            <p className="text-xs text-suave">Nenhuma conta vinculada.</p>
          )}
          <h3 className="font-semibold">Movimentações</h3>
          {[...transacoes]
            .sort((a, b) => b.data.localeCompare(a.data))
            .map((t) => (
              <div
                key={t.id}
                className="flex justify-between gap-3 border-b border-linha pb-3"
              >
                <div>
                  <p className="text-sm">{t.descricao}</p>
                  <p className="text-xs text-suave">
                    {dataCurta(t.data)} · {t.tipo}
                  </p>
                </div>
                <span>{moeda(t.valor)}</span>
              </div>
            ))}
          {!transacoes.length && (
            <p className="text-xs text-suave">
              Nenhuma movimentação vinculada.
            </p>
          )}
        </div>
      )}
      <p className="mt-6 flex items-center gap-1 border-t border-linha pt-4 text-[11px] text-suave">
        <Calendar className="size-3" />
        As avaliações são vinculadas ao cliente da galeria, sem exigir login do
        visitante.
      </p>
    </Modal>
  )
}
