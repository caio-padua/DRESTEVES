import type { ReactNode } from "react";

type Props = { variant: "feminino" | "masculino"; shade: string };

// Upper teeth widths from midline outwards: central, lateral, canine, premolar.
const widths = [44, 34, 32, 26];

function toothPath(x: number, w: number, h: number, round: number): string {
  const top = 58;
  return `M${x} ${top} L${x + w} ${top} L${x + w} ${top + h - round} Q${x + w} ${top + h} ${x + w - round} ${top + h} L${x + round} ${top + h} Q${x} ${top + h} ${x} ${top + h - round} Z`;
}

export function SmileModel({ variant, shade }: Props): ReactNode {
  const round = variant === "feminino" ? 14 : 5;
  const heights = variant === "feminino" ? [62, 54, 58, 48] : [66, 58, 62, 52];
  const teeth: Array<{ x: number; w: number; h: number }> = [];
  let right = 200;
  let left = 200;
  widths.forEach((w, i) => {
    const h = heights[i] ?? 50;
    teeth.push({ x: right, w, h }, { x: left - w, w, h });
    right += w + 1.5;
    left -= w + 1.5;
  });
  const lip = variant === "feminino" ? "var(--smile-lip-f)" : "var(--smile-lip-m)";
  return (
    <svg viewBox="0 0 400 200" role="img" aria-label={`Modelo de sorriso ${variant} na cor ${shade}`} className="w-full" data-shade={shade}>
      <defs>
        <linearGradient id={`enamel-${variant}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sample)" />
          <stop offset="0.75" stopColor="var(--sample)" />
          <stop offset="1" stopColor="var(--smile-incisal)" />
        </linearGradient>
        <clipPath id={`mouth-${variant}`}>
          <path d="M40 92 Q200 20 360 92 Q200 180 40 92 Z" />
        </clipPath>
      </defs>
      <path d="M40 92 Q200 20 360 92 Q200 180 40 92 Z" fill="var(--smile-mouth)" />
      <g clipPath={`url(#mouth-${variant})`}>
        <rect x="0" y="20" width="400" height="42" fill="var(--smile-gum)" />
        {teeth.map((t) => (
          <path key={t.x} d={toothPath(t.x, t.w, t.h, round)} fill={`url(#enamel-${variant})`} stroke="var(--smile-line)" strokeWidth="1" />
        ))}
      </g>
      <path d={variant === "feminino" ? "M20 92 Q120 30 200 58 Q280 30 380 92 Q200 40 20 92 Z" : "M24 92 Q120 28 200 38 Q280 28 376 92 Q200 44 24 92 Z"} fill={lip} />
      <path d={variant === "feminino" ? "M20 92 Q200 168 380 92 Q300 196 200 198 Q100 196 20 92 Z" : "M24 92 Q200 164 376 92 Q300 186 200 188 Q100 186 24 92 Z"} fill={lip} />
    </svg>
  );
}

export function ToothModel({ shade }: { shade: string }): ReactNode {
  return (
    <svg viewBox="0 0 120 200" role="img" aria-label={`Dente incisivo central na cor ${shade}`} className="h-full w-auto" data-shade={shade}>
      <defs>
        <linearGradient id="tooth-body" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="var(--smile-line)" />
          <stop offset="0.18" stopColor="var(--sample)" />
          <stop offset="0.82" stopColor="var(--sample)" />
          <stop offset="1" stopColor="var(--smile-line)" />
        </linearGradient>
        <linearGradient id="tooth-edge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.7" stopColor="var(--sample)" stopOpacity="0" />
          <stop offset="1" stopColor="var(--smile-incisal)" />
        </linearGradient>
      </defs>
      <path d="M22 18 Q60 4 98 18 L104 150 Q104 186 60 190 Q16 186 16 150 Z" fill="url(#tooth-body)" />
      <path d="M22 18 Q60 4 98 18 L104 150 Q104 186 60 190 Q16 186 16 150 Z" fill="url(#tooth-edge)" />
      <path d="M36 40 Q42 110 40 160" stroke="var(--shade-highlight)" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}
