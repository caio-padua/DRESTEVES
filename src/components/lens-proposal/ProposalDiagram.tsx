import type { ReactNode } from "react";
import type { ToothMeasure, ToothProposal } from "@/lib/lens-proposal";

type Props = { jaw: "upper" | "lower"; measures: ReadonlyArray<ToothMeasure>; teeth: ReadonlyArray<ToothProposal>; shift: number; selected: number | null; onPick: (fdi: number) => void };
type Box = { fdi: number; mesial: number; distal: number };

const S = 9;
const sign = (box: Box): number => (box.distal >= box.mesial ? 1 : -1);
const isLeft = (fdi: number): boolean => Math.floor(fdi / 10) === 2 || Math.floor(fdi / 10) === 3;

// Unrolled arch: each tooth between its mesial and distal edge, millimetres from the dental midline, patient's left positive.
function layout(measures: ReadonlyArray<ToothMeasure>): Map<number, Box> {
  const out = new Map<number, Box>();
  for (const left of [false, true]) {
    let edge = 0;
    for (const t of measures.filter((m): boolean => isLeft(m.fdi) === left).toSorted((a, b): number => (a.fdi % 10) - (b.fdi % 10))) {
      const mesial = edge + t.gapMesial;
      edge = mesial + t.width;
      out.set(t.fdi, { fdi: t.fdi, mesial: left ? mesial : -mesial, distal: left ? edge : -edge });
    }
  }
  return out;
}

/** The owner's two drawings made from the numbers: the arch seen from the front and from above, today and as proposed.
 * @param props Measures, proposal, the midline used and the selection.
 * @returns Two diagrams.
 */
