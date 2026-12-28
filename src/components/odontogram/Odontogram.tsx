import { allowsLens } from "@/lib/case-map";
import { useConfirmedCaseMap } from "@/lib/case-map-store";
import { WEAR_FLATTER, WEAR_MIRROR } from "./WearMark";
import { crownSite } from "./anatomical-proposal";
import { PiecePicker } from "./PiecePicker";
import type LensStudioComponent from "./LensStudio";
import { BudgetPanel } from "./BudgetPanel";
import type { PlanInput } from "@/lib/treatment-quote";
import type { VeneerReform } from "@/lib/veneer-reform";
import { available, defaultPiece, readDraft, writeDraft, confirmsImplant } from "./piece-state";
import type { DraftBook, Piece, ImplantTap } from "./piece-state";
import { veneerProfiles } from "@/lib/scan-restorations";
import { ProcessingContext, useActivityStore } from "./processing-activity";
import { DecoyTerminal } from "./DecoyTerminal";
import type RealToothViewerComponent from "./RealToothViewer";
import type ScannedArchComponent from "./ScannedArch";
import type ToothViewerComponent from "./ToothViewer";
import type ArchSceneComponent from "./ArchScene";
import { ClinicalListener } from "./ClinicalListener";
import { useTabletView } from "./use-tablet-view";
import { useViewerInertia } from "./use-viewer-inertia";
import type { SeatFeedback } from "./ScanFeedback";
import type { SubscribeFinalTranscript, VoiceAction } from "@/lib/voice-commander";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronDown, Eye, EyeOff, MapPin, Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { budgetPhases, findingKinds, normalizeAngle, priorities, priorityOf, regionAt, teeth, toothPriority } from "@/lib/odontogram";
import type { Face, Finding, Priority } from "@/lib/odontogram";
import type { Structures } from "./ArchScene";
import { useExamAccess } from "@/lib/exam-access";
import { defaultSimulation, toothSwatches } from "@/lib/scan-simulation";
import type { Simulation } from "@/lib/scan-simulation";
import { expectedFamily } from "@/lib/tooth-landmarks";
import { ScanStructures } from "./ScanStructures";
import { ArchPaint } from "./ArchPaint";
import { SavedPaintStart } from "../paint/SavedPaintStart";
import type { JawReport } from "./ScanStructures";
import { fitsMaterial, fitsTooth, implantMaterials, implantTypes, recommendedImplant } from "@/lib/implants";
import type { ImplantAdjustment, PlacedImplant } from "@/lib/implants";
import { extractionAfterImplant } from "@/lib/implant-placement";
import type { JawScan } from "./real-tooth";
import { clinicalWorkspaceKey, unconnectedWorkspace } from "@/lib/clinical-workspace";
import type { ClinicalWorkspace } from "@/lib/clinical-workspace";
import { arrowAngles, draggedAngles, wheelZoom } from "@/lib/viewer-navigation";
import { toothFaceAngles } from "@/lib/tooth-view-presets";
import { ToothFaceButtons } from "./ToothFaceButtons";
import { ImplantCrownExport } from "./ImplantCrownExport";
import { GingivaPlanner, VeneerPlanner } from "./ClinicalDesignPanels";
import type { TissueView, VeneerProfileId } from "@/lib/scan-restorations";
import type { ScanMaskCapture, ScanMaskCaptureRef, TissueProjector } from "@/lib/scan-capture";

function isElement(target: EventTarget): target is Element {
  return "nodeType" in target && target.nodeType === Node.ELEMENT_NODE;
}
function archSurface(target: EventTarget): boolean {
  return !isElement(target) || target.closest("[data-photo-controls]") === null;
}

type IndexedFinding = { f: Finding; index: number; };
type ImplantsByTooth = Record<number, PlacedImplant>;
type FindingsByVisit = Record<string, Array<Finding>>;
function visitSummary(list: Array<Finding>, id: number): string {
  const labels = list.flatMap((f): Array<string> => (f.tooth === id ? [findingKinds.find((k): boolean => k.id === f.kind)?.label ?? ""] : []));
  return labels.length === 0 ? "sem achados" : labels.join(", ");
}
const ArchScene = lazy((): Promise<{ default: typeof ArchSceneComponent }> => import("./ArchScene"));
const ToothViewer = lazy((): Promise<{ default: typeof ToothViewerComponent }> => import("./ToothViewer"));
const ScannedArch = lazy((): Promise<{ default: typeof ScannedArchComponent }> => import("./ScannedArch"));
const LensStudio = lazy((): Promise<{default:typeof LensStudioComponent}> => import("./LensStudio"));
const RealToothViewer = lazy((): Promise<{ default: typeof RealToothViewerComponent }> => import("./RealToothViewer"));

export const priorityColor: Record<Priority, string> = { 1: "#e5484d", 2: "#f08c2b", 3: "#e7c43a", 4: "#3b82f6", 5: "#a855f7", 6: "#22a06b" };
const faces: ReadonlyArray<Face> = ["vestibular", "mesial", "distal", "palatina", "lingual", "incisal", "oclusal", "apical"];
const steps: ReadonlyArray<5 | 10 | 15> = [5, 10, 15];
const jaws: ReadonlyArray<"upper" | "lower"> = ["upper", "lower"];
const emptyAdjustment: ImplantAdjustment = { xMm: 0, yMm: 0, zMm: 0, tiltXDeg: 0, tiltYDeg: 0 };
const adjustments: ReadonlyArray<{ key: keyof ImplantAdjustment; label: string; step: number; unit: string }> = [
  { key: "xMm", label: "Mesiodistal", step: 0.1, unit: "mm" },
  { key: "yMm", label: "Vestíbulo-lingual", step: 0.1, unit: "mm" },
  { key: "zMm", label: "Altura", step: 0.1, unit: "mm" },
  { key: "tiltXDeg", label: "Inclinação X", step: 1, unit: "°" },
  { key: "tiltYDeg", label: "Inclinação Y", step: 1, unit: "°" },
];
const loading = <span className="pax-hint">Preparando 3D…</span>;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect((): () => void => {
    const q = matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(q.matches);
    const update = (): void => { setReduced(q.matches); };
    q.addEventListener("change", update);
    return (): void => { q.removeEventListener("change", update); };
  }, []);
  return reduced;
}

type OdontogramProps = { subscribeFinalTranscript?: SubscribeFinalTranscript | undefined; initialSimulation?: Simulation | undefined; initialTooth?: number | undefined; workspace?: ClinicalWorkspace };

export function Odontogram({ workspace = unconnectedWorkspace, ...props }: OdontogramProps = {}): ReactNode {
  return <ClinicalOdontogram key={clinicalWorkspaceKey(workspace)} {...props} workspace={workspace} />;
}

