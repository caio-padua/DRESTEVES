import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Download, Minus, Plus } from "lucide-react";
import type { JawScan } from "./real-tooth";
import { aestheticCutMm, downloadGingiva, downloadStl, measureScanCrown, veneerProfile, veneerProfiles } from "@/lib/scan-restorations";
import type { CrownMeasurement, TissueView, VeneerProfileId } from "@/lib/scan-restorations";

/**
 * Lens STL for the prosthetist, grown from the same filled tooth the isolated panel shows;
 * never substitutes a different source when loading fails.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @param profile - Veneer profile.
 * @returns Null after delivery or the error message to display beside the download.
 */
async function exportVeneer(scan: JawScan, tooth: number, profile: VeneerProfileId): Promise<string | null> {
  try {
    const { loadScanVeneer } = await import("./filled-tooth");
    const mesh = await loadScanVeneer(scan, tooth, veneerProfile(profile).thicknessMm);
    if (mesh === null) { return "Não foi possível preparar a lente deste dente."; }
    downloadStl(`lente-${String(tooth)}-${profile}.stl`, mesh.positions, mesh.index);
    return null;
  } catch {
    return "Não foi possível preparar a lente. Tente novamente.";
  }
}

type Scans = Partial<Record<"upper" | "lower", JawScan>>;
type SharedProps = { scans: Scans; selected: number | null; onSelect: (tooth: number) => void };

function measurements(scans: Scans): Array<CrownMeasurement> {
  return (["upper", "lower"] as const).flatMap((jaw) => {
    const scan = scans[jaw];
    if (scan === undefined) { return []; }
    return scan.seg.sites.flatMap((site) => {
      const measure = measureScanCrown(scan, site.tooth);
      return measure === null ? [] : [measure];
    });
  }).toSorted((a, b) => a.tooth - b.tooth);
}

const mm = (value: number): string => `${value.toFixed(1).replace(".", ",")} mm`;

type GumProps = SharedProps & {
  cuts: Readonly<Record<number, number>>;
  onCuts: (cuts: Record<number, number>) => void;
  view: TissueView;
  onView: (view: TissueView) => void;
};

export function GingivaPlanner(props: GumProps): ReactNode {
  const rows = useMemo(() => measurements(props.scans), [props.scans]);
  const current = rows.find((row) => row.tooth === props.selected) ?? null;
  const cut = current === null ? 0 : props.cuts[current.tooth] ?? 0;
  const setCut = (tooth: number, value: number): void => { props.onCuts({ ...props.cuts, [tooth]: Math.min(3, Math.max(0, Math.round(value * 10) / 10)) }); };
  const propose = (): void => { props.onCuts(Object.fromEntries(rows.map((row) => [row.tooth, aestheticCutMm(row)]))); };
  return <div className="pax-well mt-3 flex flex-col items-stretch justify-start gap-2 p-3" id="gum-menu">
    <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Isolar tecidos do STL">
      {([{ id: "arcada", label: "Arcada" }, { id: "gengiva", label: "Só gengiva" }, { id: "dentes", label: "Só dentes" }] as const).map((item) => <button key={item.id} type="button" role="radio" aria-checked={props.view === item.id} onClick={() => { props.onView(item.id); }} className={props.view === item.id ? "pax-well pax-mini" : "pax-key pax-mini"}>{item.label}</button>)}
    </div>
    <div className="mt-3 flex flex-wrap gap-1" aria-label="Dentes delimitados">
      {rows.map((row) => <button key={row.tooth} type="button" aria-pressed={props.selected === row.tooth} onClick={() => { props.onSelect(row.tooth); }} className={props.selected === row.tooth ? "pax-well pax-mini" : "pax-key pax-mini"}>{row.tooth}</button>)}
    </div>
    {current === null ? <p className="pax-hint mt-3">Selecione um dente delimitado</p> : <>
      <dl className="pax-grid mt-3">
        <dt>Coroa atual</dt><dd className="pax-well pax-num">{mm(current.heightMm)}</dd>
        <dt>Largura</dt><dd className="pax-well pax-num">{mm(current.widthMm)}</dd>
        <dt>Recorte proposto</dt><dd className="pax-well pax-num">{mm(cut)}</dd>
        <dt>Nova coroa</dt><dd className="pax-well pax-num">{mm(current.heightMm + cut)}</dd>
      </dl>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button type="button" className="pax-key" aria-label={`Diminuir recorte do dente ${String(current.tooth)}`} disabled={cut <= 0} onClick={() => { setCut(current.tooth, cut - 0.1); }}><Minus size={14} />0,1 mm</button>
        <button type="button" className="pax-key" aria-label={`Aumentar recorte do dente ${String(current.tooth)}`} disabled={cut >= 3} onClick={() => { setCut(current.tooth, cut + 0.1); }}><Plus size={14} />0,1 mm</button>
      </div>
    </>}
    <button type="button" className="pax-key mt-2 w-full" disabled={rows.length === 0} onClick={propose}>Propor contorno estético</button>
    <ul className="pax-hints mt-2">
      <li>Meta L/C · 80%</li>
      <li>Dentista revisa</li>
      <li>Sondagem define limite</li>
    </ul>
    <div className="mt-2 grid grid-cols-2 gap-2">
      {(["upper", "lower"] as const).map((jaw) => {
        const scan = props.scans[jaw];
        return <button key={jaw} type="button" className="pax-key" disabled={scan === undefined} onClick={() => { if (scan !== undefined) { downloadGingiva(scan); } }}><Download size={14} />Gengiva {jaw === "upper" ? "superior" : "inferior"}</button>;
      })}
    </div>
  </div>;
}

