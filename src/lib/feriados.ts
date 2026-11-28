/* ============================================================
   Studio Gestão — Feriados nacionais (Brasil)
   Fixos + móveis (calculados a partir da Páscoa — algoritmo de
   Gauss/Meeus). Usados no calendário, igual ao Google Agenda.
   ============================================================ */

/** Data da Páscoa (algoritmo de Meeus/Jones/Butcher) */
function pascoa(ano: number): Date {
  const a = ano % 19
  const b = Math.floor(ano / 100)
  const c = ano % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31)
  const dia = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(ano, mes - 1, dia)
}

function somarDiasData(d: Date, dias: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + dias)
  return r
}

function iso(d: Date): string {
  const ano = d.getFullYear()
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${ano}-${mes}-${dia}`
}

const FIXOS: Array<[string, string]> = [
  ['01-01', 'Confraternização Universal'],
  ['04-21', 'Tiradentes'],
  ['05-01', 'Dia do Trabalho'],
  ['09-07', 'Independência do Brasil'],
  ['10-12', 'Nossa Senhora Aparecida'],
  ['11-02', 'Finados'],
  ['11-15', 'Proclamação da República'],
  ['11-20', 'Consciência Negra'],
  ['12-25', 'Natal'],
]

/** Mapa 'yyyy-MM-dd' → nome do feriado para um ano */
export function feriadosDoAno(ano: number): Map<string, string> {
  const mapa = new Map<string, string>()
  for (const [md, nome] of FIXOS) mapa.set(`${ano}-${md}`, nome)
  const p = pascoa(ano)
  mapa.set(iso(somarDiasData(p, -48)), 'Carnaval')
  mapa.set(iso(somarDiasData(p, -47)), 'Carnaval')
  mapa.set(iso(somarDiasData(p, -2)), 'Sexta-feira Santa')
  mapa.set(iso(somarDiasData(p, 60)), 'Corpus Christi')
  return mapa
}

/** nome do feriado numa data ISO (ou null) */
export function feriadoISO(isoData: string): string | null {
  if (!isoData) return null
  const ano = Number(isoData.slice(0, 4))
  return feriadosDoAno(ano).get(isoData) ?? null
}