function ClinicalOdontogram({ subscribeFinalTranscript, initialSimulation, initialTooth, workspace = unconnectedWorkspace }: OdontogramProps): ReactNode {
  const activity = useActivityStore();
  const reducedMotion = usePrefersReducedMotion();
  const access = useExamAccess();
  const [source, setSource] = useState("basic");
  const [scanJaw, setScanJaw] = useState("both");
  const [scanReady, setScanReady] = useState(false);
  const [scanSurface, setScanSurface] = useState("#e7ddc8");
  const [simulation, setSimulation] = useState<Simulation>({ ...(initialSimulation ?? defaultSimulation), enabled: false });
  const applySavedColors = useCallback((gumColor: string, toothColor: string): void => { setSimulation((previous): Simulation => ({ ...previous, gumColor, toothColor })); }, []);
  const [presentation, setPresentation] = useState(false);
  const realScan = source !== "basic";
  useEffect((): void => { if (access.token !== null) { setSource("patient"); } }, [access.token]);
  const [open, setOpen] = useState(false);
  const [xray, setXray] = useState(false);
  const [layers, setLayers] = useState(false);
  const [selected, setSelected] = useState<number | null>(initialTooth ?? null);
  const [filter, setFilter] = useState<Priority | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const [visit, setVisit] = useState(today);
  const [dated, setDated] = useState<Record<string, Array<Finding>>>({ [today]: [] });
  const findings = dated[visit] ?? [];
  const setFindings = (next: (all: Array<Finding>) => Array<Finding>): void => { setDated((d): FindingsByVisit => { return Object.assign({}, d, { [visit]: next(d[visit] ?? []) }); }); };
  const visits = Object.keys(dated).toSorted();
  const [activePanel, setActivePanel] = useState<"arch" | "tooth" | null>(null);
  const lastClick = useRef<ImplantTap | null>(null);
  const [yaw, setYaw] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [toothZoom, setToothZoom] = useState(1);
  const [step, setStep] = useState<5 | 10 | 15>(10);
  const [expandedPanel, setExpandedPanel] = useState<"arch" | "tooth" | null>(null);
  const [kind, setKind] = useState<string>("carie");
  const [note, setNote] = useState("");
  const [faceChoice, setFaceChoice] = useState<Face | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [photosOpen, setPhotosOpen] = useState(false);
  const [archYaw, setArchYaw] = useState(0);
  const [archPitch, setArchPitch] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const [tissueVersion, setTissueVersion] = useState(0);
  const [structures, setStructures] = useState<Structures>({ gingiva: true, bone: true, sinus: false, nerves: false });
  const [structuresMenu, setStructuresMenu] = useState(false);
  const [landmarks, setLandmarks] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<Array<number>>([]);
  const [implants, setImplants] = useState<Record<number, PlacedImplant>>({});
  const [implantMode, setImplantMode] = useState(false);
  const [implantMenu, setImplantMenu] = useState(false);
  const [gumMenu, setGumMenu] = useState(false);
  const [veneerMenu, setVeneerMenu] = useState(false);
  const [tissueView, setTissueView] = useState<TissueView>("arcada");
  const [natural, setNatural] = useState(true);
  const [gumXray, setGumXray] = useState(false);
  const [anchorTooth, setAnchorTooth] = useState<number | null>(null);
  const [gumCuts, setGumCuts] = useState<Record<number, number>>({});
  const [veneerProfile, setVeneerProfile] = useState<VeneerProfileId>("porcelana");
  const map = useConfirmedCaseMap();
  const [storedVeneers, setVeneers] = useState<Record<number, VeneerProfileId>>({});
  const veneers = useMemo((): Record<number, VeneerProfileId> => Object.fromEntries(Object.entries(storedVeneers).filter(([id]): boolean => map === null || allowsLens(map, Number(id)))), [storedVeneers, map]);
  const maskCapture = useRef<ScanMaskCaptureRef>({ current: null, sources: new Map() });
  const [implantType, setImplantType] = useState("conico");
  const [implantMaterial, setImplantMaterial] = useState("ti4");
  const [withCrown, setWithCrown] = useState(true);
  const [crownOpen, setCrownOpen] = useState(false);
  const [choice, setChoice] = useState<{scan:JawScan;id:number;piece:Piece} | null>(null);
  const [drafts,setDrafts] = useState<DraftBook>({});
  const [budgetOpen, setBudgetOpen] = useState(false);
  const budgetPlan = useMemo((): PlanInput => {
    const designs: Record<number, VeneerReform> = {};
    for (const [id, profile] of Object.entries(veneers)) {
      const page = drafts[Number(id) < 30 ? "upper" : "lower"];
      const design = page?.entries[[id, profile].join("/")]?.design;
      if (design !== undefined) { designs[Number(id)] = design; }
    }
    return { veneers, implants, designs, extracted, shade: toothSwatches.find((s): boolean => s.color === simulation.toothColor)?.label ?? "BL1" };
  }, [veneers, implants, drafts, extracted, simulation.toothColor]);
  const [scans, setScans] = useState<Partial<Record<"upper" | "lower", JawScan>>>({});
  useEffect((): void => { lastClick.current = null; }, [access.token, source, scanJaw, implantMode]);
  const onScan = useCallback((scan: JawScan): void => { setScans((all): Partial<Record<"upper" | "lower", JawScan>> => (all[scan.jaw] === scan ? all : { ...all, [scan.jaw]: scan })); }, []);
  const releaseScan = useCallback((scan: JawScan): void => { setScans((all): Partial<Record<"upper" | "lower", JawScan>> => {
    if (all[scan.jaw] !== scan) { return all; }
    const other = scan.jaw === "upper" ? "lower" : "upper";
    return all[other] === undefined ? {} : { [other]: all[other] };
  }); }, []);
  const [hover, setHover] = useState<number | null>(null);
  const reports: Array<JawReport> = jaws.flatMap((j): Array<JawReport> => { const sc = scans[j]; return sc === undefined ? [] : [{ label: j === "upper" ? "Superior" : "Inferior", stages: sc.seg.stages, audit: sc.seg.audit, missing: sc.seg.missing }]; });
  const archDrag = useRef<{ x: number; y: number; id: number } | null>(null);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const toothStage = useRef<HTMLDivElement>(null);
  const archContent = useRef<HTMLDivElement>(null);
  const toothContent = useRef<HTMLDivElement>(null);
  const planningContent = useRef<HTMLDivElement>(null);
  useEffect((): void => {
    if (!budgetOpen && !implantMenu && !gumMenu && !veneerMenu) { return; }
    const content = archContent.current;
    const tools = planningContent.current;
    if (content === null || tools === null) { return; }
    content.scrollTo({ top: content.scrollTop + tools.getBoundingClientRect().top - content.getBoundingClientRect().top, behavior: "auto" });
  }, [budgetOpen, implantMenu, gumMenu, veneerMenu]);
  function scrollPanel(panel: "arch" | "tooth", direction: -1 | 1): void {
    const content = panel === "arch" ? archContent.current : toothContent.current;
    if (content === null) { return; }
    content.scrollBy({ top: direction * content.clientHeight * 0.7, behavior: reducedMotion ? "auto" : "smooth" });
  }
  useEffect((): () => void => {
    const stage = toothStage.current;
    const zoom = (event: globalThis.WheelEvent): void => {
      event.preventDefault();
      setToothZoom((current): number => wheelZoom(current, event.deltaY, event.deltaMode));
    };
    stage?.addEventListener("wheel", zoom, { passive: false });
    return (): void => { stage?.removeEventListener("wheel", zoom); };
  }, []);

  const shownId = selected ?? (realScan && simulation.enabled ? hover : null);
  const tooth = teeth.find((t): boolean => t.id === shownId) ?? null;
  const region = tooth === null ? null : regionAt(tooth, yaw, pitch);
  const face = faceChoice ?? region?.face ?? "vestibular";
  const realJaw = shownId === null ? undefined : scans[shownId < 30 ? "upper" : "lower"];
  const realFound = realJaw !== undefined && shownId !== null && realJaw.bodies.has(shownId);
  const scanMap = selected === null ? undefined : scans[selected < 30 ? "upper" : "lower"]?.inspections?.get(selected)?.map;
  const scanWear = selected === null ? undefined : scans[selected < 30 ? "upper" : "lower"]?.inspections?.get(selected)?.wear;
  const currentImplant = shownId===null ? undefined : implants[shownId];
  const currentProfile = shownId===null ? undefined : veneers[shownId];
  const piece = choice!==null && choice.scan===realJaw && choice.id===shownId && available(choice.piece,realFound)
    ? choice.piece : defaultPiece(realFound,currentImplant?.crown,currentProfile!==undefined);
  const showingLens=piece==="lens" || piece==="layered";
  const showingImplant=piece==="assembly" || piece==="fixture" || piece==="proposal";
  const visibleImplant=shownId===null || !showingImplant ? undefined : {...(currentImplant ?? implantFor(shownId)),crown:piece!=="fixture"};
  const shownProfile=showingLens ? currentProfile ?? veneerProfile : undefined;
  const thickness=veneerProfiles.find((item):boolean=>item.id===shownProfile)?.thicknessMm;
  const activeDraft=realJaw && shownId!==null && shownProfile ? readDraft(drafts,realJaw,shownId,shownProfile) : undefined;

  function showPiece(next:Piece):void {
    if(shownId===null || realJaw===undefined || !available(next,realFound)){return;}
    setSelected(shownId);
    setChoice({scan:realJaw,id:shownId,piece:next});
    if ((next==="lens" || next==="layered") && currentProfile===undefined && currentImplant===undefined && !extracted.includes(shownId)) {
      setVeneers((previous):Record<number,VeneerProfileId>=>Object.assign({},previous,{[shownId]:veneerProfile}));
      setTissueView("arcada");
    }
  }
  function inspectLens(id:number):void {
    const scan=scans[id<30?"upper":"lower"];
    if (scan?.bodies.has(id) !== true){return;}
    setSelected(id);
    setChoice({scan,id,piece:"layered"});
    setTissueView("arcada");
  }
  function openLensStudio():void {
    const id=selected ?? 11;
    const scan=scans[id<30?"upper":"lower"];
    if (scan?.bodies.has(id) !== true || implants[id]!==undefined || extracted.includes(id)){return;}
    setVeneerProfile("porcelana");
    setVeneers((previous):Record<number,VeneerProfileId>=>Object.assign({},previous,{[id]:"porcelana"}));
    setVeneerMenu(true); setImplantMenu(false); setGumMenu(false);
    inspectLens(id);
  }
  const toothFindings = findings.map((f, index): IndexedFinding => ({ f, index })).filter(({ f }): boolean => f.tooth === selected);

  const [split, setSplit] = useState<number>();
  const [feedback, setFeedback] = useState<SeatFeedback>();
  function pulse(id: number): void {
    if (reducedMotion) { return; }
    setFeedback({ tooth: id, at: performance.now() });
    navigator.vibrate?.(18);
  }
  function rotateArch(dx: number, dy: number): void {
    setPhotosOpen(false);
    setArchYaw((v): number => draggedAngles({ yaw: v, pitch: 0 }, dx, 0).yaw);
    setArchPitch((v): number => draggedAngles({ yaw: 0, pitch: v }, 0, dy).pitch);
  }
  function rotateTooth(dx: number, dy: number): void {
    setYaw((v): number => draggedAngles({ yaw: v, pitch: 0 }, dx, 0).yaw);
    setPitch((v): number => draggedAngles({ yaw: 0, pitch: v }, 0, dy).pitch);
    setFaceChoice(null);
  }
  function finishArchDrag(event: PointerEvent<HTMLDivElement>): void {
    const last = archDrag.current;
    if (last === null || last.id !== event.pointerId) { return; }
    if (event.type === "pointerup") { archInertia.move(event.clientX - last.x, event.clientY - last.y); archInertia.release(); }
    else { archInertia.stop(); }
    archDrag.current = null;
  }
  function finishToothDrag(event: PointerEvent<HTMLDivElement>): void {
    const last = drag.current;
    if (last === null || last.id !== event.pointerId) { return; }
    if (event.type === "pointerup") { toothInertia.move(event.clientX - last.x, event.clientY - last.y); toothInertia.release(); }
    else { toothInertia.stop(); }
    drag.current = null;
  }
  const archInertia = useViewerInertia(rotateArch, reducedMotion);
  const toothInertia = useViewerInertia(rotateTooth, reducedMotion);
  const archTouch = useTabletView(archInertia.move, (): void => { archInertia.stop(); setPhotosOpen(false); }, archInertia.release, archInertia.stop);
  const toothTouch = useTabletView(toothInertia.move, (ratio): void => {
    toothInertia.stop();
    setToothZoom((v): number => wheelZoom(v, -Math.log(ratio) / 0.0015));
  }, toothInertia.release, toothInertia.stop);

  function implantFor(id: number, type = implantType, material = implantMaterial, crown = withCrown): PlacedImplant {
    const t = fitsTooth(type, id) ? type : recommendedImplant(id);
    return { type: t, material: fitsMaterial(material, t) ? material : "ti4", crown };
  }

  function placeImplant(id: number, anchored = false): void {
    setChoice(null);
    const study = scans[Math.floor(id / 10) < 3 ? "upper" : "lower"];
    if (realScan && !anchored && study?.planningSites !== undefined && !study.bodies.has(id) && (crownSite(study,id)?.origin ?? null)===null) {
      setSelected(id); setAnchorTooth(id); return;
    }
    pulse(id);
    const implant = implantFor(id);
    setImplants((all): ImplantsByTooth => { return Object.assign({}, all, { [id]: implant }); });
    setExtracted((all): Array<number> => extractionAfterImplant(all, id, implant.crown));
    setSelected(id);
  }


  function removeImplant(id: number): void {
    setChoice(null);
    pulse(id);
    setImplants((all): ImplantsByTooth => Object.fromEntries(Object.entries(all).filter(([k]): boolean => Number(k) !== id)));
    setExtracted((all): Array<number> => all.filter((t): boolean => t !== id));
  }

  function chooseImplant(next: { type?: string; material?: string; crown?: boolean }): void {
    setChoice(null);
    const type = next.type ?? implantType;
    const material = next.material ?? implantMaterial;
    const crown = next.crown ?? withCrown;
    setImplantType(type);
    setImplantMaterial(material);
    setWithCrown(crown);
    if (selected !== null && implants[selected] !== undefined) {
      const implant = implantFor(selected, type, material, crown);
      setImplants((all): ImplantsByTooth => {
        const current = all[selected];
        if (current === undefined) { return Object.assign({}, all, { [selected]: implant }); }
        const nextImplant: PlacedImplant = { ...implant };
        if (current.adjustment !== undefined) { nextImplant.adjustment = current.adjustment; }
        if (current.channelDiameterMm !== undefined) { nextImplant.channelDiameterMm = current.channelDiameterMm; }
        return Object.assign({}, all, { [selected]: nextImplant });
      });
      setExtracted((all): Array<number> => extractionAfterImplant(all, selected, implant.crown));
    }
  }

  function planVisibleVeneers(): void {
    setChoice(null);
    const planned = {...veneers};
    for (const scan of Object.values(scans)) {
      if (scan === undefined || (scanJaw!=="both" && scanJaw!==scan.jaw)) { continue; }
      for (const id of scan.bodies.keys()) {
        if (implants[id]===undefined && !extracted.includes(id) && (map === null || allowsLens(map, id))) { planned[id] ??= veneerProfile; }
      }
    }
    setVeneers(planned);
    setVeneerMenu(true);
    setImplantMenu(false);
    setGumMenu(false);
    setTissueView("arcada");
  }

  function select(id: number | null): void {
    if (implantMode) {
      if (id === null) { lastClick.current = null; return; }
      const tap = { id, at: performance.now(), scan: realScan ? scans[id < 30 ? "upper" : "lower"] : undefined };
      if (confirmsImplant(lastClick.current, tap)) {
        lastClick.current = null;
        if (implants[id] === undefined) { placeImplant(id); } else { removeImplant(id); }
      } else {
        lastClick.current = tap;
      }
      return;
    }
    setChoice(null);
    const next = id !== null && selected === id ? null : id;
    setSelected(next);
    setYaw(0);
    setPitch(0);
    setToothZoom(1);
    setFaceChoice(null);
    setConfirming(null);
    if (next !== null && !realScan) { setOpen(true); }
  }

  function selectFace(next: Face): void {
    if (tooth === null) { return; }
    if (selected === null) { setSelected(tooth.id); }
    const angles = toothFaceAngles(tooth, next);
    setYaw(angles.yaw);
    setPitch(angles.pitch);
    setFaceChoice(next);
    setActivePanel("tooth");
  }

  function applyVoice(actions: ReadonlyArray<VoiceAction>): string {
    setPhotosOpen(false);
    let id = selected; let targetFace = face; let finding = kind;
    const planned = new Set(Object.keys(implants).map(Number));
    // Resolve every target before changing state.
    for (const a of actions) {
      if (a.kind === "tooth") { id = a.id; continue; }
      if (a.kind !== "landmarks" && id === null) { return "Selecione ou diga o número do dente."; }
      if (a.kind === "face" && id !== null && ((a.face === "incisal" && id % 10 > 3) || (a.face === "oclusal" && id % 10 < 4) || (a.face === "lingual" && id < 30) || (a.face === "palatina" && id >= 30))) { return "Face incompatível com o dente " + id; }
      if (a.kind === "implant" && id !== null) { if (a.on) { planned.add(id); } else { planned.delete(id); } }
      if (a.kind === "veneer" && a.profile !== null && id !== null && planned.has(id)) { return "Remova o implante para planejar a lente no dente original."; }
      if (a.kind === "veneer" && a.profile !== null && (id === null || !realScan || scans[id < 30 ? "upper" : "lower"]?.bodies.has(id) !== true)) { return "A lente requer um dente presente na arcada compilada."; }
    }
    id = selected;
    const installed = new Set(Object.keys(implants).map(Number));
    for (const a of actions) {
      if (a.kind === "landmarks") { setLandmarks(a.on); setHovered(null); continue; }
      if (a.kind === "tooth") { id = a.id; targetFace = "vestibular"; setSelected(id); setHover(null); setFaceChoice(targetFace); setYaw(0); setPitch(0); continue; }
      if (id === null) { continue; }
      const target = id;
      if (a.kind === "face") {
        const model = teeth.find((t): boolean => t.id === target); if (model === undefined) { continue; }
        targetFace = a.face; setFaceChoice(a.face); const angles = toothFaceAngles(model, a.face); setYaw(angles.yaw); setPitch(angles.pitch);
      } else if (a.kind === "implant") { if (a.on && !installed.has(target)) { placeImplant(target); installed.add(target); } else if (!a.on && installed.delete(target)) { removeImplant(target); } }
      else if (a.kind === "veneer") {
    setChoice(null);
        setVeneers((all): { [k: string]: VeneerProfileId; } => a.profile === null ? Object.fromEntries(Object.entries(all).filter(([key]): boolean => Number(key) !== target)) : { ...all, [target]: a.profile });
        setVeneerMenu(true); setTissueView("arcada");
      } else if (a.kind === "canal") {
        const study = scans[target<30?"upper":"lower"];
        if(a.on && study?.bodies.has(target)===true){setChoice({scan:study,id:target,piece:"root"});}
        setLayers(a.on);
      }
      else if (a.kind === "finding" || a.kind === "note") {
        if (a.kind === "finding") { finding = a.id; setKind(finding); }
        const entry = { tooth: target, face: targetFace, kind: finding, note: a.kind === "note" ? a.text : "" };
        setFindings((all): Array<Finding> => {
          const i = all.findIndex((f): boolean => f.tooth === entry.tooth && f.face === entry.face && f.kind === entry.kind);
          if (i < 0) { return [...all, entry]; }
          return a.kind === "note" ? all.map((f, n): Finding => n === i ? entry : f) : all;
        });
      }
    }
    return "Comando aplicado" + (id === null ? "." : " · dente " + id);
  }

  function adjustImplant(key: keyof ImplantAdjustment, delta: number): void {
    if (selected === null) { return; }
    setImplants((all): ImplantsByTooth => {
      const current = all[selected];
      if (current === undefined) { return all; }
      const adjustment = current.adjustment ?? emptyAdjustment;
      return Object.assign({}, all, { [selected]: { ...current, adjustment: { ...adjustment, [key]: Math.round((adjustment[key] + delta) * 10) / 10 } } });
    });
  }

  function resetImplantAdjustment(): void {
    if (selected === null) { return; }
    setImplants((all): ImplantsByTooth => {
      const current = all[selected];
      return current === undefined ? all : { ...all, [selected]: { ...current, adjustment: { ...emptyAdjustment } } };
    });
  }

  function setImplantChannelDiameter(diameter: number | null): void {
    if (selected === null) { return; }
    setImplants((all): ImplantsByTooth => {
      const current = all[selected];
      return current === undefined ? all : { ...all, [selected]: { ...current, channelDiameterMm: diameter } };
    });
  }

  function activatePanel(event: PointerEvent<HTMLElement>, panel: "arch" | "tooth"): void {
    archInertia.stop(); toothInertia.stop();
    if (panel === "arch" && archSurface(event.target)) { setPhotosOpen(false); }
    setActivePanel(panel);
    if ("tagName" in event.target && (event.target.tagName === "CANVAS" || event.target.tagName === "DIV")) {
      event.currentTarget.focus({ preventScroll: true });
    }
  }

  function archKey(event: KeyboardEvent<HTMLElement>): void {
    if (event.target !== event.currentTarget || !event.key.startsWith("Arrow")) { return; }
    archInertia.stop();
    setPhotosOpen(false);
    const next = arrowAngles({ yaw: archYaw, pitch: archPitch }, event.key);
    if (next.yaw === archYaw && next.pitch === archPitch) { return; }
    event.preventDefault();
    setArchYaw(next.yaw);
    setArchPitch(next.pitch);
  }

  function toothKey(event: KeyboardEvent<HTMLElement>): void {
    if (event.target !== event.currentTarget || !event.key.startsWith("Arrow")) { return; }
    toothInertia.stop();
    const next = arrowAngles({ yaw, pitch }, event.key, step);
    if (next.yaw === yaw && next.pitch === pitch) { return; }
    event.preventDefault();
    setYaw(next.yaw);
    setPitch(next.pitch);
    setFaceChoice(null);
  }

  function archDown(event: PointerEvent<HTMLDivElement>): void {
    if (event.pointerType === "touch") { return; }
    if (event.button === 1) { event.preventDefault(); archReset(); return; }
    if (event.pointerType === "mouse" && event.button !== 2) { return; }
    archDrag.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function archMove(event: PointerEvent<HTMLDivElement>): void {
    if (event.pointerType === "touch") { return; }
    const start = archDrag.current;
    if (start === null || start.id !== event.pointerId) { return; }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    archDrag.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    archInertia.move(dx, dy);
  }

  function archReset(): void {
    archInertia.stop();
    setPhotosOpen(false);
    setArchYaw(0);
    setArchPitch(0);
    setResetKey((k): number => k + 1);
  }

  function down(event: PointerEvent<HTMLDivElement>): void {
    if (event.pointerType === "touch") { return; }
    if (!("tagName" in event.target) || event.target.tagName !== "CANVAS") { return; }
    if (event.button === 1) { event.preventDefault(); setYaw(0); setPitch(0); setFaceChoice(null); setToothZoom(1); return; }
    if (event.pointerType === "mouse" && event.button !== 2) { return; }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
  }

  function move(event: PointerEvent<HTMLDivElement>): void {
    if (event.pointerType === "touch") { return; }
    const d = drag.current;
    if (d === null || d.id !== event.pointerId) { return; }
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    drag.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    toothInertia.move(dx, dy);
  }

  const wearNote = scanWear === undefined ? "" : "Achado visual do escaneamento · " + scanWear.notes.join(" · ") + " · sem diagnóstico";
  const wearNoted = findings.some((f): boolean => f.tooth === selected && f.kind === "acompanhar" && f.note === wearNote);
  function noteWear(): void {
    if (selected === null || scanWear === undefined || wearNoted) { return; }
    setFindings((all): Array<Finding> => [...all, { tooth: selected, face: "incisal", kind: "acompanhar", note: wearNote }]);
  }

  function toggleFinding(id: string): void {
    if (selected === null) { return; }
    setKind(id);
    setFindings((all): Array<Finding> => (all.some((f): boolean => f.tooth === selected && f.kind === id && f.face === face) ? all.filter((f): boolean => !(f.tooth === selected && f.kind === id && f.face === face)) : [...all, { tooth: selected, face, kind: id, note: note.trim() }]));
    setNote("");
  }

  function newVisit(): void {
    setDated((d): Record<string, Array<Finding>> => (d[today] === undefined ? { ...d, [today]: [...(d[visit] ?? [])] } : d));
    setVisit(today);
  }

  function remove(index: number): void {
    if (confirming !== index) {
      setConfirming(index);
      return;
    }
    setFindings((all): Array<Finding> => all.filter((_, i): boolean => i !== index));
    setConfirming(null);
  }

  const tint = (id: number): string | null => {
    const p = toothPriority(findings, id);
    return p === null ? null : priorityColor[p];
  };
  const dimmed = (id: number): boolean => filter !== null && !findings.some((f): boolean => f.tooth === id && priorityOf(f.kind) === filter);
  const faceOptions = faces.filter((f): boolean => tooth === null || ((tooth.upper ? f !== "lingual" : f !== "palatina") && (tooth.position <= 3 ? f !== "oclusal" : f !== "incisal")));
  const phases = budgetPhases(findings);
  const shown = filter === null ? phases : phases.filter((p): boolean => p.level === filter);

  return (
    <ProcessingContext.Provider value={activity}>
    <main className="pax-console pax-light min-h-screen px-3 py-4 sm:px-6">
      <header className="pax-workspace-header mx-auto max-w-[1500px]">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="pax-label">{workspace.clinicLabel}</span><span className="pax-hint">{workspace.specialtyLabel} · {workspace.licenseLabel}</span>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-3">
        <Link to="/clinica/avaliacao" className="pax-key" aria-label="Voltar à avaliação clínica"><ArrowLeft size={15} /></Link>
        <ClinicalListener subscribeFinal={subscribeFinalTranscript} apply={applyVoice} /><h1 className="pax-title text-2xl sm:text-3xl">Odontograma 3D</h1>
        <Link to="/clinica/marcacao" className="pax-key ml-auto">Marcar dentes</Link>
        <Link to="/clinica/exames" className="pax-key">Fotos e exames</Link>
        <Link to="/clinica/tomografia" className="pax-key">Tomografia</Link>
        </div>
        <div className="flex flex-wrap items-center gap-2" aria-label="Módulos clínicos">
          <span className="pax-well pax-mini">Planejamento 3D</span>
          <button type="button" className="pax-key pax-mini" disabled>Protocolos · em preparação</button>
          <button type="button" className="pax-key pax-mini" disabled>HOF / DICOM · futuro módulo</button>
        </div>
      </header>

      <nav aria-label="Filtro por prioridade" className={`${presentation ? "hidden" : "grid"} mx-auto mt-4 max-w-[1500px] grid-cols-2 gap-2 sm:grid-cols-7`}>
        <button type="button" aria-pressed={filter === null} onClick={(): void => { setFilter(null); }} className={filter === null ? "pax-well pax-chip" : "pax-key pax-chip"}>Todos</button>
        {priorities.map((p): ReactNode => (
          <button key={p.level} type="button" aria-pressed={filter === p.level} onClick={(): void => { setFilter(filter === p.level ? null : p.level); }} className={filter === p.level ? "pax-well pax-chip" : "pax-key pax-chip"} style={{ borderLeftColor: priorityColor[p.level] }}>
            <span className="pax-led" style={{ background: priorityColor[p.level] }} aria-hidden="true" />{p.level} · {p.label}
          </button>
        ))}
      </nav>

      <div className={`mx-auto mt-4 grid max-w-[1500px] gap-4 ${presentation ? "" : "pax-viewer-grid"}`}>
        <section onClickCapture={(event): void => {
          if (archSurface(event.target)) { setPhotosOpen(false); }
        }} data-testid="arch-panel" className={`pax-panel ${expandedPanel === "tooth" && !presentation ? "hidden" : ""} ${activePanel === "arch" ? "pax-panel-active" : ""} ${expandedPanel === "arch" ? "lg:col-span-2" : ""}`} onPointerDownCapture={(event): void => { activatePanel(event, "arch"); }} aria-labelledby="col-arcadas" tabIndex={0} onKeyDown={archKey} onFocusCapture={(): void => { setActivePanel("arch"); }} onBlur={(e): void => { if (!e.currentTarget.contains(e.relatedTarget)) { setStructuresMenu(false); } }}>
          <div className="pax-panel-heading"><h2 id="col-arcadas" className="pax-plate">1 · Arcadas</h2></div>
          <div ref={archContent} className="pax-panel-content" role="region" aria-label="Conteúdo do painel de arcadas" tabIndex={0}>
          <div className="mb-3 grid grid-cols-3 gap-2" role="group" aria-label="Origem da arcada">
            <button type="button" aria-pressed={source === "basic"} onClick={(): void => { setSource("basic"); archReset(); }} className={source === "basic" ? "pax-well" : "pax-key"}>Arcada básica</button>
            <button type="button" aria-pressed={source === "patient"} onClick={(): void => { setSource("patient"); archReset(); }} className={source === "patient" ? "pax-well" : "pax-key"}>Minha arcada</button>
            <button type="button" aria-pressed={source === "premium"} onClick={(): void => { setSource("premium"); }} className={source === "premium" ? "pax-well" : "pax-key"}>Arcada premium</button>
          </div>
          {source === "basic" ? <p role="alert" data-testid="model-warning" className="pax-well pax-stack mb-3 border-2 border-[#ffb454] p-2 text-sm font-semibold">{access.token === null ? "Sem exame aberto: arcada de modelo. Abra o exame para planejar na arcada real." : "Arcada de modelo na tela. O exame está aberto: toque em Minha arcada para planejar na arcada real."}</p> : null}
          {source === "premium" ? <p className="pax-well mb-3 p-2 text-xs">Serviço pago · ainda não ativado · nenhuma cobrança · exibindo o escaneamento original</p> : null}
          {realScan ? <div className="mb-3 grid grid-cols-3 gap-2" role="group" aria-label="Arcada do escaneamento">{[{ id: "both", label: "Ambas" }, { id: "upper", label: "Superior" }, { id: "lower", label: "Inferior" }].map((j): ReactNode => <button key={j.id} type="button" aria-pressed={scanJaw === j.id} onClick={(): void => { setScanJaw(j.id); }} className={scanJaw === j.id ? "pax-well" : "pax-key"}>{j.label}</button>)}</div> : null}
          <div className="pax-head">
            <button type="button" className="pax-key pax-mini" aria-label="Expandir painel de arcadas" aria-pressed={expandedPanel === "arch"} onClick={(): void => { setExpandedPanel(expandedPanel === "arch" ? null : "arch"); }}>{expandedPanel === "arch" ? <Minimize2 size={14} /> : <Maximize2 size={14} />}{expandedPanel === "arch" ? "Restaurar" : "Expandir"}</button>
            <button type="button" aria-pressed={open} onClick={(): void => { setOpen(!open); }} className={`${open ? "pax-well" : "pax-key"} pax-fixed-sm`}>{realScan ? (open ? "Separadas" : "Encaixadas") : (open ? "Boca aberta" : "Boca fechada")}</button>
            <div className="relative z-40">
              <button type="button" aria-expanded={structuresMenu} aria-controls="arch-structures" onClick={(): void => { setStructuresMenu(!structuresMenu); }} className={`${structuresMenu ? "pax-well" : "pax-key"} pax-fixed-sm`}>Estruturas<ChevronDown size={14} /></button>
              {structuresMenu && !realScan ? (
                <div id="arch-structures" className="pax-menu" onKeyDown={(event): void => { if (event.key === "Escape") { event.stopPropagation(); setStructuresMenu(false); } }}>
                  <button type="button" aria-pressed={xray} onClick={(): void => { setXray(!xray); }} className={`${xray ? "pax-well" : "pax-key"} pax-fixed`}>{xray ? <Eye size={14} /> : <EyeOff size={14} />}Raízes</button>
                  <button type="button" aria-pressed={structures.gingiva} onClick={(): void => { setStructures({ ...structures, gingiva: !structures.gingiva }); }} className={`${structures.gingiva ? "pax-well" : "pax-key"} pax-fixed`}>{structures.gingiva ? <Eye size={14} /> : <EyeOff size={14} />}Gengiva</button>
                  <button type="button" aria-pressed={structures.bone} onClick={(): void => { setStructures({ ...structures, bone: !structures.bone }); }} className={`${structures.bone ? "pax-well" : "pax-key"} pax-fixed`}>{structures.bone ? <Eye size={14} /> : <EyeOff size={14} />}Osso</button>
                  <button type="button" aria-pressed={structures.sinus} onClick={(): void => { setStructures({ ...structures, sinus: !structures.sinus }); }} className={`${structures.sinus ? "pax-well" : "pax-key"} pax-fixed`}>{structures.sinus ? <Eye size={14} /> : <EyeOff size={14} />}Seio maxilar</button>
                  <button type="button" aria-pressed={structures.nerves} onClick={(): void => { setStructures({ ...structures, nerves: !structures.nerves }); }} className={`${structures.nerves ? "pax-well" : "pax-key"} pax-fixed`}>{structures.nerves ? <Eye size={14} /> : <EyeOff size={14} />}Nervos · referência</button>
                </div>
              ) : null}
            </div>
            <button type="button" aria-pressed={landmarks} onClick={(): void => { setLandmarks(!landmarks); setHovered(null); }} className={`${landmarks ? "pax-well" : "pax-key"} pax-fixed-sm`}><MapPin size={14} />Acidentes</button>
          </div>
          {structuresMenu && realScan ? <div id="arch-structures" className="pax-well mt-3 block p-3" onKeyDown={(event): void => { if (event.key === "Escape") { event.stopPropagation(); setStructuresMenu(false); } }}><ScanStructures token={access.token} selected={selected} layers={layers} surface={scanSurface} kind={kind} simulation={simulation} onSelect={(id): void => { setSelected(id); setHover(null); setAnchorTooth(null); setPresentation(false); }} onLayers={setLayers} onSurface={(value): void => { setScanSurface(value); setNatural(false); }} onPlan={(value): void => { setKind(value); setPresentation(false); }} onSimulation={setSimulation} reports={reports} /></div> : null}
          <div {...archTouch} onWheelCapture={(): void => { setPhotosOpen(false); }} data-testid="arch-stage" onClickCapture={(e): void => {
            archTouch.onClickCapture(e);
            if (split !== undefined && "tagName" in e.target && e.target.tagName === "CANVAS") {
              const bounds = e.currentTarget.getBoundingClientRect();
              if (e.clientX - bounds.left < bounds.width * split / 100) { e.stopPropagation(); }
            }
          }} className={`pax-stage touch-none ${presentation ? "h-[65vh] min-h-[420px]" : "h-[420px] lg:h-[560px]"}`} onContextMenu={(e): void => { e.preventDefault(); }} onPointerDown={archDown} onPointerMove={archMove} onPointerUpCapture={finishArchDrag} onPointerCancelCapture={finishArchDrag} onLostPointerCapture={finishArchDrag} aria-label="Arcada: botão direito arrasta, rodinha aproxima e setas giram">
            <ClientOnly fallback={loading}><Suspense fallback={loading}>
              {realScan ? (access.token === null ? <Link to="/clinica/exames" className="pax-key">Abrir central de exames</Link> : <ScannedArch drafts={drafts} split={split} feedback={feedback} landmarks={landmarks} onHoverLandmark={setHovered} natural={natural} gumXray={gumXray} selected={selected} showPulp={layers} implantMode={implantMode} anchorTooth={anchorTooth === selected ? anchorTooth : null} onAnchor={(id): void => { placeImplant(id, true); setAnchorTooth(null); }} token={access.token} yaw={archYaw} pitch={archPitch} open={open} resetKey={resetKey} reducedMotion={reducedMotion} jaw={scanJaw} surface={scanSurface} simulation={simulation} onReady={setScanReady} hidden={extracted} implants={implants} crownOpen={crownOpen} onPickTooth={select} onHoverTooth={(t): void => { if (t !== null) { setHover(t); } }} hovered={hover} onScan={onScan} onReleaseScan={releaseScan} tissueView={tissueView} gumCuts={gumCuts} veneers={veneers} captureRef={maskCapture.current} tissueVersion={tissueVersion} />) : <ArchScene open={open} xray={xray} selected={selected} tint={tint} dimmed={dimmed} onToggleMouth={(): void => { setOpen(!open); }} onSelect={select} reducedMotion={reducedMotion} yaw={archYaw} pitch={archPitch} resetKey={resetKey} structures={structures} landmarks={landmarks} onHoverLandmark={setHovered} extracted={extracted} implants={implants} crownOpen={crownOpen} />}
            </Suspense></ClientOnly>
            <DecoyTerminal reduced={reducedMotion} />
            {realScan && access.token !== null && scanReady ? <ArchPaint key={JSON.stringify([access.token, simulation.gumColor, simulation.toothColor, extracted.toSorted((a,b): number => a-b)])} photosOpen={photosOpen} onPhotosOpen={setPhotosOpen} hasFixtures={Object.keys(implants).length > 0} inspectingTissue={gumXray || tissueView !== "arcada"} comparing={split !== undefined} implantMode={implantMode} gumColor={simulation.gumColor} onGumColor={(color): void => { setNatural(true); setSimulation((previous): Simulation => ({ ...previous, gumColor: color })); }} token={access.token} pose={{ yaw: archYaw, pitch: archPitch, jaw: scanJaw }} missing={extracted} toothColor={simulation.toothColor} onToothColor={(color): void => { setSimulation({ ...simulation, toothColor: color }); }} onPose={(p): void => { setArchYaw(p.yaw); setArchPitch(p.pitch); setScanJaw(p.jaw); setTissueView("arcada"); setResetKey((k): number => k + 1); }} captureMask={(): ReturnType<ScanMaskCapture> => maskCapture.current.current?.() ?? null} onPlanVeneers={planVisibleVeneers} projector={(): TissueProjector | null => maskCapture.current.project ?? null} onProjected={(): void => { setTissueVersion((v): number => v + 1); }} /> : null}
          </div>
          {realScan && access.token !== null ? <SavedPaintStart token={access.token} onColors={applySavedColors} /> : null}
          {realScan && scanReady ? <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={split === undefined ? "pax-key" : "pax-well"} aria-pressed={split !== undefined} onClick={(): void =>{  setSplit(split === undefined ? 50 : undefined); }}>Antes × Depois</button>
            {split === undefined ? null : <label>STL original <input type="range" min={0} max={100} value={split} aria-label="Divisão entre original e reconstruído" onChange={(e): void =>{  setSplit(e.target.valueAsNumber); }} /> Reconstruído</label>}
            <button type="button" className={natural ? "pax-well" : "pax-key"} aria-pressed={natural} onClick={(): void => { setNatural(!natural); }}>Cores por tecido</button>
            <button type="button" className={gumXray ? "pax-well" : "pax-key"} aria-pressed={gumXray} onClick={(): void => { setGumXray(!gumXray); }}>Translucidez manual da gengiva</button>
            {selected !== null && realJaw !== undefined && !realFound ? <button type="button" className={anchorTooth === selected ? "pax-well" : "pax-key"} onClick={(): void => { setAnchorTooth(anchorTooth === selected ? null : selected); }}>{anchorTooth === selected ? "Clique no rebordo para posicionar" : "Posicionar sítio no rebordo"}</button> : null}
          </div> : null}
          {realScan ? <p role="status" className="pax-hint mt-2">{scanReady ? Object.values(scans).length === 0 ? "Preparando visualização…" : `${String(Object.values(scans).reduce((sum, sc): number => sum + sc.seg.sites.length, 0))} dentes identificados${reports.some((entry):boolean=>!entry.audit.approved) ? " · Revisar numeração em Estruturas" : ""}` : "Selecione um escaneamento recebido na central"}</p> : null}
          {realScan ? <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Vistas do escaneamento">
            <button type="button" className="pax-key" onClick={(): void => { archReset(); }}>Vista frontal</button>
            <button type="button" className="pax-key" onClick={(): void => { setArchYaw(0); setArchPitch(80); setResetKey((k): number => k + 1); }}>Vista oclusal</button>
            <button type="button" className="pax-key" onClick={(): void => { setArchYaw(90); setArchPitch(0); setResetKey((k): number => k + 1); }}>Vista lateral</button>
            <button type="button" className="pax-key" aria-label="Girar arcada à esquerda" onClick={(): void => { setArchYaw((v): number => v - 15); }}>← 15°</button>
            <Link to="/clinica/exames" className="pax-key">STL para impressão</Link>
            <button type="button" className="pax-key" aria-label="Girar arcada à direita" onClick={(): void => { setArchYaw((v): number => v + 15); }}>15° →</button>
          </div> : null}
          <div ref={planningContent} className="mt-4 min-w-0 border-t pt-3" role="region" aria-label="Ferramentas de planejamento">
            <h3 className="pax-label">Planejamento · Lentes, implante e gengiva</h3>
            <div hidden={!budgetOpen}><BudgetPanel plan={budgetPlan} /></div>
            {implantMode ? <p className="pax-hint mt-2" aria-live="polite">Dois cliques no dente · põe · dois cliques de novo · tira</p> : null}
            {implantMenu ? <div id="implant-menu" className="pax-well mt-3 block p-3"><div className="w-full">
              <p className="pax-label">Tipo{selected === null ? "" : ` · dente ${String(selected)}`}</p>
              <div className="mt-1 grid grid-cols-2 gap-1" role="radiogroup" aria-label="Tipo de implante">
                {implantTypes.map((t): ReactNode => { const fits = selected === null || fitsTooth(t.id, selected); return <button key={t.id} type="button" role="radio" aria-checked={implantType === t.id} disabled={!fits} title={t.note} onClick={(): void => { chooseImplant({ type: t.id }); }} className={`${implantType === t.id ? "pax-well" : "pax-key"} pax-mini justify-start`}>{t.label}</button>; })}
              </div>
              <p className="pax-label mt-3">Material</p>
              <div className="mt-1 grid grid-cols-2 gap-1" role="radiogroup" aria-label="Material do implante">
                {implantMaterials.map((m): ReactNode => <button key={m.id} type="button" role="radio" aria-checked={implantMaterial === m.id} disabled={!fitsMaterial(m.id, implantType)} onClick={(): void => { chooseImplant({ material: m.id }); }} className={`${implantMaterial === m.id ? "pax-well" : "pax-key"} pax-mini justify-start`}><span className="pax-led" style={{ background: m.color }} aria-hidden="true" />{m.label}</button>)}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-1" role="radiogroup" aria-label="Coroa">
                <button type="button" role="radio" aria-checked={withCrown} onClick={(): void => { chooseImplant({ crown: true }); }} className={withCrown ? "pax-well" : "pax-key"}>Com coroa nova</button>
                <button type="button" role="radio" aria-checked={!withCrown} onClick={(): void => { chooseImplant({ crown: false }); }} className={withCrown ? "pax-key" : "pax-well"}>Só implante</button>
              </div>
              {withCrown ? <div className="mt-3 grid grid-cols-2 gap-1" role="radiogroup" aria-label="Vista da coroa sobre o implante">
                <button type="button" role="radio" aria-checked={!crownOpen} onClick={(): void => { setCrownOpen(false); }} className={crownOpen ? "pax-key" : "pax-well"}>Coroa fechada</button>
                <button type="button" role="radio" aria-checked={crownOpen} onClick={(): void => { setCrownOpen(true); }} className={crownOpen ? "pax-well" : "pax-key"}>Coroa vazada</button>
              </div> : null}
              <ul className="pax-hints mt-2">
                <li>{implantTypes.find((t): boolean => t.id === implantType)?.note}</li>
                <li>Opções fora da posição ficam apagadas</li>
              </ul>
            </div></div> : null}
            {gumMenu && realScan ? <GingivaPlanner scans={scans} selected={selected} onSelect={select} cuts={gumCuts} onCuts={setGumCuts} view={tissueView} onView={setTissueView} /> : null}
            {veneerMenu && realScan ? <VeneerPlanner scans={scans} selected={selected} onSelect={inspectLens} profile={veneerProfile} onProfile={(profile):void=>{
                setVeneerProfile(profile);
                if(selected!==null && realFound && veneers[selected]!==undefined && implants[selected]===undefined) {
                  setVeneers({...veneers,[selected]:profile});
                  if(!showingLens){inspectLens(selected);}
                }
              }} veneers={veneers} onVeneers={(planned):void=>{setChoice(null);setVeneers(planned);}} disabledTeeth={[...extracted,...Object.keys(implants).map(Number),...(map === null ? [] : teeth.filter((t): boolean => !allowsLens(map, t.id)).map((t): number => t.id))]} visibleJaw={scanJaw} onAll={planVisibleVeneers} /> : null}
          </div>
          <button type="button" aria-pressed={presentation} className="pax-key mt-3 w-full" onClick={(): void => { setPresentation(!presentation); }}>{presentation ? "Sair da apresentação" : "Modo apresentação"}</button>
          <div className="mt-3 grid gap-2">
            <p className="pax-well pax-readout min-w-0 truncate" aria-live="polite">{hovered ?? (landmarks ? "Passe o mouse sobre um ponto" : `Giro ${Math.round(normalizeAngle(archYaw))}° · Inclinação ${Math.round(normalizeAngle(archPitch))}°`)}</p>
            <p className="pax-hint">Botão direito · giro direto · rodinha · zoom · clique central · reset · setas · 10°</p>
          </div>
          </div>
          <div className="pax-panel-dock" role="group" aria-label="Controles fixos da arcada">
            <div className="pax-dock-navigation"><span className="pax-label">Conteúdo</span>
              <button type="button" className="pax-key" aria-label="Subir conteúdo do painel 1" onClick={(): void => { scrollPanel("arch", -1); }}>↑</button>
              <button type="button" className="pax-key" aria-label="Descer conteúdo do painel 1" onClick={(): void => { scrollPanel("arch", 1); }}>↓</button>
              <span className="pax-label">Vista</span>
              <button type="button" className="pax-key" aria-label="Girar painel 1 à esquerda" onClick={(): void => { rotateArch(-12, 0); }}>←</button>
              <button type="button" className="pax-key" onClick={archReset}>Frente</button>
              <button type="button" className="pax-key" aria-label="Girar painel 1 à direita" onClick={(): void => { rotateArch(12, 0); }}>→</button>
            </div>
            <div className="pax-dock-tools" role="group" aria-label="Ferramentas de implantes e estética">
              <button type="button" aria-expanded={implantMenu} aria-controls="implant-menu" onClick={(): void => { setImplantMenu(!implantMenu); setGumMenu(false); setVeneerMenu(false); }} className={implantMenu ? "pax-well" : "pax-key"}>Implante<ChevronDown size={14} /></button>
              <button type="button" disabled={!realScan} aria-expanded={gumMenu} aria-controls="gum-menu" onClick={(): void => { setGumMenu(!gumMenu); setImplantMenu(false); setVeneerMenu(false); }} className={gumMenu ? "pax-well" : "pax-key"}>Gengiva<ChevronDown size={14} /></button>
              <button type="button" disabled={!realScan} aria-expanded={veneerMenu} aria-controls="veneer-menu" onClick={(): void => { setVeneerMenu(!veneerMenu); setImplantMenu(false); setGumMenu(false); setTissueView("arcada"); }} className={veneerMenu ? "pax-well" : "pax-key"}>Lentes<ChevronDown size={14} /></button>
              <button type="button" role="switch" aria-checked={implantMode} onClick={(): void => { setImplantMode(!implantMode); lastClick.current = null; }} className={implantMode ? "pax-well" : "pax-key"}>{implantMode ? "Implante · ligado" : "Colocar implante"}</button>
            </div>
            <button type="button" disabled={!realScan} onClick={openLensStudio} className="pax-key">Estúdio de Lentes{selected === null ? " · dente 11" : ` · dente ${String(selected)}`}</button>
            <button type="button" aria-expanded={budgetOpen} aria-controls="budget-panel" onClick={(): void => { setBudgetOpen(!budgetOpen); }} className={budgetOpen ? "pax-well" : "pax-key"}>Orçamento<ChevronDown size={14} /></button>
          </div>
        </section>

        <section data-testid="tooth-panel" className={`pax-panel ${presentation || expandedPanel === "arch" ? "hidden" : ""} ${activePanel === "tooth" ? "pax-panel-active" : ""} ${expandedPanel === "tooth" ? "lg:col-span-2" : ""}`} aria-labelledby="col-dente" tabIndex={0} onKeyDown={toothKey} onFocusCapture={(): void => { setActivePanel("tooth"); }} onPointerDownCapture={(event): void => { activatePanel(event, "tooth"); }}>
          <div className="pax-panel-heading"><h2 id="col-dente" className="pax-plate">{realScan && !realFound ? "2 · Dente de referência" : "2 · Identificação isolada do dente"}</h2></div>
          <div ref={toothContent} className="pax-panel-content" role="region" aria-label="Conteúdo do painel de dente" tabIndex={0}>
          <div className="pax-head">
            <span className="pax-well pax-num">{tooth === null ? "—" : tooth.id}</span>
            <button type="button" className="pax-key pax-mini" aria-label="Expandir painel do dente" aria-pressed={expandedPanel === "tooth"} onClick={(): void => { setExpandedPanel(expandedPanel === "tooth" ? null : "tooth"); }}>{expandedPanel === "tooth" ? <Minimize2 size={14} /> : <Maximize2 size={14} />}{expandedPanel === "tooth" ? "Restaurar" : "Expandir"}</button>
            <div className="ml-auto flex gap-1" role="group" aria-label="Passo das setas">
              {steps.map((s): ReactNode => <button key={s} type="button" aria-pressed={step === s} onClick={(): void => { setStep(s); }} className={step === s ? "pax-well pax-mini" : "pax-key pax-mini"}>{s}°</button>)}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1" role="status" aria-label="Estado do dente">
            <span className="pax-well pax-mini">{tooth === null ? "Sem seleção" : `Dente ${String(tooth.id)}`}</span>
            {shownId !== null && implants[shownId] !== undefined ? <span className="pax-well pax-mini">Implante · {implants[shownId].crown ? (crownOpen ? "coroa vazada" : "com coroa") : "sem coroa"}</span> : null}
            {realScan && shownProfile !== undefined ? <span className="pax-well pax-mini">Lente · {shownProfile}</span> : null}
            {layers ? <span className="pax-well pax-mini">Polpa e canais</span> : null}
            {shownId !== null && gumCuts[shownId] !== undefined ? <span className="pax-well pax-mini">Recorte · {String(gumCuts[shownId])} mm</span> : null}
            {shownId !== null && extracted.includes(shownId) ? <span className="pax-well pax-mini">Dente fora</span> : null}
          </div>
          {realScan && realJaw && tooth ? <PiecePicker value={piece} present={realFound} onChange={showPiece}/> : null}
          <ToothFaceButtons faces={faceOptions} selected={face} disabled={tooth === null} onSelect={selectFace} viewer />
          {realScan && shownId!==null && realJaw?.inspections?.get(shownId)?.reviewLabel===true ? <p className="mt-1 text-xs text-amber-900">FDI {shownId} · conferir a separação dos dentes na arcada.</p> : null}
          {realScan && shownId!==null ? <p className="pax-hint mt-3">{
            piece==="proposal" ? "Proposta anatômica · sem posição confirmada" :
            showingImplant ? (currentImplant===undefined || visibleImplant?.crown!==currentImplant.crown ? "Prévia isolada · plano mantido" : "Planejamento de implante") :
            showingLens ? (currentImplant!==undefined || extracted.includes(shownId) ? "Estudo isolado · fora da arcada" : "Reforma da lente · encaixe preservado") :
            piece==="root" ? "Coroa reconstruída · raiz de referência" : "Coroa isolada"
          }</p> : null}
          <div {...toothTouch} ref={toothStage} data-testid="tooth-stage" className="pax-stage h-[360px] touch-none lg:h-[460px]" onPointerDown={down} onPointerMove={move} onPointerUpCapture={finishToothDrag} onPointerCancelCapture={finishToothDrag} onLostPointerCapture={finishToothDrag} onContextMenu={(e): void => { e.preventDefault(); }} role="img" aria-label={tooth === null ? "Nenhum dente selecionado" : `${tooth.name}, mostrando ${region?.label ?? ""}`}>
            <DecoyTerminal reduced={reducedMotion} />
            {tooth === null ? <span className="pax-hint">{realScan ? "Passe o mouse ou clique num dente" : "Escolha um dente na arcada"}</span> : (
              <ClientOnly fallback={loading}><Suspense fallback={loading}>{realScan && realJaw!==undefined ? <RealToothViewer piece={piece} design={activeDraft?.design} color={simulation.toothColor} feedback={feedback?.tooth === tooth.id ? feedback : undefined} scan={realJaw} tooth={tooth.id} yaw={yaw} pitch={pitch} zoom={toothZoom} layers={layers} onLayers={setLayers} crownOpen={crownOpen && piece==="assembly"} reducedMotion={reducedMotion} token={access.token} implant={visibleImplant} veneer={shownProfile} /> : <ToothViewer gap={realScan && !realFound} tooth={tooth} yaw={yaw} pitch={pitch} zoom={toothZoom} layers={layers} crownOpen={crownOpen && implants[tooth.id] !== undefined} reducedMotion={reducedMotion} implant={implants[tooth.id]} />}</Suspense></ClientOnly>
            )}
          </div>
          <dl className="pax-grid">
            <dt>Giro</dt><dd className="pax-well pax-num">{Math.round(normalizeAngle(yaw))}°</dd>
            <dt>Inclinação</dt><dd className="pax-well pax-num">{Math.round(pitch)}°</dd>
            <dt>Voltada</dt><dd className="pax-well">{region?.label ?? "—"}</dd>
          </dl>
          <ul className="pax-hints">
            <li>Botão direito + arrastar · gira e inclina</li>
            <li>Rodinha · aproxima e afasta</li>
            <li>Setas · giram o painel selecionado</li>
          </ul>
          {realScan && selected!==null && realFound && realJaw!==undefined && shownProfile!==undefined && thickness!==undefined && activeDraft!==undefined ?
            <Suspense fallback={loading}><LensStudio scan={realJaw} tooth={selected} thickness={thickness} draft={activeDraft} color={simulation.toothColor} onChange={(draft):void=>{setDrafts((all):DraftBook=>writeDraft(all,realJaw,selected,shownProfile,draft));}}/></Suspense> : null}
          {selected !== null && realScan && realJaw !== undefined && showingImplant && piece!=="proposal" && implants[selected] !== undefined ? <div className="pax-well pax-stack mt-3 p-2" role="group" aria-label="Ajuste do implante">
            <div className="flex items-center justify-between gap-2"><span className="pax-label">Ajuste do implante</span><button type="button" className="pax-key pax-mini" onClick={resetImplantAdjustment}>Restaurar posição</button></div>
            <div className="mt-2 grid gap-1">{adjustments.map((item): ReactNode => {
              const value = implants[selected]?.adjustment?.[item.key] ?? 0;
              return <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto_4.8rem_auto] items-center gap-1">
                <span className="pax-hint">{item.label}</span>
                <button type="button" className="pax-key pax-mini" aria-label={`Diminuir ${item.label}`} onClick={(): void => { adjustImplant(item.key, -item.step); }}>−</button>
                <span className="pax-num text-center">{value.toFixed(item.unit === "mm" ? 1 : 0)} {item.unit}</span>
                <button type="button" className="pax-key pax-mini" aria-label={`Aumentar ${item.label}`} onClick={(): void => { adjustImplant(item.key, item.step); }}>+</button>
              </div>;
            })}</div>
          </div> : null}
          {selected !== null && shownId===selected && piece==="assembly" && realJaw !== undefined && implants[selected] !== undefined && implants[selected].crown ? <ImplantCrownExport key={`${realJaw.jaw}-${String(selected)}`} scan={realJaw} tooth={selected} implant={implants[selected]} onDiameterChange={setImplantChannelDiameter} /> : null}
          <p className="pax-hint mt-2" aria-live="polite">{extracted.length === 0 ? "Nenhum dente fora" : `Fora: ${extracted.join(" · ")}`}{Object.keys(implants).length > 0 ? ` · Implantes: ${Object.keys(implants).join(" · ")}` : ""}</p>
          </div>
          <div className="pax-panel-dock" role="group" aria-label="Controles fixos do dente">
            <div className="pax-dock-navigation"><span className="pax-label">Conteúdo</span>
              <button type="button" className="pax-key" aria-label="Subir conteúdo do painel 2" onClick={(): void => { scrollPanel("tooth", -1); }}>↑</button>
              <button type="button" className="pax-key" aria-label="Descer conteúdo do painel 2" onClick={(): void => { scrollPanel("tooth", 1); }}>↓</button>
              <span className="pax-label">Vista</span>
              <button type="button" className="pax-key" disabled={tooth === null} aria-label="Girar painel 2 à esquerda" onClick={(): void => { rotateTooth(-12, 0); }}>←</button>
          <button type="button" className="pax-key" onClick={(): void => { setYaw(0); setPitch(0); setFaceChoice(null); setToothZoom(1); }} disabled={tooth === null}><RotateCcw size={14} />Frente</button>
              <button type="button" className="pax-key" disabled={tooth === null} aria-label="Girar painel 2 à direita" onClick={(): void => { rotateTooth(12, 0); }}>→</button>
            </div>
            <div className="pax-dock-secondary">
          <button type="button" aria-pressed={layers && (!realScan || piece==="root")} className={layers && (!realScan || piece==="root") ? "pax-well" : "pax-key"} onClick={(): void => { if(realScan && piece!=="root"){showPiece("root");setLayers(true);}else{setLayers(!layers);} }} disabled={tooth === null || (realScan && !realFound)}>{layers ? <Eye size={14} /> : <EyeOff size={14} />}Polpa e canais</button>            </div>
          <div className="pax-dock-tools">
            <button type="button" disabled={selected === null} aria-pressed={selected !== null && extracted.includes(selected)} onClick={(): void => { if (selected !== null) { setExtracted((all): Array<number> => (all.includes(selected) ? all.filter((t): boolean => t !== selected) : [...all, selected])); if (extracted.includes(selected)) { removeImplant(selected); } } }} className={selected !== null && extracted.includes(selected) ? "pax-well" : "pax-key"}>{selected !== null && extracted.includes(selected) ? "Recolocar dente" : "Manter fora"}</button>
            <button type="button" disabled={selected === null} onClick={(): void => { if (selected !== null) { if (implants[selected] === undefined) { placeImplant(selected); } else { removeImplant(selected); } } }} className={selected !== null && implants[selected] !== undefined ? "pax-well" : "pax-key"}>{selected !== null && implants[selected] !== undefined ? "Tirar implante" : "Pôr implante"}</button>
          </div>
          </div>
        </section>


      </div>

      <section className={`pax-panel mx-auto mt-4 max-w-[1500px] ${presentation ? "hidden" : ""}`} aria-labelledby="col-ficha">
        <h2 id="col-ficha" className="pax-plate">3 · Ficha do dente · Registros e patologias</h2>
        <DecoyTerminal reduced={reducedMotion} inline />
        <div className="mt-3 grid gap-4 lg:grid-cols-3">
          <div className="min-w-0">
            <h3 className="pax-label">Avaliação</h3>
            <div className="mt-1 grid grid-cols-3 gap-1" role="radiogroup" aria-label="Data da avaliação">
              {visits.map((v): ReactNode => <button key={v} type="button" role="radio" aria-checked={visit === v} onClick={(): void => { setVisit(v); }} className={`${visit === v ? "pax-well" : "pax-key"} pax-mini`}>{v.split("-").toReversed().join("/")} · {String((dated[v] ?? []).length)}</button>)}
              <button type="button" disabled={visits.includes(today)} onClick={newVisit} className="pax-key pax-mini">Avaliação de hoje</button>
            </div>
            {visits.length > 1 && selected !== null ? <ul className="pax-hints mt-1">{visits.map((v): ReactNode => <li key={v}>{v.split("-").toReversed().join("/")} · {visitSummary(dated[v] ?? [], selected)}</li>)}</ul> : null}
            {realScan ? <p className="pax-hint mt-3">{realFound ? "Dente identificado no seu escaneamento" : "Clique em um dente da arcada"}</p> : null}
            <p className="pax-name mt-3">{tooth?.name ?? "Nenhum dente"}</p>
            {realScan && selected !== null ? realJaw?.inspections?.get(selected)?.signals.map((signal, i): ReactNode => <p key={i} className="pax-hint">Revisão da malha · {signal}</p>) : null}
            {realScan && selected !== null && scanMap !== undefined && scanMap.measured !== null ? <>
              <h3 className="pax-label mt-3">Acidentes no escaneamento</h3>
              <p className="pax-hint">Forma medida · {scanMap.measured} · {scanMap.measured === expectedFamily(selected) ? "confere com o número" : `o número ${String(selected)} espera ${expectedFamily(selected)}`}</p>
              <ul className="pax-list">{scanMap.landmarks.map((l, i): ReactNode => <li key={i}>{l.name}</li>)}</ul>
            </> : null}
            {realScan && selected !== null && scanWear !== undefined ? <>
              <h3 className="pax-label mt-3">Achado visual · ponta do canino</h3>
              <p className="pax-hint">Aresta plana {scanWear.tip.flat.toFixed(1).replace(".", ",")} mm · área {scanWear.tip.area.toFixed(1).replace(".", ",")} mm² · saliência {scanWear.tip.drop.toFixed(1).replace(".", ",")} mm</p>
              <ul className="pax-list">{scanWear.notes.map((n, i): ReactNode => <li key={i}>{n}</li>)}</ul>
              <p className="pax-hint"><span className="pax-led" style={{ background: scanWear.flatter ? WEAR_FLATTER : WEAR_MIRROR }} aria-hidden="true" /> Anel no 3D · {scanWear.flatter ? "ponta mais plana do par" : "lado de comparação"} · ligue Acidentes</p>
              <p className="pax-hint">Medida de forma no escaneamento · não é diagnóstico</p>
              <button type="button" disabled={wearNoted} onClick={noteWear} className="pax-key pax-mini mt-1">{wearNoted ? "Achado registrado" : "Registrar achado visual"}</button>
            </> : null}
            <h3 className="pax-label mt-3">Anatomia em vista</h3>
            <ul className="pax-list">{(region?.details ?? ["—"]).map((d): ReactNode => <li key={d}>{d}</li>)}</ul>
          </div>
          <div className="min-w-0">
            <h3 className="pax-label">Achado · face {face}</h3>
            <p className="pax-hint">Face escolhida nas vistas do painel 2</p>
            <div className="grid gap-2">{priorities.filter((pr): boolean => findingKinds.some((k): boolean => k.priority === pr.level)).map((pr): ReactNode => <div key={pr.level} role="group" aria-label={pr.label}>
              <p className="pax-hint">{pr.label}</p>
              <div className="mt-1 grid grid-cols-2 gap-1">
                {findingKinds.filter((k): boolean => k.priority === pr.level).map((k): ReactNode => (
                  <button key={k.id} type="button" disabled={tooth === null} aria-pressed={findings.some((f): boolean => f.tooth === selected && f.kind === k.id && f.face === face)} onClick={(): void => { toggleFinding(k.id); }} className={`${findings.some((f): boolean => f.tooth === selected && f.kind === k.id && f.face === face) ? "pax-well" : "pax-key"} pax-mini justify-start`} style={{ borderLeftColor: priorityColor[k.priority] }}>
                    <span className="pax-led" style={{ background: priorityColor[k.priority] }} aria-hidden="true" />{k.label}
                  </button>
                ))}
              </div>
            </div>)}</div>
            <label htmlFor="odonto-nota" className="pax-label mt-4 block">Anotação · opcional, antes de apertar o achado</label>
            <textarea id="odonto-nota" value={note} disabled={tooth === null} onChange={(e): void => { setNote(e.target.value); }} rows={2} className="pax-field mt-1 w-full" />
          </div>
          <div className="min-w-0">
            <h3 className="pax-label">Marcações</h3>
            <ul className="space-y-1">
              {toothFindings.length === 0 ? <li className="pax-hint">Nenhuma</li> : toothFindings.map(({ f, index }): ReactNode => {
                const p = priorityOf(f.kind) ?? 6;
                return (
                  <li key={index} className="pax-row" style={{ borderLeftColor: priorityColor[p] }}>
                    <span className="min-w-0 truncate">{f.face} · {findingKinds.find((k): boolean => k.id === f.kind)?.label}{f.note === "" ? "" : ` · ${f.note}`}</span>
                    <button type="button" className="pax-key pax-mini" onClick={(): void => { remove(index); }}>Remover</button>
                    <button type="button" className={`pax-key pax-mini pax-danger ${confirming === index ? "" : "invisible"}`} onClick={(): void => { remove(index); }}>Confirmar</button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      <section className={`pax-panel mx-auto mt-4 max-w-[1500px] ${presentation ? "hidden" : ""}`} aria-labelledby="orcamento">
        <h2 id="orcamento" className="pax-plate">Orçamento por prioridade</h2>
        {shown.length === 0 ? <p className="pax-hint mt-3">Marque achados nos dentes para montar as fases</p> : (
          <ol className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((phase): ReactNode => (
              <li key={phase.level} className="pax-well pax-phase" style={{ borderLeft: `4px solid ${priorityColor[phase.level]}` }}>
                <p className="pax-label">Fase {phase.level} · {phase.label}</p>
                <ul className="mt-1 space-y-0.5 text-xs">
                  {phase.items.map((f, i): ReactNode => <li key={`${f.tooth}-${f.kind}-${String(i)}`}>Dente <span className="pax-num">{f.tooth}</span> · {f.face} · {findingKinds.find((k): boolean => k.id === f.kind)?.label}</li>)}
                </ul>
              </li>
            ))}
          </ol>
        )}
        <ul className="pax-hints mt-3">
          <li>Planos e marcações ficam nesta sessão</li>
          <li>Salvar no prontuário · aguardando integração clínica</li>
          <li>Anatomia: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan · processamento Dental Scope</li>
          <li>Nervos de referência: Z-Anatomy, CC BY-SA 4.0 · ajuste Dental Scope</li>
        </ul>
      </section>
    </main>
    </ProcessingContext.Provider>
  );
}
