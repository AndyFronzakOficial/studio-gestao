/* Resguarda galerias locais ausentes no banco remoto antes de hidratar o painel.
 * Nenhuma restauração/publicação acontece sem o clique do usuário. */
import type { Banco, Cliente, Galeria } from './tipos'
const CHAVE = 'studio-gestao:galerias-para-recuperar'
export interface GaleriaRecuperavel {
  galeria: Galeria
  cliente?: Cliente
}
export function lerGaleriasRecuperaveis(): GaleriaRecuperavel[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) || '[]')
  } catch {
    return []
  }
}
export function resguardarGaleriasLocais(local: Banco, remoto: Banco): void {
  const existentes = lerGaleriasRecuperaveis()
  const idsRemotos = new Set(remoto.galerias.map((g) => g.id))
  const pendentes = new Map(
    existentes
      .filter((x) => !idsRemotos.has(x.galeria.id))
      .map((x) => [x.galeria.id, x]),
  )
  for (const galeria of local.galerias) {
    if (!idsRemotos.has(galeria.id))
      pendentes.set(galeria.id, {
        galeria,
        cliente: local.clientes.find((c) => c.id === galeria.clienteId),
      })
  }
  // Falha de armazenamento propaga: o chamador mantém o banco local intacto.
  if (pendentes.size || existentes.length)
    localStorage.setItem(CHAVE, JSON.stringify([...pendentes.values()]))
}
export function removerGaleriaRecuperavel(id: string): void {
  localStorage.setItem(
    CHAVE,
    JSON.stringify(
      lerGaleriasRecuperaveis().filter((x) => x.galeria.id !== id),
    ),
  )
}
