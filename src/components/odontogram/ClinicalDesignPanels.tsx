import { useMemo } from "react";
import type { ReactNode } from "react";
import { Download, Minus, Plus } from "lucide-react";
import type { JawScan } from "./real-tooth";
import {
  aestheticCutMm,
  downloadGingiva,
  measureScanCrown,
  veneerProfile,
  veneerProfiles,
} from "@/lib/scan-restorations";
import type { CrownMeasurement, TissueView, VeneerProfileId } from "@/lib/scan-restorations";

const jaws: ReadonlyArray<"upper" | "lower"> = ["upper", "lower"];
const views: ReadonlyArray<{ id: TissueView; label: string }> = [
  { id: "arcada", label: "Arcada" },
  { id: "gengiva", label: "Só gengiva" },
  { id: "dentes", label: "Só dentes" },
];
type Scans = Partial<Record<"upper" | "lower", JawScan>>;
type SharedProps = { scans: Scans; selected: number | null; onSelect: (tooth: number) => void };

function measurements(scans: Scans): Array<CrownMeasurement> {
  return jaws
    .flatMap((jaw): Array<CrownMeasurement> => {
      const scan = scans[jaw];
      if (scan === undefined) {
        return [];
      }
      return scan.seg.sites.flatMap((site): Array<CrownMeasurement> => {
        const measure = measureScanCrown(scan, site.tooth);
        return measure === null ? [] : [measure];
      });
    })
    .toSorted((a, b): number => a.tooth - b.tooth);
}

const mm = (value: number): string => `${value.toFixed(1).replace(".", ",")} mm`;

type GumProps = SharedProps & {
  cuts: Readonly<Record<number, number>>;
  onCuts: (cuts: Record<number, number>) => void;
  view: TissueView;
  onView: (view: TissueView) => void;
};