export function ProposalDiagram(props: Props): ReactNode {
  const { jaw, measures, teeth, shift, selected, onPick } = props;
  const boxes = layout(measures);
  const shown = teeth.flatMap((t): Array<{ t: ToothProposal; m: ToothMeasure; box: Box }> => {
    const m = measures.find((x): boolean => x.fdi === t.fdi);
    const box = boxes.get(t.fdi);
    return m === undefined || box === undefined ? [] : [{ t, m, box }];
  });
  if (shown.length === 0) { return <p className="pax-hint">Sem dentes para desenhar nesta arcada</p>; }
  const edges = shown.flatMap(({ box }): Array<number> => [box.mesial, box.distal]);
  const min = Math.min(...edges) - 2;
  const width = (Math.max(...edges) + 2 - min) * S;
  const x = (value: number): number => (value - min) * S;
  const top = Math.max(...shown.map(({ m }): number => m.incisal)) + 2.5;
  const bottom = Math.min(...shown.map(({ m, t }): number => m.gingival - t.gumCut)) - 2;
  const height = (top - bottom) * S;
  // The upper arch hangs from the gum; the lower one stands on it.
  const y = (value: number): number => (jaw === "upper" ? (value - bottom) * S : (top - value) * S);
  const faceHeight = 8.5 * S;
  const fy = (value: number): number => faceHeight / 2 + value * S;

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <figure className="min-w-0">
        <figcaption className="pax-label mb-1">Vista de frente · alinha a altura</figcaption>
        <svg viewBox={`0 0 ${String(width)} ${String(height)}`} role="img" aria-label="Arcada de frente: dente de hoje preenchido, proposta em contorno dourado, gengivoplastia em vermelho" className="w-full rounded-md bg-[#0b1629]">
          {shown.map(({ t, m, box }) => {
            const s = sign(box);
            const left = Math.min(x(box.mesial), x(box.distal));
            const nm = box.mesial - s * t.mesialAdd;
            const nd = box.distal + s * t.distalAdd;
            const nx = Math.min(x(nm), x(nd));
            const edge = m.incisal + t.incisalAdd - t.incisalCut;
            const gum = m.gingival - t.gumCut;
            const ys = [y(m.gingival), y(m.incisal)];
            const ns = [y(gum), y(edge)];
            const kept = t.piece === "mantida";
            return (
              <g key={t.fdi} role="button" tabIndex={0} aria-label={`Dente ${String(t.fdi)}`} className="cursor-pointer" onClick={(): void => { onPick(t.fdi); }} onKeyDown={(event): void => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onPick(t.fdi); } }}>
                {t.gumCut > 0 ? <rect x={nx} y={Math.min(y(m.gingival), y(gum))} width={Math.abs(x(nd) - x(nm))} height={Math.abs(y(m.gingival) - y(gum))} fill="#e0564f" opacity={0.75} /> : null}
                <rect x={left} y={Math.min(...ys)} width={Math.abs(x(box.distal) - x(box.mesial))} height={Math.abs((ys[1] ?? 0) - (ys[0] ?? 0))} rx={5} fill={kept ? "#7d8aa3" : "#d9cfb4"} opacity={kept ? 0.55 : 0.8} />
                {kept ? null : <rect x={nx} y={Math.min(...ns)} width={Math.abs(x(nd) - x(nm))} height={Math.abs((ns[1] ?? 0) - (ns[0] ?? 0))} rx={6} fill="#ffffff" fillOpacity={0.16} stroke={t.piece === "coroa" ? "#7fd1ff" : "#e8c36a"} strokeWidth={selected === t.fdi ? 3 : 1.6} />}
                <text x={(x(box.mesial) + x(box.distal)) / 2} y={(Math.min(...ys) + Math.max(...ys)) / 2 + 4} textAnchor="middle" fontSize={11} fill="#0b1629" fontWeight={700}>{t.fdi}</text>
              </g>
            );
          })}
          <line x1={x(0)} x2={x(0)} y1={0} y2={height} stroke="#9aa7bd" strokeDasharray="4 4" />
          <line x1={x(shift)} x2={x(shift)} y1={0} y2={height} stroke="#e8c36a" strokeWidth={2} />
        </svg>
      </figure>
      <figure className="min-w-0">
        <figcaption className="pax-label mb-1">Vista de cima · alinha a face</figcaption>
        <svg viewBox={`0 0 ${String(width)} ${String(faceHeight)}`} role="img" aria-label="Arcada de cima, desenrolada: dente de hoje preenchido, lente em dourado na frente, desgaste em vermelho" className="w-full rounded-md bg-[#0b1629]">
          {shown.map(({ t, m, box }) => {
            const left = Math.min(x(box.mesial), x(box.distal));
            const w = Math.abs(x(box.distal) - x(box.mesial));
            const face = fy(m.facial);
            const kept = t.piece === "mantida";
            return (
              <g key={t.fdi}>
                <rect x={left + 1} y={face - 3 * S} width={w - 2} height={3 * S} rx={6} fill={kept ? "#7d8aa3" : "#d9cfb4"} opacity={kept ? 0.55 : 0.8} />
                {kept ? null : <rect x={left + 1} y={face - t.prepFacial * S} width={w - 2} height={Math.max(1.5, t.thickness * S)} rx={2} fill={t.piece === "coroa" ? "#7fd1ff" : "#e8c36a"} />}
                {t.prepFacial > 0.05 ? <rect x={left + 1} y={face - t.prepFacial * S} width={w - 2} height={t.prepFacial * S} fill="#e0564f" opacity={0.8} /> : null}
                <text x={left + w / 2} y={face - 1.2 * S} textAnchor="middle" fontSize={11} fill="#0b1629" fontWeight={700}>{t.fdi}</text>
              </g>
            );
          })}
          <text x={6} y={faceHeight - 6} fontSize={10} fill="#9aa7bd">bochecha e lábio</text>
          <text x={6} y={12} fontSize={10} fill="#9aa7bd">língua</text>
        </svg>
      </figure>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs lg:col-span-2">
        {[["Dente de hoje", "#d9cfb4"], ["Lente proposta", "#e8c36a"], ["Coroa proposta", "#7fd1ff"], ["Peça mantida", "#7d8aa3"], ["Gengivoplastia ou desgaste", "#e0564f"], ["Linha média planejada", "#e8c36a"]].map(([name, color]) => <li key={name} className="flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: color }} />{name}</li>)}
      </ul>
    </div>
  );
}
