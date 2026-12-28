import type { ReactNode } from "react";
import type { JawScan } from "./real-tooth";
import { useDesignedLens } from "./reformed-lens";
import { ReviewDelivery } from "./ReviewDelivery";
import { allowsLens } from "@/lib/case-map";
import { useConfirmedCaseMap } from "@/lib/case-map-store";
import { draftVersion } from "./piece-state";
import type { Draft } from "./piece-state";
import type { VeneerReform } from "@/lib/veneer-reform";
import { BASE_REFORM } from "@/lib/veneer-reform";
import type { MarginCoverage } from "@/lib/veneer-coverage";
import { FitPlanSummary } from "@/components/FitPlanSummary";

const modes: ReadonlyArray<[VeneerReform["mode"], number, string]> = [
  ["preserve", 0, "Preservar"],
  ["soften", 50, "Suavizar"],
  ["repair", 100, "Reparar"],
];
const contours: ReadonlyArray<[VeneerReform["contour"], string]> = [
  ["natural", "Natural"],
  ["square", "Reta"],
  ["round", "Redonda"],
  ["point", "Ponta"],
];
const wraps: ReadonlyArray<VeneerReform["wrap"]> = [0, 0.4, 0.8];
const mm = (x: number): string => x.toFixed(2).replace(".", ",") + " mm";
const style = (active: boolean): string => (active ? "pax-well pax-mini" : "pax-key pax-mini");

function EdgeReport({ data }: { data: MarginCoverage | null }): ReactNode {
  if (!data) {
    return <p className="pax-hint">Sem traçado cervical suficiente para comparar.</p>;
  }
  return (
    <details className="pax-hint mt-2">
      <summary className="cursor-pointer">
        {data.complete ? "Traçado coberto" : "Conferir margem"} · {mm(data.analysedMm)} de{" "}
        {mm(data.referenceMm)} · desvio máximo {mm(data.worstMm)}
      </summary>
      <p>
        Perímetro interno {mm(data.perimeterMm)} · borda cervical {mm(data.cervicalMm)} · pendência
        na referência {mm(data.pendingMm)}
      </p>
      <p>
        {data.pendingSegments.length} trechos a conferir nos dois sentidos · tolerância geométrica
        de 0,25 mm
      </p>
      <ol className="max-h-28 overflow-auto">
        {data.pendingSegments.map((part, index): ReactNode => (
          <li key={index}>
            {part.direction === "reference" ? "Referência" : "Lente"} · {mm(part.fromMm)} a{" "}
            {mm(part.toMm)}
          </li>
        ))}
      </ol>
    </details>
  );
}

