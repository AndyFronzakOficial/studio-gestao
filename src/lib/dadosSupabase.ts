/* Conversão das colunas opcionais: Postgres não aceita '' em uma DATE.
 * No formulário, campos de texto e datas opcionais continuam sendo strings. */
export function paraLinhaSupabase(
  obj: Record<string, unknown>,
): Record<string, unknown> {
  const saida: Record<string, unknown> = {}
  for (const [chave, valor] of Object.entries(obj)) {
    const coluna = chave.replace(/[A-Z]/g, (letra) => '_' + letra.toLowerCase())
    saida[coluna] =
      valor === '' && ['nascimento', 'data', 'assinado_em'].includes(coluna)
        ? null
        : valor
  }
  return saida
}
