/* ============================================================
   Studio Gestão — Página pública: Assinatura de contrato
   O cliente lê o contrato no celular e assina com o nome +
   registro de data e IP (o IP é capturado quando possível).
   ============================================================ */
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { FileSignature, PenLine } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada } from '@/componentes/ui'
import { LayoutPublico } from '@/componentes/Layout'
import { dataCurta, dataMedia } from '@/lib/formatadores'
import { renderizarContrato } from '@/paginas/Contratos'
import { cliente } from '@/lib/consultas'

/** tenta obter o IP público (falha silenciosamente sem internet) */
async function buscarIP(): Promise<string> {
  try {
    const resposta = await fetch('https://api.ipify.org?format=json')
    const dados = await resposta.json()
    return String(dados.ip ?? 'não disponível')
  } catch {
    return 'registrado no dispositivo'
  }
}

export function PublicoContrato() {
  const { banco, atualizar, avisar } = useApp()
  const { id } = useParams()
  const contrato = banco.contratos.find(c => c.id === id)

  const [nome, setNome] = useState('')
  const [aceitou, setAceitou] = useState(false)
  const [erro, setErro] = useState('')
  const [assinado, setAssinado] = useState(false)

  if (!contrato) {
    return (
      <LayoutPublico>
        <Cartao className="p-8 text-center">
          <FileSignature className="mx-auto mb-3 size-10 text-suave" />
          <b className="text-lg">Contrato não encontrado</b>
          <p className="mt-2 text-sm text-suave">Este link é inválido ou o contrato foi removido. Fale com o estúdio.</p>
        </Cartao>
      </LayoutPublico>
    )
  }

  const clienteContrato = cliente(banco, contrato.clienteId)
  const projeto = banco.projetos.find(p => p.clienteId === contrato.clienteId)
  const texto = renderizarContrato(contrato.texto, {
    clienteNome: clienteContrato?.nome ?? '—',
    evento: projeto?.titulo,
    data: projeto?.data,
    local: projeto?.local,
    valor: contrato.valor,
    agencia: banco.configuracoes.nomeAgencia,
  })

  const assinar = async () => {
    setErro('')
    if (!nome.trim()) { setErro('Digite seu nome completo para assinar.'); return }
    if (!aceitou) { setErro('Confirme que leu e aceita os termos.'); return }
    const ip = await buscarIP()
    atualizar(b => {
      const alvo = b.contratos.find(c => c.id === contrato.id)
      if (alvo) {
        alvo.status = 'assinado'
        alvo.assinadoEm = new Date().toISOString().slice(0, 10)
        alvo.assinadoPor = nome.trim()
        alvo.ip = ip
      }
    })
    setAssinado(true)
    avisar('Contrato assinado!')
  }

  return (
    <LayoutPublico rodape={<span>Contrato assinado digitalmente · {banco.configuracoes.nomeAgencia}</span>}>
      <div className="mb-4">
        <h1 className="text-xl font-bold tracking-tight md:text-2xl">{contrato.titulo}</h1>
        <p className="mt-1 text-sm text-suave">Cliente: {clienteContrato?.nome ?? '—'} · Valor: {contrato.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
      </div>

      {contrato.status === 'assinado' || assinado ? (
        <Cartao className="border-emerald-500/40 p-6 text-center">
          <span className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <PenLine className="size-7" />
          </span>
          <b className="text-lg">Contrato assinado</b>
          <p className="mt-2 text-sm text-suave">
            Assinado por <b className="text-tinta">{contrato.assinadoPor ?? nome}</b> em {dataCurta(contrato.assinadoEm ?? new Date().toISOString().slice(0, 10))}
          </p>
          {contrato.ip && <p className="mt-1 text-xs text-suave">Registro de segurança: {contrato.ip}</p>}
          <p className="mt-3 text-xs text-suave">Guarde esta página como comprovante. Uma cópia fica com o estúdio.</p>
        </Cartao>
      ) : contrato.status === 'rascunho' ? (
        <Cartao className="p-6 text-center">
          <b className="text-lg">Contrato ainda em rascunho</b>
          <p className="mt-2 text-sm text-suave">O estúdio está finalizando os detalhes. Você receberá um novo link em breve.</p>
        </Cartao>
      ) : (
        <>
          <Cartao className="mb-4 p-5">
            <pre className="max-h-[440px] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-tinta">{texto}</pre>
            <p className="mt-3 text-xs text-suave">
              Assinatura gerada em {dataMedia(new Date().toISOString().slice(0, 10))} — o registro inclui data e IP de quem assinou.
            </p>
          </Cartao>

          <Cartao className="p-5">
            <b className="mb-3 block">Assinar contrato</b>
            {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}
            <div className="grid grid-cols-1 gap-3">
              <Campo rotulo="Seu nome completo *">
                <Entrada value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome igual ao do cadastro" />
              </Campo>
              <label className="flex cursor-pointer items-start gap-2 text-sm text-suave">
                <input
                  type="checkbox"
                  checked={aceitou}
                  onChange={e => setAceitou(e.target.checked)}
                  className="mt-0.5 size-4 accent-[rgb(var(--cor-marca))]"
                />
                <span>Li e aceito todos os termos deste contrato.</span>
              </label>
              <Botao className="w-full" icone={<PenLine className="size-4" />} onClick={() => void assinar()}>
                Assinar contrato
              </Botao>
            </div>
          </Cartao>
        </>
      )}
    </LayoutPublico>
  )
}
