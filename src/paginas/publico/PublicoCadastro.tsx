/* ============================================================
   Studio Gestão — Página pública: Cadastro do cliente
   O estúdio envia o link; o cliente preenche nome completo,
   WhatsApp, e-mail, data de nascimento e observação. Aparece no
   painel como "pré-cadastro".
   ============================================================ */
import { useState } from 'react'
import { CheckCircle2, Send } from 'lucide-react'
import { useApp } from '@/contexto/ContextoApp'
import { Botao, Campo, Cartao, Entrada, AreaTexto } from '@/componentes/ui'
import { LayoutPublico } from '@/componentes/Layout'
import { hojeISO, novoId } from '@/lib/formatadores'
import type { Cliente } from '@/lib/tipos'

export function PublicoCadastro() {
  const { banco, atualizar, avisar } = useApp()
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [email, setEmail] = useState('')
  const [nascimento, setNascimento] = useState('')
  const [obs, setObs] = useState('')
  const [erro, setErro] = useState('')
  const [enviado, setEnviado] = useState(false)

  const enviar = () => {
    setErro('')
    if (!nome.trim()) { setErro('Informe seu nome completo.'); return }
    if (!telefone.trim()) { setErro('Informe seu WhatsApp.'); return }

    /* se o telefone já existe, atualiza os dados em vez de duplicar */
    const existente = banco.clientes.find(c => c.telefone.replace(/\D/g, '') === telefone.replace(/\D/g, ''))
    atualizar(b => {
      if (existente) {
        const alvo = b.clientes.find(c => c.id === existente.id)
        if (alvo) {
          alvo.nome = nome.trim()
          alvo.email = email || alvo.email
          alvo.nascimento = nascimento || alvo.nascimento
          alvo.obs = obs || alvo.obs
        }
      } else {
        const cliente: Cliente = {
          id: novoId(),
          nome: nome.trim(),
          status: 'ativo',
          email,
          telefone,
          nascimento,
          obs,
          infos: '',
          etiquetas: [],
          precadastro: true,
          criado: hojeISO(),
        }
        b.clientes.push(cliente)
      }
    })
    avisar('Cadastro recebido!')
    setEnviado(true)
  }

  return (
    <LayoutPublico>
      {enviado ? (
        <Cartao className="p-8 text-center">
          <span className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="size-8" />
          </span>
          <h2 className="text-xl font-bold">Cadastro recebido!</h2>
          <p className="mt-2 text-sm text-suave">
            Obrigado, {nome.split(' ')[0]}! O {banco.configuracoes.nomeAgencia} vai te chamar no WhatsApp em breve.
          </p>
        </Cartao>
      ) : (
        <Cartao className="p-6">
          <h2 className="text-lg font-bold">Cadastro de cliente</h2>
          <p className="mb-4 mt-1 text-sm text-suave">
            Preencha seus dados para o {banco.configuracoes.nomeAgencia} te conhecer melhor.
          </p>
          {erro && <p className="mb-3 rounded-lg bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-400">{erro}</p>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome completo *" className="sm:col-span-2">
              <Entrada value={nome} onChange={e => setNome(e.target.value)} placeholder="Seu nome completo" />
            </Campo>
            <Campo rotulo="WhatsApp *">
              <Entrada value={telefone} onChange={e => setTelefone(e.target.value)} placeholder="(88) 99999-0000" />
            </Campo>
            <Campo rotulo="E-mail">
              <Entrada type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="voce@email.com" />
            </Campo>
            <Campo rotulo="Data de nascimento" className="sm:col-span-2">
              <Entrada type="date" value={nascimento} onChange={e => setNascimento(e.target.value)} />
            </Campo>
            <Campo rotulo="Observação" className="sm:col-span-2">
              <AreaTexto value={obs} onChange={e => setObs(e.target.value)} placeholder="Conte o que você quer fotografar..." />
            </Campo>
          </div>
          <Botao className="mt-4 w-full" icone={<Send className="size-4" />} onClick={enviar}>
            Enviar cadastro
          </Botao>
        </Cartao>
      )}
    </LayoutPublico>
  )
}