type VeneerProps = SharedProps & {
  profile: VeneerProfileId;
  onProfile: (profile: VeneerProfileId) => void;
  veneers: Readonly<Record<number, VeneerProfileId>>;
  onVeneers: (veneers: Record<number, VeneerProfileId>) => void;
};

export function VeneerPlanner(props: VeneerProps): ReactNode {
  const [exportError, setExportError] = useState<string | null>(null);
  const rows = useMemo(() => measurements(props.scans), [props.scans]);
  const chosen = rows.filter((row) => props.veneers[row.tooth] !== undefined);
  const toggle = (tooth: number): void => {
    if (props.veneers[tooth] === undefined) {
      props.onVeneers({ ...props.veneers, [tooth]: props.profile });
      if (props.selected !== tooth) { props.onSelect(tooth); }
      return;
    }
    props.onVeneers(Object.fromEntries(Object.entries(props.veneers).filter(([id]) => Number(id) !== tooth)));
  };
  const all = (): void => { props.onVeneers(Object.fromEntries(rows.map((row) => [row.tooth, props.profile]))); };
  return <div className="pax-well mt-3 flex flex-col items-stretch justify-start gap-2 p-3" id="veneer-menu">
    <div className="grid grid-cols-3 gap-1" role="radiogroup" aria-label="Perfil da lente">
      {veneerProfiles.map((profile) => <button key={profile.id} type="button" role="radio" aria-checked={props.profile === profile.id} title={profile.detail} onClick={() => { props.onProfile(profile.id); }} className={props.profile === profile.id ? "pax-well pax-mini" : "pax-key pax-mini"}>{profile.label}<span className="pax-num whitespace-nowrap lowercase">{mm(profile.thicknessMm)}</span></button>)}
    </div>
    <button type="button" className="pax-key mt-2 w-full" disabled={rows.length === 0} onClick={all}>Criar nos dentes visíveis</button>
    <div className="mt-3 flex flex-wrap gap-1" aria-label="Lentes por dente">
      {rows.map((row) => <button key={row.tooth} type="button" aria-pressed={props.veneers[row.tooth] !== undefined} onClick={() => { toggle(row.tooth); }} className={props.veneers[row.tooth] === undefined ? "pax-key pax-mini" : "pax-well pax-mini"}>{row.tooth}</button>)}
    </div>
    {chosen.length === 0 ? <p className="pax-hint mt-3">Escolha os dentes para encaixar as lentes</p> : <div className="mt-3 max-h-64 overflow-auto pr-1">
      <table className="w-full min-w-[330px] text-left text-xs">
        <caption className="sr-only">Medidas das lentes em milímetros</caption>
        <thead><tr><th className="pb-1">Dente</th><th className="pb-1">C × L</th><th className="pb-1">Espessura</th><th className="pb-1">STL</th></tr></thead>
        <tbody>{chosen.map((row) => {
          const id = props.veneers[row.tooth] ?? props.profile;
          const scan = props.scans[row.jaw];
          return <tr key={row.tooth} className="border-t border-primary/15">
            <th className="py-1 pax-num">{row.tooth}</th>
            <td className="py-1 pax-num">{mm(row.heightMm)} × {mm(row.widthMm)}</td>
            <td className="py-1 pax-num">{mm(veneerProfile(id).thicknessMm)}</td>
            <td className="py-1"><button type="button" className="pax-key pax-mini" aria-label={`Baixar STL da lente ${String(row.tooth)}`} disabled={scan === undefined} onClick={() => { if (scan !== undefined) { setExportError(null); void exportVeneer(scan, row.tooth, id).then((message) => { setExportError(message); return null; }); } }}><Download size={13} /></button></td>
          </tr>;
        })}</tbody>
      </table>
    </div>}
    {exportError === null ? null : <p role="alert" className="pax-hint mt-2">{exportError}</p>}
    <ul className="pax-hints mt-2">
      <li>Coroa original</li>
      <li>Casca fechada</li>
      <li>Revisão protética</li>
    </ul>
  </div>;
}
