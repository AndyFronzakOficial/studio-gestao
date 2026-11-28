/* ============================================================
   Studio Gestão — Entrega de fotos
   Envia as fotos finais numa página de download para o cliente
   e prepara o envio para o Google Drive (integração configurável).
   ============================================================ */
import { useMemo, useRef, useState } from 'react'
import { Cloud, Copy, Download, ExternalLink, Plus, Share2, Trash2, Upload, X } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada, Insignia, JanelaConfirmar, Modal, Selecao, AreaTexto, Vazio } from '@/componentes/ui'
import { dataCurta, novoId } from '@/lib/formatadores'
import { redimensionarImagem } from '@/lib/arquivos'
import { copiarTexto, urlPublico } from '@/lib/compartilhar'
import { clienteNome } from '@/lib/consultas'
import type { Entrega, FotoItem } from '@/lib/tipos'

export function EntregaFotos() {
  const { banco, atualizar, avisar } = useApp()
  const [clienteId, setClienteId] = useState('')
  const [projetoId, setProjetoId] = useState('')
  const [titulo, setTitulo] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [fotos, setFotos] = useState<FotoItem[]>([])
  const [paraExcluir, setParaExcluir] = useState<Entrega | null>(null)
  const [modalDrive, setModalDrive] = useState(false)
  const inputArquivos = useRef<HTMLInputElement>(null)

  const entregasOrdenadas = useMemo(
    () => [...banco.entregas].sort((a, b) => b.criado.localeCompare(a.criado)),
    [banco.entregas],
  )

  const carregarFotos = async (arquivos: FileList) => {
    const novas: FotoItem[] = []
    for (const arquivo of Array.from(arquivos).slice(0, 60)) {
      if (!arquivo.type.startsWith('image/')) continue
      const url = await redimensionarImagem(arquivo, 1400, 0.74)
      novas.push({ id: novoId(), nome: arquivo.name, url })
    }
    setFotos(anterior => [...anterior, ...novas])
    if (novas.length) avisar(`${novas.length} foto(s) prontas para entrega.`)
  }

  const criarEntrega = () => {
    if (!clienteId) { avisar('Escolha o cliente.', 'erro'); return }
    if (!titulo.trim()) { avisar('Dê um título à entrega.', 'erro'); return }
    if (fotos.length === 0) { avisar('Envie as fotos finais.', 'erro'); return }
    const entrega: Entrega = {
      id: novoId(), titulo: titulo.trim(), clienteId, projetoId: projetoId || null,
      mensagem, fotos, criado: new Date().toISOString().slice(0, 10), driveEnviado: false,
    }
    atualizar(b => { b.entregas.push(entrega) })
    setFotos([])
    setTitulo('')
    setMensagem('')
    avisar('Entrega criada! Copie o link e mande ao cliente.')
  }

  const enviarDrive = (entrega: Entrega) => {
    if (!banco.configuracoes.googleDrive) {
      setModalDrive(true)
      return
    }
    atualizar(b => {
      const alvo = b.entregas.find(x => x.id === entrega.id)
      if (alvo) alvo.driveEnviado = true
    })
    avisar(`"${entrega.titulo}" enviado para a pasta do Google Drive (simulação — veja README para plugar a API real).`)
  }

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-xl font-bold tracking-tight md:text-2xl">Entrega de fotos</h1>
        <p className="mt-0.5 text-sm text-suave">Página de download para o cliente + backup no Google Drive.</p>
      </div>

      {/* criar entrega */}
      <Cartao className="mb-6 p-5">
        <b className="mb-3 block">Nova entrega</b>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Campo rotulo="Cliente">
            <Selecao value={clienteId} onChange={e => setClienteId(e.target.value)}>
              <option value="">Selecione...</option>
              {banco.clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </Selecao>
          </Campo>
          <Campo rotulo="Projeto (opcional)">
            <Selecao value={projetoId} onChange={e => setProjetoId(e.target.value)}>
              <option value="">—</option>
              {banco.projetos.filter(p => !clienteId || p.clienteId === clienteId).map(p => (
                <option key={p.id} value={p.id}>{p.titulo}</option>
              ))}
            </Selecao>
          </Campo>
          <Campo rotulo="Título">
            <Entrada value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ex.: Fotos finais — Casamento Ana" />
          </Campo>
          <Campo rotulo="Mensagem para o cliente" className="sm:col-span-3">
            <AreaTexto value={mensagem} onChange={e => setMensagem(e.target.value)} placeholder="Ex.: Ficamos muito felizes com o resultado! Para baixar, clique nas fotos." />
          </Campo>
        </div>

        <input
          ref={inputArquivos}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={e => { if (e.target.files) void carregarFotos(e.target.files); e.target.value = '' }}
        />
        <button
          onClick={() => inputArquivos.current?.click()}
          className="mt-3 flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-linha py-7 text-suave transition hover:border-marca hover:text-marca"
        >
          <Upload className="size-7" />
          <b className="text-sm">Enviar fotos finais ({fotos.length} na fila)</b>
        </button>

        {fotos.length > 0 && (
          <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
            {fotos.map(f => (
              <div key={f.id} className="group relative aspect-square overflow-hidden rounded-lg">
                <img src={f.url} alt={f.nome} className="size-full object-cover" />
                <button
                  onClick={() => setFotos(atual => atual.filter(x => x.id !== f.id))}
                  className="absolute right-1 top-1 rounded-lg bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100"
                  title="Remover"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <Botao icone={<Plus className="size-4" />} onClick={criarEntrega}>Criar entrega</Botao>
        </div>
      </Cartao>

      {/* lista de entregas */}
      {entregasOrdenadas.length === 0 ? (
        <Cartao className="p-2">
          <Vazio
            icone={<Share2 className="size-10 text-suave" />}
            titulo="Nenhuma entrega ainda"
            texto="Crie a primeira entrega de fotos finais para o cliente baixar."
          />
        </Cartao>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {entregasOrdenadas.map(ent => (
            <Cartao key={ent.id} className="overflow-hidden p-0">
              <div className="flex gap-0.5 overflow-hidden">
                {ent.fotos.slice(0, 3).map(f => (
                  <img key={f.id} src={f.url} alt="" className="h-28 min-w-0 flex-1 object-cover" />
                ))}
              </div>
              <div className="p-4">
                <b className="block truncate text-sm">{ent.titulo}</b>
                <small className="text-xs text-suave">
                  {clienteNome(banco, ent.clienteId)} · {ent.fotos.length} fotos · {dataCurta(ent.criado)}
                </small>
                <div className="mt-2">
                  {ent.driveEnviado
                    ? <Insignia cor="verde"><Cloud className="size-3" /> no Google Drive</Insignia>
                    : <Insignia cor="cinza">backup pendente</Insignia>}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-linha pt-3">
                  <Botao tamanho="pequeno" variante="contorno" icone={<Cloud className="size-3.5" />} onClick={() => enviarDrive(ent)}>
                    Google Drive
                  </Botao>
                  <Botao
                    tamanho="pequeno" variante="suave" icone={<Copy className="size-3.5" />}
                    onClick={async () => {
                      const ok = await copiarTexto(urlPublico(`entrega/${ent.id}`))
                      avisar(ok ? 'Link copiado! Envie ao cliente.' : 'Copie pelo botão Abrir.', ok ? 'sucesso' : 'erro')
                    }}
                  >
                    Copiar link
                  </Botao>
                  <a href={urlPublico(`entrega/${ent.id}`)} target="_blank" rel="noreferrer">
                    <Botao tamanho="pequeno" variante="fantasma" icone={<ExternalLink className="size-3.5" />}>Abrir</Botao>
                  </a>
                  <button onClick={() => setParaExcluir(ent)} className="ml-auto rounded-lg p-1.5 text-suave hover:bg-red-500/10 hover:text-red-400" title="Excluir entrega">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </Cartao>
          ))}
        </div>
      )}

      <JanelaConfirmar
        aberto={paraExcluir !== null}
        titulo="Excluir entrega"
        texto={`Excluir "${paraExcluir?.titulo}" e suas fotos?`}
        aoConfirmar={() => {
          atualizar(b => { b.entregas = b.entregas.filter(x => x.id !== paraExcluir!.id) })
          setParaExcluir(null)
          avisar('Entrega excluída.')
        }}
        aoCancelar={() => setParaExcluir(null)}
      />

      <Modal aberto={modalDrive} aoFechar={() => setModalDrive(false)} titulo="Conectar o Google Drive">
        <p className="text-sm text-suave">
          Para enviar as fotos automaticamente ao Drive, ative a integração em <b className="text-tinta">Configurações → Integrações → Google Drive</b>.
          Lá você também encontra o passo a passo para plugar a API oficial (OAuth) — por enquanto o botão simula o envio
          para não travar seu fluxo.
        </p>
        <div className="mt-4 flex justify-end">
          <Botao onClick={() => setModalDrive(false)}>Entendi</Botao>
        </div>
      </Modal>
    </div>
  )
}