type Props = {
  scan: JawScan;
  tooth: number;
  color: string;
  thickness: number;
  draft: Draft;
  onChange: (draft: Draft) => void;
};
function Studio({
  scan,
  tooth,
  color,
  thickness,
  draft,
  onChange,
}: Props): ReactNode {
  const { design, versions } = draft;
  const result = useDesignedLens(scan, tooth, thickness, design);
  const version = draftVersion(draft);
  const reviewLabel = scan.inspections?.get(tooth)?.reviewLabel === true;
  const labelIssue = reviewLabel ? "Revise a separação e a numeração FDI na arcada." : null;
  const change = (patch: Partial<VeneerReform>): void => {
    onChange({ ...draft, design: { ...design, ...patch } });
  };
  return (
    <section
      className="pax-well pax-stack mt-3 min-w-0 w-full"
      style={{ padding: "0.75rem" }}
      aria-label="Reforma da lente"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong className="pax-mini" style={{ textTransform: "none" }}>
          Lente {tooth} · {mm(thickness)} · {version}
        </strong>
        <button
          type="button"
          className="pax-key pax-mini"
          onClick={(): void => {
            change(BASE_REFORM);
          }}
        >
          Restaurar original
        </button>
      </div>
      {tooth % 10 === 3 ? (
        <button
          type="button"
          className={style(design.contour === "point" && design.mode !== "preserve")}
          aria-pressed={design.contour === "point" && design.mode !== "preserve"}
          onClick={(): void => {
            change({ mode: design.mode === "preserve" ? "soften" : design.mode, strength: design.mode === "preserve" ? 50 : design.strength, contour: "point" });
          }}
        >
          Canino mais pontudo
        </button>
      ) : null}
      <FitPlanSummary />
      <div role="group" aria-label="Face externa" className="mt-2 grid grid-cols-3 gap-1">
        {modes.map(([mode, strength, label]): ReactNode => (
          <button
            key={mode}
            type="button"
            className={style(mode === design.mode)}
            aria-pressed={mode === design.mode}
            onClick={(): void => {
              change({ mode, strength });
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {design.mode === "preserve" ? null : (
        <label className="pax-hint mt-2 flex items-center gap-2">
          Correção {design.strength}%
          <input
            aria-label="Correção externa"
            className="min-w-0 flex-1 accent-teal-800"
            type="range"
            min={0}
            max={100}
            step={5}
            value={design.strength}
            onChange={(event): void => {
              change({ strength: event.currentTarget.valueAsNumber });
            }}
          />
        </label>
      )}
      {tooth % 10 > 3 ? null : (
        <>
          <div
            className="mt-2 flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Contorno incisal"
          >
            <span className="pax-hint">Quina</span>
            {contours.map(([contour, label]): ReactNode => (
              <button
                key={contour}
                type="button"
                aria-pressed={design.contour === contour}
                className={style(design.contour === contour)}
                onClick={(): void => {
                  change({ contour });
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            className="mt-2 flex flex-wrap items-center gap-1"
            role="group"
            aria-label="Abraço incisal"
          >
            <span className="pax-hint">Abraço</span>
            {wraps.map((wrap): ReactNode => (
              <button
                key={wrap}
                style={{ textTransform: "none" }}
                type="button"
                aria-pressed={design.wrap === wrap}
                className={style(design.wrap === wrap)}
                onClick={(): void => {
                  change({ wrap });
                }}
              >
                {wrap === 0 ? "Sem retorno" : mm(wrap)}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-1">
        <button
          className="pax-key pax-mini"
          type="button"
          disabled={result?.warning !== null || version !== "Rascunho"}
          onClick={(): void => {
            onChange({ design, versions: [...versions, { ...design }] });
          }}
        >
          Salvar versão
        </button>
        {versions.map((item, i): ReactNode => (
          <button
            type="button"
            className={style(version === "V" + String(i + 1))}
            key={i}
            onClick={(): void => {
              onChange({ design: item, versions });
            }}
          >
            V{i + 1}
          </button>
        ))}
        <span className="pax-hint">Nesta sessão e espessura</span>
      </div>
      {result ? (
        <>
          {result.warning === null ? (
            <p className="pax-hint mt-2">
              Deslocamento externo máximo {mm(result.peakMm)} · sem contar o retorno
            </p>
          ) : (
            <p role="alert">{result.warning} Peça para revisão; sem liberação.</p>
          )}
          <EdgeReport data={result.coverage} />
          {result.contactTrimmed === true ? <p className="pax-hint mt-2">Contato recortado contra vizinhos reconstruídos. A topologia mudou; a margem anterior foi descartada e a liberação permanece bloqueada até nova conferência cervical.</p> : null}
          {reviewLabel ? (
            <p role="alert" className="my-2 text-xs text-amber-900">
              FDI {tooth} · O contorno pode incluir partes vizinhas. Confira a marcação na arcada.
            </p>
          ) : null}
          <ReviewDelivery
            mesh={result.mesh}
            toArch={result.toArch}
            tooth={tooth}
            coverage={result.coverage}
            warning={result.warning ?? labelIssue}
            design={design}
            thickness={thickness}
            version={version}
            color={color}
            {...(result.plan === undefined ? {} : { plan: result.plan })}
          />
        </>
      ) : (
        <p role="status" className="pax-hint">
          {result === null ? "Não foi possível formar a lente." : "Preparando superfície…"}
        </p>
      )}
    </section>
  );
}

/** Lens studio under the confirmed case map: a tooth left alone gets no lens, no package and spends no credit.
 * @param props Scan, tooth and draft of the lens.
 * @returns The studio, or a notice when the tooth is outside the confirmed plan.
 */
export default function LensStudio(props: Props): ReactNode {
  const map = useConfirmedCaseMap();
  if (map !== null && !allowsLens(map, props.tooth)) {
    return <section className="pax-well pax-stack p-3 text-xs" role="status" data-testid="lens-out-of-plan"><p className="font-semibold">Dente {props.tooth} fora do plano confirmado</p><p className="pax-hint">Mapa do caso versão {map.versao} · este dente não recebe lente. Mude a decisão no Mapa do caso para desenhar aqui.</p></section>;
  }
  return <Studio {...props} />;
}