export function GingivaPlanner(props: GumProps): ReactNode {
  const rows = useMemo((): Array<CrownMeasurement> => measurements(props.scans), [props.scans]);
  const current = rows.find((row): boolean => row.tooth === props.selected) ?? null;
  const cut = current === null ? 0 : (props.cuts[current.tooth] ?? 0);
  const setCut = (tooth: number, value: number): void => {
    props.onCuts({ ...props.cuts, [tooth]: Math.min(3, Math.max(0, Math.round(value * 10) / 10)) });
  };
  const propose = (): void => {
    props.onCuts(
      Object.fromEntries(rows.map((row): [number, number] => [row.tooth, aestheticCutMm(row)])),
    );
  };
  return (
    <div className="pax-well pax-stack mt-3 w-full" style={{ padding: "0.75rem" }} id="gum-menu">
      <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Isolar tecidos do STL">
        {views.map((item): ReactNode => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={props.view === item.id}
            onClick={(): void => {
              props.onView(item.id);
            }}
            className={props.view === item.id ? "pax-well pax-mini" : "pax-key pax-mini"}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-1" aria-label="Dentes delimitados">
        {rows.map((row): ReactNode => (
          <button
            key={row.tooth}
            type="button"
            aria-pressed={props.selected === row.tooth}
            onClick={(): void => {
              props.onSelect(row.tooth);
            }}
            className={props.selected === row.tooth ? "pax-well pax-mini" : "pax-key pax-mini"}
          >
            {row.tooth}
          </button>
        ))}
      </div>
      {current === null ? (
        <p className="pax-hint mt-3">Selecione um dente delimitado</p>
      ) : (
        <>
          <dl className="pax-grid mt-3">
            <dt>Coroa atual</dt>
            <dd className="pax-well pax-num">{mm(current.heightMm)}</dd>
            <dt>Largura</dt>
            <dd className="pax-well pax-num">{mm(current.widthMm)}</dd>
            <dt>Recorte proposto</dt>
            <dd className="pax-well pax-num">{mm(cut)}</dd>
            <dt>Nova coroa</dt>
            <dd className="pax-well pax-num">{mm(current.heightMm + cut)}</dd>
          </dl>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              className="pax-key"
              aria-label={`Diminuir recorte do dente ${String(current.tooth)}`}
              disabled={cut <= 0}
              onClick={(): void => {
                setCut(current.tooth, cut - 0.1);
              }}
            >
              <Minus size={14} />
              0,1 mm
            </button>
            <button
              type="button"
              className="pax-key"
              aria-label={`Aumentar recorte do dente ${String(current.tooth)}`}
              disabled={cut >= 3}
              onClick={(): void => {
                setCut(current.tooth, cut + 0.1);
              }}
            >
              <Plus size={14} />
              0,1 mm
            </button>
          </div>
        </>
      )}
      <button
        type="button"
        className="pax-key mt-2 w-full"
        disabled={rows.length === 0}
        onClick={propose}
      >
        Propor contorno estético
      </button>
      <ul className="pax-hints mt-2">
        <li>Meta L/C · 80%</li>
        <li>Dentista revisa</li>
        <li>Sondagem define limite</li>
      </ul>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {jaws.map((jaw): ReactNode => {
          const scan = props.scans[jaw];
          return (
            <button
              key={jaw}
              type="button"
              className="pax-key"
              disabled={scan === undefined}
              onClick={(): void => {
                if (scan !== undefined) {
                  downloadGingiva(scan);
                }
              }}
            >
              <Download size={14} />
              Gengiva {jaw === "upper" ? "superior" : "inferior"}
            </button>
          );
        })}
      </div>
    </div>
  );
}

type VeneerProps = SharedProps & {
  disabledTeeth: ReadonlyArray<number>;
  visibleJaw: string;
  onAll: () => void;
  profile: VeneerProfileId;
  onProfile: (profile: VeneerProfileId) => void;
  veneers: Readonly<Record<number, VeneerProfileId>>;
  onVeneers: (veneers: Record<number, VeneerProfileId>) => void;
};

export function VeneerPlanner(props: VeneerProps): ReactNode {
  const rows = useMemo((): Array<CrownMeasurement> => measurements(props.scans), [props.scans]);
  const eligible = rows.filter(
    (row): boolean =>
      props.scans[row.jaw]?.bodies.has(row.tooth) === true &&
      !props.disabledTeeth.includes(row.tooth) &&
      (props.visibleJaw === "both" || props.visibleJaw === row.jaw),
  );
  const chosen = eligible.filter((row): boolean => props.veneers[row.tooth] !== undefined);
  const toggle = (tooth: number): void => {
    if (props.veneers[tooth] === undefined) {
      props.onVeneers({ ...props.veneers, [tooth]: props.profile });
      props.onSelect(tooth);
      return;
    }
    props.onVeneers(
      Object.fromEntries(
        Object.entries(props.veneers).filter(([id]): boolean => Number(id) !== tooth),
      ),
    );
  };
  return (
    <div className="pax-well pax-stack mt-3 w-full" style={{ padding: "0.75rem" }} id="veneer-menu">
      <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Perfil da lente">
        {veneerProfiles.map((profile): ReactNode => (
          <button
            key={profile.id}
            type="button"
            role="radio"
            aria-checked={props.profile === profile.id}
            title={profile.detail}
            onClick={(): void => {
              props.onProfile(profile.id);
            }}
            className={props.profile === profile.id ? "pax-well pax-mini" : "pax-key pax-mini"}
          >
            {profile.label}
            <span className="pax-num whitespace-nowrap lowercase">{mm(profile.thicknessMm)}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="pax-key mt-2 w-full"
        disabled={eligible.length === 0}
        onClick={props.onAll}
      >
        Criar nos dentes visíveis
      </button>
      <div className="mt-3 flex flex-wrap gap-1" aria-label="Lentes por dente">
        {eligible.map((row): ReactNode => (
          <button
            key={row.tooth}
            type="button"
            aria-pressed={props.veneers[row.tooth] !== undefined}
            onClick={(): void => {
              toggle(row.tooth);
            }}
            className={
              props.veneers[row.tooth] === undefined ? "pax-key pax-mini" : "pax-well pax-mini"
            }
          >
            {row.tooth}
          </button>
        ))}
      </div>
      {chosen.length === 0 ? (
        <p className="pax-hint mt-3">Escolha os dentes para encaixar as lentes</p>
      ) : (
        <div className="mt-3 max-h-64 overflow-auto pr-1">
          <table className="w-full min-w-[330px] text-left text-xs">
            <caption className="sr-only">Dimensões da coroa e espessura nominal da lente</caption>
            <thead>
              <tr>
                <th className="pb-1">Dente</th>
                <th className="pb-1">C × L</th>
                <th className="pb-1">Espessura</th>
                <th className="pb-1">Revisar</th>
              </tr>
            </thead>
            <tbody>
              {chosen.map((row): ReactNode => {
                const id = props.veneers[row.tooth] ?? props.profile;
                const scan = props.scans[row.jaw];
                return (
                  <tr key={row.tooth} className="border-t border-primary/15">
                    <th className="py-1 pax-num">{row.tooth}</th>
                    <td className="py-1 pax-num">
                      {mm(row.heightMm)} × {mm(row.widthMm)}
                    </td>
                    <td className="py-1 pax-num">{mm(veneerProfile(id).thicknessMm)}</td>
                    <td className="py-1">
                      <button
                        type="button"
                        className="pax-key pax-mini"
                        aria-label={`Revisar e baixar lente ${String(row.tooth)}`}
                        disabled={scan === undefined}
                        onClick={(): void => {
                          props.onSelect(row.tooth);
                        }}
                      >
                        <Download size={13} />
                        Ver
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="pax-hint">Ver abre o estúdio e a entrega no painel 2.</p>
      <ul className="pax-hints mt-2">
        <li>Coroa original</li>
        <li>Espessura nominal</li>
        <li>Revisão protética</li>
      </ul>
    </div>
  );
}
