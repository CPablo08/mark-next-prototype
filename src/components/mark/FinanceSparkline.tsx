"use client";

type Props = {
  prices: number[];
  /** True = cyan (up / flat), false = amber (down) */
  up: boolean;
  /** Shown top-right inside chart, e.g. "7d" */
  periodLabel?: string;
};

export function FinanceSparkline({ prices, up, periodLabel = "7d" }: Props) {
  const w = 100;
  const h = 44;
  const padL = 10;
  const padR = 4;
  const padT = 10;
  const padB = 12;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  if (prices.length < 2) {
    return (
      <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full text-zinc-600" preserveAspectRatio="none">
        <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle" className="fill-current text-[8px]">
          —
        </text>
      </svg>
    );
  }

  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  const span = hi - lo || 1;
  const gridStroke = "rgba(148, 163, 184, 0.12)";
  const stroke = up ? "rgba(34, 211, 238, 0.92)" : "rgba(251, 191, 36, 0.92)";
  const fill = up ? "rgba(34, 211, 238, 0.12)" : "rgba(251, 191, 36, 0.1)";
  const labelFill = "rgba(161, 161, 170, 0.85)";

  const gx = (i: number) => padL + (i / (prices.length - 1)) * innerW;
  const gy = (p: number) => padT + (1 - (p - lo) / span) * innerH;

  let lineD = "";
  prices.forEach((p, i) => {
    const x = gx(i);
    const y = gy(p);
    lineD += `${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)} `;
  });
  const lastX = gx(prices.length - 1);
  const areaD = `${lineD.trim()} L ${lastX.toFixed(2)} ${padT + innerH} L ${padL.toFixed(2)} ${padT + innerH} Z`;

  const fmtShort = (n: number) => {
    if (n >= 1e12) return `${(n / 1e12).toFixed(2)}T`;
    if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
    if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
    if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
    if (n >= 100) return n.toFixed(0);
    if (n >= 1) return n.toFixed(2);
    return n.toPrecision(3);
  };

  const g0 = padT + innerH * 0.25;
  const g1 = padT + innerH * 0.5;
  const g2 = padT + innerH * 0.75;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full" preserveAspectRatio="none">
      <text
        x={w - padR}
        y={padT - 1}
        textAnchor="end"
        className="fill-[rgba(113,113,122,0.9)]"
        style={{ fontSize: 5.5 }}
      >
        {periodLabel}
      </text>
      <line x1={padL} y1={g0} x2={padL + innerW} y2={g0} stroke={gridStroke} strokeWidth="0.5" />
      <line x1={padL} y1={g1} x2={padL + innerW} y2={g1} stroke={gridStroke} strokeWidth="0.5" />
      <line x1={padL} y1={g2} x2={padL + innerW} y2={g2} stroke={gridStroke} strokeWidth="0.5" />
      <text x={padL} y={padT + 4} fill={labelFill} style={{ fontSize: 5.5 }}>
        {fmtShort(hi)}
      </text>
      <text x={padL} y={padT + innerH + 1} fill={labelFill} style={{ fontSize: 5.5 }}>
        {fmtShort(lo)}
      </text>
      <path d={areaD} fill={fill} stroke="none" />
      <path d={lineD.trim()} fill="none" stroke={stroke} strokeWidth="1.35" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
