/* Atualiza somente avaliações recebidas, sem sobrescrever o cadastro do painel. */
import { useCallback, useEffect, useState } from 'react'
import { useApp } from '@/contexto/ContextoApp'
import { carregarAvaliacoes } from '@/lib/galerias'
export function useAvaliacoesClientes() {
  const { atualizar } = useApp()
  const [erro, setErro] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [atualizadoEm, setAtualizadoEm] = useState<string | null>(null)
  const atualizarAvaliacoes = useCallback(async () => {
    setBuscando(true)
    try {
      const dados = await carregarAvaliacoes()
      if (dados)
        atualizar((b) => {
          for (const remoto of dados.galerias) {
            const g = b.galerias.find((x) => x.id === remoto.id)
            if (g) {
              g.feedback = remoto.feedback ?? {}
              g.selecionadas = remoto.selecionadas ?? []
            }
          }
          for (const remoto of dados.entregas) {
            const e = b.entregas.find((x) => x.id === remoto.id)
            if (e) e.feedback = remoto.feedback ?? {}
          }
        })
      setErro('')
      setAtualizadoEm(new Date().toLocaleTimeString('pt-BR'))
    } catch (e) {
      setErro(
        `Não foi possível atualizar as avaliações: ${(e as Error).message}. Confira a migração SQL.`,
      )
    } finally {
      setBuscando(false)
    }
  }, [atualizar])
  useEffect(() => {
    void atualizarAvaliacoes()
    const timer = window.setInterval(() => {
      if (!document.hidden) void atualizarAvaliacoes()
    }, 30000)
    return () => window.clearInterval(timer)
  }, [atualizarAvaliacoes])
  return { atualizarAvaliacoes, buscando, erro, atualizadoEm }
}
