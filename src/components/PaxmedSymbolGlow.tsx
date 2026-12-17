import { useId } from "react";
import type { ReactNode } from "react";
import { PAXTER_SYMBOL_PATH, PAXTER_SYMBOL_VIEWBOX } from "@/lib/paxter-symbol-path";

// Symbol light engine copied from PAXMED's PaxterSymbolPremium.tsx and
// PaxterGlintPremium (traceFlash.tsx), with the same defaults the symbol uses:
// size-relative pulsing aura, 3D metal image, gold sweep clipped by the traced
// outline and the fine spark running along it. Keyframes live unchanged in
// styles.css (pspAura, tfFlash, tfSweep). The aura is clipped to the metal so
// the panel behind the symbol stays untouched; delays come from the
// --pax-spark-delay / --pax-sweep-delay pair (or --pax-cycle-delay).
const SWEEP_WIDTH = 175;
const SWEEP_BRIGHT = 1.1;
const GLINT_WIDTH = 5;
// The source blurs the aura by 8px on a 44px symbol; keep that proportion.
const AURA_BLUR = 8 / 44;

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function PaxmedSymbolGlow({
  src,
  size,
}: {
  src: string;
  size: number;
}): ReactNode {
  const uid = useId().replaceAll(/[^a-zA-Z0-9_-]/gu, "");
  const maskId = `pmm-${uid}`;
  const sweepId = `pms-${uid}`;
  const glowId = `pmg-${uid}`;
  const o1 = clamp(0.5 * SWEEP_BRIGHT);
  const o2 = clamp(0.95 * SWEEP_BRIGHT);

  return (
    <span
      className="pax-symbol-glow"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img src={src} alt="" draggable={false} className="pax-symbol-metal" />
      <span className="pax-symbol-aura" style={{ maskImage: `url("${src}")` }}>
        <span
          className="psp-aura"
          style={{ inset: -size * 0.18, filter: `blur(${size * AURA_BLUR}px)` }}
        />
      </span>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${PAXTER_SYMBOL_VIEWBOX.w} ${PAXTER_SYMBOL_VIEWBOX.h}`}
        preserveAspectRatio="xMidYMid meet"
        className="pax-symbol-glint"
      >
        <defs>
          <mask id={maskId}>
            <path d={PAXTER_SYMBOL_PATH} fill="#fff" stroke="#fff" strokeWidth={2} />
          </mask>
          <linearGradient id={sweepId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffcf6e" stopOpacity="0" />
            <stop offset="38%" stopColor="#ffdf95" stopOpacity={o1} />
            <stop offset="50%" stopColor="#fff3cf" stopOpacity={o2} />
            <stop offset="62%" stopColor="#ffd986" stopOpacity={o1} />
            <stop offset="100%" stopColor="#ffcf6e" stopOpacity="0" />
          </linearGradient>
          <filter id={glowId} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3.4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g mask={`url(#${maskId})`}>
          <g className="tf-sweep">
            <rect
              x={-SWEEP_WIDTH}
              y="-60"
              width={SWEEP_WIDTH}
              height="500"
              fill={`url(#${sweepId})`}
              transform="skewX(-20)"
            />
          </g>
        </g>
        <path
          d={PAXTER_SYMBOL_PATH}
          pathLength={100}
          className="tf-flash"
          fill="none"
          stroke="#ffcf73"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={GLINT_WIDTH + 4}
          strokeOpacity={0.85}
          filter={`url(#${glowId})`}
        />
        <path
          d={PAXTER_SYMBOL_PATH}
          pathLength={100}
          className="tf-flash"
          fill="none"
          stroke="#ffe6a3"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={GLINT_WIDTH - 4}
        />
      </svg>
    </span>
  );
}
