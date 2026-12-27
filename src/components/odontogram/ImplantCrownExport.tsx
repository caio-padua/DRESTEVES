import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { PlacedImplant } from "@/lib/implants";
import { buildPlannedCrownInArch } from "@/lib/implant-crown-frame";
import { downloadStl } from "@/lib/scan-restorations";
import { solidFromStl } from "@/lib/stl-solid";
import { useScanImplantSeat } from "./filled-tooth";
import { referenceSeat } from "./DesignCrown";
import { loadAnatomicalCrown, useCrownSite } from "./anatomical-proposal";
import type { Proposal } from "./anatomical-proposal";
import { crownArchMatrix, proposalInArch } from "./anatomical-export";
import type { JawScan } from "./real-tooth";
import { useFitPlanning } from "@/lib/fit-planning";
import type { FitPlan } from "@/lib/fit-planning";
import { FitPlanSummary } from "@/components/FitPlanSummary";
import { pieceNeighbours } from "./piece-neighbours";

type Props = {
  scan: JawScan;
  tooth: number;
  implant: PlacedImplant;
  onDiameterChange: (diameter: number | null) => void;
};

type Revision = Pick<Props, "scan" | "tooth" | "implant"> & {
  site: ReturnType<typeof useCrownSite>;
  voidFile: File | null;
  crownFile: File | null;
  diameterText: string;
  indexText: string;
  useDisplayed: boolean;
  plan: FitPlan;
  supportMode: string;
};

export function ImplantCrownExport(props: Props): ReactNode {
  const { scan, tooth, implant } = props;
  const site = useCrownSite(scan, tooth);
  // A new jaw, site or hardware selection cannot inherit an old interface file.
  const scope = [
    scan.geometry.uuid,
    tooth,
    site?.theta,
    site?.origin?.join("/"),
    implant.type,
    implant.material,
  ].join(":");
  return <CrownExportFields key={scope} {...props} />;
}

