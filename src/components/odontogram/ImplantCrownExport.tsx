import { useState } from "react";
import type { ReactNode } from "react";
import type { PlacedImplant } from "@/lib/implants";
import { buildCrownInArch } from "@/lib/implant-crown-frame";
import { downloadStl, veneerArchMatrix } from "@/lib/scan-restorations";
import { solidFromStl } from "@/lib/stl-solid";
import { preparedTooth, useScanImplantSeat } from "./filled-tooth";
import type { JawScan } from "./real-tooth";

type Props = { scan: JawScan; tooth: number; implant: PlacedImplant; onDiameterChange: (diameter: number | null) => void };

/**
 * Exports a supplied closed crown using a supplied implant-interface void and the current axis.
 * @param props - Scan, selected tooth and implant adjustment.
 * @param props.scan - Original jaw scan.
 * @param props.tooth - Selected FDI tooth.
 * @param props.implant - Implant plan and manual adjustments.
 * @param props.onDiameterChange - Synchronizes channel diameter with the visible implant guide.
 * @returns Local STL input and export controls.
 */
export function ImplantCrownExport({ scan, tooth, implant, onDiameterChange }: Props): ReactNode {
  const [crownFile, setCrownFile] = useState<File | null>(null);
  const [voidFile, setVoidFile] = useState<File | null>(null);
  const [diameterText, setDiameterText] = useState(implant.channelDiameterMm === undefined || implant.channelDiameterMm === null ? "" : String(implant.channelDiameterMm));
  const [indexText, setIndexText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const body = scan.bodies.get(tooth);
  const baseZ = scan.seats?.get(tooth)?.baseZ ?? (body === undefined ? undefined : preparedTooth(scan, tooth, body.solid.frame)?.crown.baseZ);
  const seat = useScanImplantSeat(scan, tooth, implant.adjustment);
  const diameter = Number(diameterText.replace(",", "."));
  const indexAngle = Number(indexText);
  const ready = indexText.trim() !== "" && Number.isFinite(indexAngle) && crownFile !== null && voidFile !== null && Number.isFinite(diameter) && diameter > 0 && body !== undefined && baseZ !== undefined && seat !== null && !busy;

  const download = async (): Promise<void> => {
    if (!ready || crownFile === null || voidFile === null || body === undefined || baseZ === undefined || seat === null) { return; }
    setError(null);
    setBusy(true);
    try {
      const crown = solidFromStl(await crownFile.arrayBuffer());
      const tool = solidFromStl(await voidFile.arrayBuffer());
      const toArch = veneerArchMatrix(body.matrix, baseZ);
      const inArch = await buildCrownInArch(crown, tool, seat, toArch, diameter, indexAngle);
      downloadStl(`coroa-implante-${String(tooth)}.stl`, inArch.positions, inArch.index);
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Não foi possível gerar a coroa.");
    } finally { setBusy(false); }
  };

  return <details className="pax-well pax-stack mt-3 p-2">
    <summary className="cursor-pointer pax-label w-full">Exportar coroa sobre implante</summary>
    <p className="pax-hint mt-2">Coroa STL fechada na posição original da arcada; ferramenta STL do encaixe com origem na plataforma e eixo +Z.</p>
    <label className="pax-label mt-2 block">Coroa fechada · STL<input className="pax-field mt-1 w-full" type="file" accept=".stl,model/stl" onChange={(event): void => { setCrownFile(event.currentTarget.files?.item(0) ?? null); }} /></label>
    <label className="pax-label mt-2 block">Volume do encaixe · STL<input className="pax-field mt-1 w-full" type="file" accept=".stl,model/stl" onChange={(event): void => { setVoidFile(event.currentTarget.files?.item(0) ?? null); }} /></label>
    <label className="pax-label mt-2 block">Diâmetro do canal · mm<input className="pax-field mt-1 w-full" type="number" min="0.1" step="0.1" value={diameterText} onChange={(event): void => { const value = event.currentTarget.value; const parsed = Number(value); setDiameterText(value); onDiameterChange(value !== "" && Number.isFinite(parsed) && parsed > 0 ? parsed : null); }} /></label>
    <label className="pax-label mt-2 block">Rotação do encaixe em torno do eixo +Z · graus<input className="pax-field mt-1 w-full" type="number" step="0.1" value={indexText} onChange={(event): void => { setIndexText(event.currentTarget.value); }} /></label>
    <p className="pax-hint">Use a orientação registrada do componente. Para um encaixe circular ou já orientado, informe 0°.</p>
    <button type="button" className="pax-key mt-2 w-full" disabled={!ready} onClick={(): void => { void download(); }}>{busy ? "Preparando coroa…" : "Baixar coroa com canal · STL"}</button>
    {error === null ? null : <p role="alert" className="pax-hint mt-2">{error}</p>}
  </details>;
}
