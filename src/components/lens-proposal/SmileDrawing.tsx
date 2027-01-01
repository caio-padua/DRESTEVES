import { useId } from "react";
import type { ReactNode } from "react";
import type { ToothProposal } from "@/lib/lens-proposal";

type Props = { jaw: "upper" | "lower"; teeth: ReadonlyArray<ToothProposal>; proposed: boolean; shade: string; label: string };
type Placed = { t: ToothProposal; left: number; right: number; gum: number; edge: number; mesialLeft: boolean; fresh: boolean };

const S = 15;
const PAD = 3;
const ROOT = 4;
// Screen references of each shade, approximate: the real shade is chosen on the guide in the clinic.
const shadeColors = new Map([["BL1", "#f7f1e4"], ["BL2", "#f2ead8"], ["BL3", "#eee3cb"], ["BL4", "#eadcbe"], ["A1", "#e8d9b5"], ["A2", "#e2cfa3"], ["B1", "#e9dcba"]]);
const today = "#dccaa2";
const isLeft = (fdi: number): boolean => Math.floor(fdi / 10) === 2 || Math.floor(fdi / 10) === 3;

function place(teeth: ReadonlyArray<ToothProposal>, proposed: boolean, upper: boolean): Array<Placed> {
  const out: Array<Placed> = [];
  for (const left of [false, true]) {
    let edge = 0;
    for (const t of teeth.filter((x): boolean => isLeft(x.fdi) === left).toSorted((a, b): number => (a.fdi % 10) - (b.fdi % 10))) {
      const fresh = proposed && t.piece !== "mantida";
      const width = fresh ? t.width : t.widthNow;
      const height = fresh ? t.height : t.heightNow;
      const gum = fresh ? t.gumCut : 0;
      const near = edge;
      edge += width;
      // Heights grow away from the gum: downward on the upper arch, upward on the lower one.
      const dir = upper ? 1 : -1;
      out.push({ t, left: left ? near : -edge, right: left ? edge : -near, gum: -dir * gum, edge: dir * (height - gum), mesialLeft: left, fresh });
    }
  }
  return out;
}

/** One arch seen from the front as a smile, drawn from the stored numbers: today or as proposed.
 * @param props Arch, stored teeth, which moment to draw and the shade.
 * @returns Drawing.
 */
export function SmileDrawing(props: Props): ReactNode {
  const { jaw, teeth, proposed, shade, label } = props;
  const id = useId();
  const upper = jaw === "upper";
  const placed = place(teeth, proposed, upper);
  if (placed.length === 0) { return null; }
  const min = Math.min(...placed.map((p): number => p.left)) - PAD;
  const max = Math.max(...placed.map((p): number => p.right)) + PAD;
  const tall = Math.max(...teeth.map((t): number => Math.max(t.height, t.heightNow))) + 1.5;
  const width = (max - min) * S;
  const height = (tall + ROOT + 2.5) * S;
  const zero = upper ? (ROOT + 1) * S : height - (ROOT + 1) * S;
  const x = (mm: number): number => (mm - min) * S;
  const y = (mm: number): number => zero + mm * S;
  const dir = upper ? 1 : -1;
  const color = shadeColors.get(shade) ?? shadeColors.get("BL2") ?? today;
  const gumPath = placed.toSorted((a, b): number => a.left - b.left).map((p, index): string => {
    const papilla = y(p.gum + dir * 1.3);
    const start = index === 0 ? `M 0 ${String(papilla)} L ${String(x(p.left))} ${String(papilla)}` : "";
    return `${start} Q ${String(x((p.left + p.right) / 2))} ${String(y(p.gum - dir * 1.5))} ${String(x(p.right))} ${String(papilla)}`;
  }).join(" ");
  const far = upper ? 0 : height;

  return (
    <svg viewBox={`0 0 ${String(width)} ${String(height)}`} role="img" aria-label={label} className="w-full rounded-lg">
      <defs>
        <linearGradient id={`${id}-mouth`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a1216" /><stop offset="1" stopColor="#12070a" /></linearGradient>
        <linearGradient id={`${id}-gum`} x1="0" y1={upper ? "0" : "1"} x2="0" y2={upper ? "1" : "0"}><stop offset="0" stopColor="#b8625f" /><stop offset="1" stopColor="#e79a93" /></linearGradient>
        <linearGradient id={`${id}-new`} x1="0" y1={upper ? "0" : "1"} x2="0" y2={upper ? "1" : "0"}><stop offset="0" stopColor={color} /><stop offset="0.72" stopColor="#ffffff" /><stop offset="1" stopColor="#dfe8f2" /></linearGradient>
        <linearGradient id={`${id}-old`} x1="0" y1={upper ? "0" : "1"} x2="0" y2={upper ? "1" : "0"}><stop offset="0" stopColor="#cdb78a" /><stop offset="1" stopColor={today} /></linearGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffffff" stopOpacity="0" /><stop offset="0.35" stopColor="#ffffff" stopOpacity="0.5" /><stop offset="0.6" stopColor="#ffffff" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width={width} height={height} rx={14} fill={`url(#${id}-mouth)`} />
      {placed.map((p) => {
        const gap = 0.12;
        const l = x(p.left + gap);
        const r = x(p.right - gap);
        const e = y(p.edge);
        const root = y(-dir * ROOT);
        const cm = p.t.edge.chamferMesial * 2.4 * S;
        const cd = p.t.edge.chamferDistal * 2.4 * S;
        const cl = Math.min(p.mesialLeft ? cm : cd, (r - l) / 2.2);
        const cr = Math.min(p.mesialLeft ? cd : cm, (r - l) / 2.2);
        const d = `M ${String(l)} ${String(root)} L ${String(l)} ${String(e - dir * cl)} Q ${String(l)} ${String(e)} ${String(l + cl)} ${String(e)} L ${String(r - cr)} ${String(e)} Q ${String(r)} ${String(e)} ${String(r)} ${String(e - dir * cr)} L ${String(r)} ${String(root)} Z`;
        return (
          <g key={p.t.fdi}>
            <path d={d} fill={`url(#${id}-${p.fresh ? "new" : "old"})`} stroke="#00000055" strokeWidth={0.8} />
            <path d={d} fill={`url(#${id}-shine)`} opacity={p.fresh ? 0.9 : 0.45} />
          </g>
        );
      })}
      <path d={`${gumPath} L ${String(width)} ${String(y(dir * 1.3))} L ${String(width)} ${String(far)} L 0 ${String(far)} Z`} fill={`url(#${id}-gum)`} />
      {placed.map((p) => <text key={p.t.fdi} x={x((p.left + p.right) / 2)} y={y(-dir * (ROOT - 0.6)) + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={p.fresh ? "#fff6dc" : "#5b2b2b"}>{p.t.fdi}</text>)}
    </svg>
  );
}