function CrownExportFields({ scan, tooth, implant, onDiameterChange }: Props): ReactNode {
  const { plan } = useFitPlanning();
  const [supportMode, setSupportMode] = useState("");
  const [generated, setGenerated] = useState<{ revision: Revision; message: string } | null>(null);
  const [crownFile, setCrownFile] = useState<File | null>(null);
  const [voidFile, setVoidFile] = useState<File | null>(null);
  const [diameterText, setDiameterText] = useState(
    implant.channelDiameterMm === undefined || implant.channelDiameterMm === null
      ? ""
      : String(implant.channelDiameterMm),
  );
  const [indexText, setIndexText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useDisplayed, setUseDisplayed] = useState(false);
  const [known, setKnown] = useState<{
    proposal: Proposal | null;
    scan: JawScan;
    site: ReturnType<typeof useCrownSite>;
  }>();
  const site = useCrownSite(scan, tooth);
  const proposal = known?.scan === scan && known.site === site ? known.proposal : undefined;
  const fitted = useScanImplantSeat(scan, tooth, implant.adjustment);
  const seat = scan.bodies.has(tooth) ? fitted : referenceSeat(tooth, implant);
  const toArch = crownArchMatrix(scan, tooth);
  const diameter = Number(diameterText.replace(",", "."));
  const indexAngle = Number(indexText.replace(",", "."));
  const [approved, setApproved] = useState<Revision | null>(null);
  const revision = useMemo(
    (): Revision => ({
      scan,
      tooth,
      site,
      implant,
      voidFile,
      crownFile,
      diameterText,
      indexText,
      useDisplayed,
      plan,
      supportMode,
    }),
    [scan, tooth, site, implant, voidFile, crownFile, diameterText, indexText, useDisplayed, plan, supportMode],
  );
  const current = useRef<Revision | null>(null);
  useEffect((): (() => void) => {
    current.current = revision;
    return (): void => {
      current.current = null;
    };
  }, [revision]);

  useEffect((): (() => void) => {
    let active = true;
    if (useDisplayed) {
      void loadAnatomicalCrown(scan, tooth).then((p): null => {
        if (active) {
          setKnown({ scan, site, proposal: p });
        }
        return null;
      });
    }
    return (): void => {
      active = false;
    };
  }, [scan, tooth, site, useDisplayed]);

  const ambiguous = scan.inspections?.get(tooth)?.reviewLabel === true;
  const complete =
    !(ambiguous && useDisplayed) &&
    indexText.trim() !== "" &&
    Number.isFinite(indexAngle) &&
    voidFile !== null &&
    Number.isFinite(diameter) &&
    diameter > 0 &&
    toArch !== null &&
    seat !== null &&
    !busy;
  const ready =
    complete &&
    (supportMode === "raw" || supportMode === "manufacturer") &&
    (useDisplayed
      ? proposal !== null && proposal !== undefined && approved === revision
      : crownFile !== null);

  const download = async (): Promise<void> => {
    if (!ready || voidFile === null || toArch === null || seat === null) {
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const crown = useDisplayed
        ? proposal === null || proposal === undefined
          ? null
          : proposalInArch(proposal, toArch)
        : crownFile === null
          ? null
          : solidFromStl(await crownFile.arrayBuffer());
      if (crown === null) {
        throw new Error("A coroa escolhida está indisponível.");
      }
      const tool = solidFromStl(await voidFile.arrayBuffer());
      if (current.current !== revision) {
        return;
      }
      const built = await buildPlannedCrownInArch({ crown, interfaceLocal: tool, seat, toArch, diameterMm: diameter, indexAngleDeg: indexAngle, plan, rawCementationSupport: supportMode === "raw", neighbours: pieceNeighbours(scan, tooth, null) });
      if (current.current === revision) {
        downloadStl(`coroa-implante-${String(tooth)}.stl`, built.mesh.positions, built.mesh.index);
        setGenerated({ revision, message: `Peça gerada com alvos planejados: folga ${built.cementApplied ? plan.settings.cementMm.toFixed(3).replace(".", ",") + " mm aplicada ao apoio bruto" : "não aplicada — encaixe preservado"}; contato ${plan.settings.contactMm.toFixed(3).replace(".", ",")} mm${built.contactTrimmed ? " com recorte proximal" : " sem recorte necessário"}. Não é comprovação de encaixe clínico.` });
      }
    } catch (error_) {
      if (current.current === revision) {
        setError(error_ instanceof Error ? error_.message : "Não foi possível gerar a coroa.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="pax-well pax-stack mt-3 p-2">
      <summary className="cursor-pointer pax-label w-full">Exportar coroa sobre implante</summary>
      <FitPlanSummary />
      <label className="pax-label mt-2 block">Tratamento do volume de encaixe
        <select className="pax-field mt-1 w-full" disabled={busy} value={supportMode} onChange={(event): void => { setSupportMode(event.target.value); }}>
          <option value="">Escolha como tratar o apoio</option>
          <option value="manufacturer">Encaixe do fabricante ou já espaçado · preservar</option>
          <option value="raw">Apoio bruto para cimentação · aplicar folga</option>
        </select>
      </label>
      <p className="pax-hint mt-2">Não use a opção de cimentação em uma interface mecânica de fabricante. O afastamento é facetado e pode exceder ligeiramente o alvo; parede, margem e encaixe ainda precisam de conferência.</p>
      <label className="pax-label mt-2 block">
        Origem da coroa
        <select
          className="pax-field mt-1 w-full"
          disabled={busy}
          value={useDisplayed ? "proposal" : "external"}
          onChange={(event): void => {
            setCrownFile(null);
            setUseDisplayed(event.currentTarget.value === "proposal");
            setError(null);
          }}
        >
          <option value="external">STL externo na posição da arcada</option>
          <option disabled={ambiguous} value="proposal">
            Proposta exibida no painel
          </option>
        </select>
      </label>
      {ambiguous ? (
        <p role="alert" className="pax-hint mt-2">
          A etiqueta FDI reúne superfícies separadas. A proposta automática está bloqueada para
          exportação. Confira o eixo e o FDI antes de usar um STL externo.
        </p>
      ) : null}
      {useDisplayed ? (
        <p className="pax-hint mt-2">
          {proposal === undefined
            ? "Carregando a proposta…"
            : proposal === null
              ? "Proposta indisponível. Selecione um STL externo ou revise o espaço."
              : `${proposal.source === "own" ? "Atlas moldado ao dente" : proposal.source === "mirror" ? "Espelhamento do dente" : "Atlas FDI"} ${String(proposal.sourceTooth)} · coroa com base fechada`}
        </p>
      ) : (
        <label className="pax-label mt-2 block">
          Coroa fechada · STL
          <input
            className="pax-field mt-1 w-full"
            disabled={busy}
            type="file"
            accept=".stl,model/stl"
            onChange={(event): void => {
              setCrownFile(event.currentTarget.files?.item(0) ?? null);
            }}
          />
        </label>
      )}
      <p className="pax-hint mt-2">
        Use o volume de encaixe do componente com origem na plataforma e eixo +Z.
      </p>
      <label className="pax-label mt-2 block">
        Volume do encaixe · STL
        <input
          className="pax-field mt-1 w-full"
          disabled={busy}
          type="file"
          accept=".stl,model/stl"
          onChange={(event): void => {
            setVoidFile(event.currentTarget.files?.item(0) ?? null);
          }}
        />
      </label>
      <label className="pax-label mt-2 block">
        Diâmetro do canal · mm
        <input
          className="pax-field mt-1 w-full"
          disabled={busy}
          type="number"
          min="0.1"
          step="0.1"
          value={diameterText}
          onChange={(event): void => {
            const value = event.currentTarget.value;
            const parsed = Number(value);
            setDiameterText(value);
            onDiameterChange(value !== "" && Number.isFinite(parsed) && parsed > 0 ? parsed : null);
          }}
        />
      </label>
      <label className="pax-label mt-2 block">
        Rotação do encaixe em torno do eixo +Z · graus
        <input
          className="pax-field mt-1 w-full"
          disabled={busy}
          type="number"
          step="0.1"
          value={indexText}
          onChange={(event): void => {
            setIndexText(event.currentTarget.value);
          }}
        />
      </label>
      <p className="pax-hint">
        Use a orientação registrada do componente. Para um encaixe circular ou já orientado, informe
        0°.
      </p>
      {toArch === null ? (
        <p role="alert" className="pax-hint mt-2">
          Marque a posição na arcada antes de exportar.
        </p>
      ) : null}
      {useDisplayed ? (
        <label className="pax-hint mt-2">
          <input
            type="checkbox"
            checked={approved === revision}
            disabled={!complete || proposal === undefined || proposal === null}
            onChange={(e): void => {
              setApproved(e.currentTarget.checked ? revision : null);
            }}
          />{" "}
          Revisei a proposta e o eixo do dente {tooth}
        </label>
      ) : null}
      <button
        type="button"
        className="pax-key mt-2 w-full"
        disabled={!ready}
        onClick={(): void => {
          void download();
        }}
      >
        {busy ? "Preparando coroa…" : "Baixar coroa com canal · STL"}
      </button>
      {error === null ? null : (
        <p role="alert" className="pax-hint mt-2">
          {error}
        </p>
      )}
      {generated?.revision === revision ? <p role="status" className="pax-hint mt-2">{generated.message}</p> : null}
    </details>
  );
}
