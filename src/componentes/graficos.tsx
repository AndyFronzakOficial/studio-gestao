/* ============================================================
   Studio Gestão — Gráficos
   MiniLinha (sparkline dos cartões), Rosca (donut) e
   GraficoArea (área com Recharts para o Financeiro).
   ============================================================ */
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { moeda } from '@/lib/formatadores'

/* ---------- Sparkline (linha pequena dos cartões do dashboard) ---------- */
export function MiniLinha({ dados, cor = '#10b981', altura = 46, largura = 130 }: {
  dados: number[]
  cor?: string
  altura?: number
  largura?: number
}) {
  if (!dados.length) return null
  const max = Math.max(...dados)
  const min = Math.min(...dados)
  const intervalo = max - min || 1
  const pontos = dados.map((v, i) => {
    const x = (i / Math.max(1, dados.length - 1)) * (largura - 6) + 3
    const y = altura - 6 - ((v - min) / intervalo) * (altura - 14)
    return { x, y }
  })
  const linha = pontos.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const area = `M3,${altura - 4} L${linha.replace(/ /g, ' L')} L${largura - 3},${altura - 4} Z`
  const ultimo = pontos[pontos.length - 1]

  return (
    <svg width={largura} height={altura} viewBox={`0 0 ${largura} ${altura}`} aria-hidden>
      <path d={area} fill={cor} opacity={0.12} />
      <polyline points={linha} fill="none" stroke={cor} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={ultimo.x} cy={ultimo.y} r={3} fill={cor} />
    </svg>
  )
}

/* ---------- Rosca (donut) com legenda ---------- */
export interface ItemRosca { nome: string; valor: number; cor: string }

export function Rosca({ itens, centroRotulo, centroValor, tamanho = 150, espessura = 18, formatoValor = moeda }: {
  itens: ItemRosca[]
  centroRotulo?: string
  centroValor?: string
  tamanho?: number
  espessura?: number
  formatoValor?: (v: number) => string
}) {
  const total = itens.reduce((s, i) => s + i.valor, 0)
  const raio = (tamanho - espessura) / 2
  const circunferencia = 2 * Math.PI * raio
  let offset = 0

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative" style={{ width: tamanho, height: tamanho }}>
        <svg width={tamanho} height={tamanho} className="-rotate-90">
          <circle cx={tamanho / 2} cy={tamanho / 2} r={raio} fill="none" stroke="rgb(var(--cor-linha))" strokeWidth={espessura} />
          {total > 0 && itens.map((item, i) => {
            const porcao = (item.valor / total) * circunferencia
            const dash = `${porcao} ${circunferencia - porcao}`
            const el = (
              <circle
                key={i}
                cx={tamanho / 2}
                cy={tamanho / 2}
                r={raio}
                fill="none"
                stroke={item.cor}
                strokeWidth={espessura}
                strokeDasharray={dash}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            )
            offset += porcao
            return el
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] uppercase tracking-wide text-suave">{centroRotulo}</span>
          <span className="text-base font-bold tabular">{centroValor}</span>
        </div>
      </div>
      <div className="flex min-w-[150px] flex-col gap-1.5">
        {itens.length === 0 && <span className="text-sm text-suave">Sem dados no período.</span>}
        {itens.map((item, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: item.cor }} />
            <span className="truncate text-tinta">{item.nome}</span>
            <span className="ml-auto font-bold tabular">{formatoValor(item.valor)}</span>
            <span className="w-11 text-right text-xs text-suave tabular">
              {total > 0 ? `${Math.round((item.valor / total) * 100)}%` : '0%'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- Gráfico de área (Recharts) ---------- */
export interface PontoArea { nome: string; [chave: string]: string | number }

export function GraficoArea({ dados, chaves, cores, altura = 240, moedaNoEixo = true }: {
  dados: PontoArea[]
  /** nomes das chaves numéricas a plotar (ex.: ['entradas','saidas']) */
  chaves: string[]
  /** cores na mesma ordem das chaves */
  cores: string[]
  altura?: number
  moedaNoEixo?: boolean
}) {
  return (
    <div style={{ width: '100%', height: altura }}>
      <ResponsiveContainer>
        <AreaChart data={dados} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <defs>
            {chaves.map((chave, i) => (
              <linearGradient key={i} id={`grad-${chave}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={cores[i]} stopOpacity={0.35} />
                <stop offset="100%" stopColor={cores[i]} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--cor-linha))" vertical={false} />
          <XAxis dataKey="nome" tick={{ fill: 'rgb(var(--cor-suave))', fontSize: 12 }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fill: 'rgb(var(--cor-suave))', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
            width={58}
            tickFormatter={(v: number) => (moedaNoEixo ? `R$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}` : String(v))}
          />
          <Tooltip
            contentStyle={{
              background: 'rgb(var(--cor-painel))',
              border: '1px solid rgb(var(--cor-linha))',
              borderRadius: 12,
              color: 'rgb(var(--cor-tinta))',
              fontSize: 13,
            }}
            formatter={(valor: number | string) => (moedaNoEixo ? moeda(Number(valor)) : String(valor))}
          />
          {chaves.map((chave, i) => (
            <Area
              key={chave}
              type="monotone"
              dataKey={chave}
              stroke={cores[i]}
              strokeWidth={2.5}
              fill={`url(#grad-${chave})`}
              dot={false}
              activeDot={{ r: 4 }}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

/* ---------- Anel de progresso (meta) ---------- */
export function AnelProgresso({ pct, tamanho = 92, espessura = 10, cor = '#10b981' }: {
  pct: number
  tamanho?: number
  espessura?: number
  cor?: string
}) {
  const raio = (tamanho - espessura) / 2
  const circ = 2 * Math.PI * raio
  const porcao = Math.max(0, Math.min(1, pct / 100)) * circ
  return (
    <div className="relative" style={{ width: tamanho, height: tamanho }}>
      <svg width={tamanho} height={tamanho} className="-rotate-90">
        <circle cx={tamanho / 2} cy={tamanho / 2} r={raio} fill="none" stroke="rgb(var(--cor-linha))" strokeWidth={espessura} />
        <circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={raio}
          fill="none"
          stroke={cor}
          strokeWidth={espessura}
          strokeDasharray={`${porcao} ${circ - porcao}`}
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-sm font-bold tabular">{Math.round(pct)}%</div>
    </div>
  )
}
