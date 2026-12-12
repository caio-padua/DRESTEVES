# Código completo · arcada 3D, dente isolado, implantes e raiz

Repositório: **https://github.com/caio-padua/DRESTEVES** (`main`).

Este documento copia integralmente os arquivos responsáveis pelo pedido do Caio. Para aplicar no Replit, prefira puxar o repositório; este texto também permite revisar arquivo por arquivo sem procurar trechos separados.

## Regras da versão atual

- A coroa original nunca é substituída, esticada ou redimensionada pelo implante.
- `Implant3D` desenha corpo ósseo, conexão e parafuso de retenção; a conexão termina dentro da coroa e sofre oclusão normal.
- Na básica, `ImplantCrown` preserva as camadas anatômicas de esmalte/dentina e o contorno curvo do colo; não há mais corte por plano. Coroa fechada/vazada altera só a opacidade.
- O osso da arcada implantada fica transparente; a gengiva permanece opaca até o acionamento explícito de Raízes.
- Nervos orais âmbar de referência vêm de Z-Anatomy/Dental Scope e podem ser vistos em Estruturas.
- Na arcada real, a coroa visível usa os triângulos FDI originais do STL.
- Na arcada básica, a coroa anatômica original continua no lugar, mesmo selecionada.
- Correções do Gemini (12/12): implante sem `depthTest={false}` (obedece à profundidade); painel "2 · Dente" mostra o implante no lugar da raiz, nos dois modos; raiz do atlas encaixada 0,15 mm para dentro da coroa escaneada, sem vão.
- Com o controle ligado, dois cliques põem e dois cliques tiram; clique comum só seleciona.
- Arcada e dente isolado não têm giro automático nem inércia: botão direito segue o arraste nos dois eixos, setas giram o painel ativo e rodinha aproxima/afasta.
- A raiz do painel vem do atlas do mesmo número FDI, encaixada pelo colo medido na coroa real.
- A versão anterior está preservada no banco, em `public.implant_version_backups`, versão `antes-reescrita-2026-12-12`, commit de origem `33d0de0914fb723b9835ee796e378944d38f398b`.
- O script reprodutível do backup está em `docs/backups/2026-12-12-implante-antes-reescrita.sql`.

## Mapa rápido

| Responsabilidade | Arquivos principais |
|---|---|
| Estado, seleção, duplo clique e painel | `Odontogram.tsx` |
| Arcada anatômica, nervos e giro | `ArchScene.tsx`, `AnatomicTooth.tsx`, `ArchNerves.tsx` |
| Coroa anatômica do implante | `ImplantCrown.tsx` |
| Arcada real e coroa original do implante | `ScannedArch.tsx`, `scan-crown.ts` |
| Inspetor individual e raiz | `ToothViewer.tsx`, `RealToothViewer.tsx`, `AtlasRoot.tsx` |
| Corpo/conexão do implante | `Implant3D.tsx`, `implant-placement.ts` |
| Tipo, material e regras por posição | `implants.ts` |
| Movimento direto e zoom | `viewer-navigation.ts`, `scene-parts.tsx` |
| Testes das regras | `src/test/implants.test.ts`, `implant-placement.test.ts`, `scan-crown.test.ts`, `viewer-navigation.test.ts` |

## Código integral

### `src/components/odontogram/Odontogram.tsx`

```tsx
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronDown, Eye, EyeOff, MapPin, RotateCcw } from "lucide-react";
import { budgetPhases, findingKinds, normalizeAngle, priorities, priorityOf, regionAt, teeth, toothPriority } from "@/lib/odontogram";
import type { Face, Finding, Priority } from "@/lib/odontogram";
import type { Structures } from "./ArchScene";
import { useExamAccess } from "@/lib/exam-access";
import { defaultSimulation } from "@/lib/scan-simulation";
import type { Simulation } from "@/lib/scan-simulation";
import { ScanStructures } from "./ScanStructures";
import { ArchPaint } from "./ArchPaint";
import type { JawReport } from "./ScanStructures";
import { fitsMaterial, fitsTooth, implantMaterials, implantTypes, recommendedImplant } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";
import { extractionAfterImplant } from "@/lib/implant-placement";
import type { JawScan } from "./real-tooth";
import { arrowAngles, draggedAngles, wheelZoom } from "@/lib/viewer-navigation";

const DOUBLE_CLICK_MS = 450;
function visitSummary(list: Array<Finding>, id: number): string {
  const labels = list.flatMap((f) => (f.tooth === id ? [findingKinds.find((k) => k.id === f.kind)?.label ?? ""] : []));
  return labels.length === 0 ? "sem achados" : labels.join(", ");
}
const ArchScene = lazy(() => import("./ArchScene"));
const ToothViewer = lazy(() => import("./ToothViewer"));
const ScannedArch = lazy(() => import("./ScannedArch"));
const RealToothViewer = lazy(() => import("./RealToothViewer"));

export const priorityColor: Record<Priority, string> = { 1: "#e5484d", 2: "#f08c2b", 3: "#e7c43a", 4: "#3b82f6", 5: "#a855f7", 6: "#22a06b" };
const faces: ReadonlyArray<Face> = ["vestibular", "mesial", "distal", "palatina", "lingual", "incisal", "oclusal", "apical"];
const steps: ReadonlyArray<5 | 15> = [5, 15];
const loading = <span className="pax-hint">Preparando 3D…</span>;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(q.matches);
    const update = (): void => { setReduced(q.matches); };
    q.addEventListener("change", update);
    return () => { q.removeEventListener("change", update); };
  }, []);
  return reduced;
}

export function Odontogram({ initialSimulation, initialTooth }: { initialSimulation?: Simulation | undefined; initialTooth?: number | undefined } = {}): ReactNode {
  const reducedMotion = usePrefersReducedMotion();
  const access = useExamAccess();
  const [source, setSource] = useState("basic");
  const [scanJaw, setScanJaw] = useState("both");
  const [scanReady, setScanReady] = useState(false);
  const [scanSurface, setScanSurface] = useState("#e7ddc8");
  const [simulation, setSimulation] = useState<Simulation>({ ...(initialSimulation ?? defaultSimulation), enabled: false });
  const [presentation, setPresentation] = useState(false);
  const realScan = source !== "basic";
  useEffect(() => { if (access.token !== null) { setSource("patient"); } }, [access.token]);
  const [open, setOpen] = useState(false);
  const [xray, setXray] = useState(false);
  const [layers, setLayers] = useState(false);
  const [selected, setSelected] = useState<number | null>(initialTooth ?? null);
  const [filter, setFilter] = useState<Priority | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const [visit, setVisit] = useState(today);
  const [dated, setDated] = useState<Record<string, Array<Finding>>>({ [today]: [] });
  const findings = dated[visit] ?? [];
  const setFindings = (next: (all: Array<Finding>) => Array<Finding>): void => { setDated((d) => ({ ...d, [visit]: next(d[visit] ?? []) })); };
  const visits = Object.keys(dated).toSorted();
  const [activePanel, setActivePanel] = useState<"arch" | "tooth" | null>(null);
  const lastClick = useRef<{ id: number; at: number } | null>(null);
  const [yaw, setYaw] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [toothZoom, setToothZoom] = useState(1);
  const [step, setStep] = useState<5 | 15>(15);
  const [kind, setKind] = useState<string>("carie");
  const [note, setNote] = useState("");
  const [faceChoice, setFaceChoice] = useState<Face | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [archYaw, setArchYaw] = useState(0);
  const [archPitch, setArchPitch] = useState(0);
  const [archFocused, setArchFocused] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [structures, setStructures] = useState<Structures>({ gingiva: true, bone: true, sinus: false, nerves: false });
  const [structuresMenu, setStructuresMenu] = useState(false);
  const [landmarks, setLandmarks] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<Array<number>>([]);
  const [implants, setImplants] = useState<Record<number, PlacedImplant>>({});
  const [implantMode, setImplantMode] = useState(false);
  const [implantMenu, setImplantMenu] = useState(false);
  const [implantType, setImplantType] = useState("conico");
  const [implantMaterial, setImplantMaterial] = useState("ti4");
  const [withCrown, setWithCrown] = useState(true);
  const [crownOpen, setCrownOpen] = useState(false);
  const [scans, setScans] = useState<Partial<Record<"upper" | "lower", JawScan>>>({});
  const onScan = useCallback((scan: JawScan): void => { setScans((all) => (all[scan.jaw] === scan ? all : { ...all, [scan.jaw]: scan })); }, []);
  const [hover, setHover] = useState<number | null>(null);
  const reports: Array<JawReport> = (["upper", "lower"] as const).flatMap((j) => { const sc = scans[j]; return sc === undefined ? [] : [{ label: j === "upper" ? "Superior" : "Inferior", stages: sc.seg.stages, audit: sc.seg.audit, missing: sc.seg.missing }]; });
  const archDrag = useRef<{ x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const toothStage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const stage = toothStage.current;
    const zoom = (event: globalThis.WheelEvent): void => {
      event.preventDefault();
      setToothZoom((current) => wheelZoom(current, event.deltaY, event.deltaMode));
    };
    stage?.addEventListener("wheel", zoom, { passive: false });
    return () => { stage?.removeEventListener("wheel", zoom); };
  }, []);

  const shownId = selected ?? (realScan && simulation.enabled ? hover : null);
  const tooth = teeth.find((t) => t.id === shownId) ?? null;
  const region = tooth === null ? null : regionAt(tooth, yaw, pitch);
  const face = faceChoice ?? region?.face ?? "vestibular";
  const realJaw = shownId === null ? undefined : scans[shownId < 30 ? "upper" : "lower"];
  const realFound = realJaw !== undefined && shownId !== null && realJaw.bodies.has(shownId);
  const toothFindings = findings.map((f, index) => ({ f, index })).filter(({ f }) => f.tooth === selected);

  function implantFor(id: number, type = implantType, material = implantMaterial, crown = withCrown): PlacedImplant {
    const t = fitsTooth(type, id) ? type : recommendedImplant(id);
    return { type: t, material: fitsMaterial(material, t) ? material : "ti4", crown };
  }

  function placeImplant(id: number): void {
    const implant = implantFor(id);
    setImplants((all) => ({ ...all, [id]: implant }));
    setExtracted((all) => extractionAfterImplant(all, id, implant.crown));
    setSelected(id);
  }


  function removeImplant(id: number): void {
    setImplants((all) => Object.fromEntries(Object.entries(all).filter(([k]) => Number(k) !== id)));
    setExtracted((all) => all.filter((t) => t !== id));
  }

  function chooseImplant(next: { type?: string; material?: string; crown?: boolean }): void {
    const type = next.type ?? implantType;
    const material = next.material ?? implantMaterial;
    const crown = next.crown ?? withCrown;
    setImplantType(type);
    setImplantMaterial(material);
    setWithCrown(crown);
    if (selected !== null && implants[selected] !== undefined) {
      const implant = implantFor(selected, type, material, crown);
      setImplants((all) => ({ ...all, [selected]: implant }));
      setExtracted((all) => extractionAfterImplant(all, selected, implant.crown));
    }
  }

  function select(id: number | null): void {
    if (implantMode) {
      if (id === null) { return; }
      const now = Date.now();
      const prev = lastClick.current;
      if (prev !== null && prev.id === id && now - prev.at < DOUBLE_CLICK_MS) {
        lastClick.current = null;
        if (implants[id] === undefined) { placeImplant(id); } else { removeImplant(id); }
      } else {
        lastClick.current = { id, at: now };
      }
      return;
    }
    const next = id !== null && selected === id ? null : id;
    setSelected(next);
    setYaw(0);
    setPitch(0);
    setToothZoom(1);
    setFaceChoice(null);
    setConfirming(null);
    if (next !== null && !realScan) { setOpen(true); }
  }

  function activatePanel(event: PointerEvent<HTMLElement>, panel: "arch" | "tooth"): void {
    setActivePanel(panel);
    if ("tagName" in event.target && (event.target.tagName === "CANVAS" || event.target.tagName === "DIV")) {
      event.currentTarget.focus({ preventScroll: true });
    }
  }

  function archKey(event: KeyboardEvent<HTMLElement>): void {
    if (event.target !== event.currentTarget || !event.key.startsWith("Arrow")) { return; }
    const next = arrowAngles({ yaw: archYaw, pitch: archPitch }, event.key);
    if (next.yaw === archYaw && next.pitch === archPitch) { return; }
    event.preventDefault();
    setArchYaw(next.yaw);
    setArchPitch(next.pitch);
  }

  function toothKey(event: KeyboardEvent<HTMLElement>): void {
    if (event.target !== event.currentTarget || !event.key.startsWith("Arrow")) { return; }
    const next = arrowAngles({ yaw, pitch }, event.key, step);
    if (next.yaw === yaw && next.pitch === pitch) { return; }
    event.preventDefault();
    setYaw(next.yaw);
    setPitch(next.pitch);
    setFaceChoice(null);
  }

  function archDown(event: PointerEvent<HTMLDivElement>): void {
    if (event.button !== 2) { return; }
    archDrag.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function archMove(event: PointerEvent<HTMLDivElement>): void {
    const start = archDrag.current;
    if (start === null) { return; }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    archDrag.current = { x: event.clientX, y: event.clientY };
    const next = draggedAngles({ yaw: archYaw, pitch: archPitch }, dx, dy);
    setArchYaw(next.yaw);
    setArchPitch(next.pitch);
  }

  function archReset(): void {
    setArchYaw(0);
    setArchPitch(0);
    setResetKey((k) => k + 1);
  }

  function down(event: PointerEvent<HTMLDivElement>): void {
    if (!("tagName" in event.target) || event.target.tagName !== "CANVAS") { return; }
    if (event.pointerType === "mouse" && event.button !== 2) { return; }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, y: event.clientY };
  }

  function move(event: PointerEvent<HTMLDivElement>): void {
    const d = drag.current;
    if (d === null) { return; }
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    drag.current = { x: event.clientX, y: event.clientY };
    const next = draggedAngles({ yaw, pitch }, dx, dy);
    setYaw(next.yaw);
    setPitch(next.pitch);
    setFaceChoice(null);
  }

  function toggleFinding(id: string): void {
    if (selected === null) { return; }
    setKind(id);
    setFindings((all) => (all.some((f) => f.tooth === selected && f.kind === id && f.face === face) ? all.filter((f) => !(f.tooth === selected && f.kind === id && f.face === face)) : [...all, { tooth: selected, face, kind: id, note: note.trim() }]));
    setNote("");
  }

  function newVisit(): void {
    setDated((d) => (d[today] === undefined ? { ...d, [today]: [...(d[visit] ?? [])] } : d));
    setVisit(today);
  }

  function remove(index: number): void {
    if (confirming !== index) {
      setConfirming(index);
      return;
    }
    setFindings((all) => all.filter((_, i) => i !== index));
    setConfirming(null);
  }

  const tint = (id: number): string | null => {
    const p = toothPriority(findings, id);
    return p === null ? null : priorityColor[p];
  };
  const dimmed = (id: number): boolean => filter !== null && !findings.some((f) => f.tooth === id && priorityOf(f.kind) === filter);
  const faceOptions = faces.filter((f) => tooth === null || ((tooth.upper ? f !== "lingual" : f !== "palatina") && (tooth.position <= 3 ? f !== "oclusal" : f !== "incisal")));
  const phases = budgetPhases(findings);
  const shown = filter === null ? phases : phases.filter((p) => p.level === filter);

  return (
    <main className="pax-console min-h-screen px-3 py-4 sm:px-6">
      <header className="mx-auto flex max-w-[1500px] items-center gap-3">
        <Link to="/clinica/avaliacao" className="pax-key" aria-label="Voltar à avaliação clínica"><ArrowLeft size={15} /></Link>
        <h1 className="pax-title text-2xl sm:text-3xl">Odontograma 3D</h1>
        <Link to="/clinica/marcacao" className="pax-key ml-auto">Marcar dentes</Link>
        <Link to="/clinica/exames" className="pax-key">Fotos e exames</Link>
      </header>

      <nav aria-label="Filtro por prioridade" className={`${presentation ? "hidden" : "grid"} mx-auto mt-4 max-w-[1500px] grid-cols-2 gap-2 sm:grid-cols-7`}>
        <button type="button" aria-pressed={filter === null} onClick={() => { setFilter(null); }} className={filter === null ? "pax-well pax-chip" : "pax-key pax-chip"}>Todos</button>
        {priorities.map((p) => (
          <button key={p.level} type="button" aria-pressed={filter === p.level} onClick={() => { setFilter(filter === p.level ? null : p.level); }} className={filter === p.level ? "pax-well pax-chip" : "pax-key pax-chip"} style={{ borderLeftColor: priorityColor[p.level] }}>
            <span className="pax-led" style={{ background: priorityColor[p.level] }} aria-hidden="true" />{p.level} · {p.label}
          </button>
        ))}
      </nav>

      <div className={`mx-auto mt-4 grid max-w-[1500px] gap-4 ${presentation ? "" : "lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_23rem]"}`}>
        <section className={`pax-panel ${archFocused || activePanel === "arch" ? "pax-panel-active" : ""}`} onPointerDownCapture={(event) => { activatePanel(event, "arch"); }} aria-labelledby="col-arcadas" tabIndex={0} onKeyDown={archKey} onFocus={() => { setArchFocused(true); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setArchFocused(false); setStructuresMenu(false); } }}>
          <div className="mb-3 grid grid-cols-3 gap-2" role="group" aria-label="Origem da arcada">
            <button type="button" aria-pressed={source === "basic"} onClick={() => { setSource("basic"); archReset(); }} className={source === "basic" ? "pax-well" : "pax-key"}>Arcada básica</button>
            <button type="button" aria-pressed={source === "patient"} onClick={() => { setSource("patient"); archReset(); }} className={source === "patient" ? "pax-well" : "pax-key"}>Minha arcada</button>
            <button type="button" aria-pressed={source === "premium"} onClick={() => { setSource("premium"); }} className={source === "premium" ? "pax-well" : "pax-key"}>Arcada premium</button>
          </div>
          {source === "premium" ? <p className="pax-well mb-3 p-2 text-xs">Serviço pago · ainda não ativado · nenhuma cobrança · exibindo o escaneamento original</p> : null}
          {realScan ? <div className="mb-3 grid grid-cols-3 gap-2" role="group" aria-label="Arcada do escaneamento">{[{ id: "both", label: "Ambas" }, { id: "upper", label: "Superior" }, { id: "lower", label: "Inferior" }].map((j) => <button key={j.id} type="button" aria-pressed={scanJaw === j.id} onClick={() => { setScanJaw(j.id); }} className={scanJaw === j.id ? "pax-well" : "pax-key"}>{j.label}</button>)}</div> : null}
          <div className="pax-head">
            <h2 id="col-arcadas" className="pax-plate">1 · Arcadas</h2>
            <button type="button" aria-pressed={open} onClick={() => { setOpen(!open); }} className={`${open ? "pax-well" : "pax-key"} pax-fixed-sm`}>{realScan ? (open ? "Separadas" : "Encaixadas") : (open ? "Boca aberta" : "Boca fechada")}</button>
            <div className="relative z-40">
              <button type="button" aria-expanded={structuresMenu} aria-controls="arch-structures" onClick={() => { setStructuresMenu(!structuresMenu); }} className={`${structuresMenu ? "pax-well" : "pax-key"} pax-fixed-sm`}>Estruturas<ChevronDown size={14} /></button>
              {structuresMenu && !realScan ? (
                <div id="arch-structures" className="pax-menu" onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setStructuresMenu(false); } }}>
                  <button type="button" aria-pressed={xray} onClick={() => { setXray(!xray); }} className={`${xray ? "pax-well" : "pax-key"} pax-fixed`}>{xray ? <Eye size={14} /> : <EyeOff size={14} />}Raízes</button>
                  <button type="button" aria-pressed={structures.gingiva} onClick={() => { setStructures({ ...structures, gingiva: !structures.gingiva }); }} className={`${structures.gingiva ? "pax-well" : "pax-key"} pax-fixed`}>{structures.gingiva ? <Eye size={14} /> : <EyeOff size={14} />}Gengiva</button>
                  <button type="button" aria-pressed={structures.bone} onClick={() => { setStructures({ ...structures, bone: !structures.bone }); }} className={`${structures.bone ? "pax-well" : "pax-key"} pax-fixed`}>{structures.bone ? <Eye size={14} /> : <EyeOff size={14} />}Osso</button>
                  <button type="button" aria-pressed={structures.sinus} onClick={() => { setStructures({ ...structures, sinus: !structures.sinus }); }} className={`${structures.sinus ? "pax-well" : "pax-key"} pax-fixed`}>{structures.sinus ? <Eye size={14} /> : <EyeOff size={14} />}Seio maxilar</button>
                  <button type="button" aria-pressed={structures.nerves} onClick={() => { setStructures({ ...structures, nerves: !structures.nerves }); }} className={`${structures.nerves ? "pax-well" : "pax-key"} pax-fixed`}>{structures.nerves ? <Eye size={14} /> : <EyeOff size={14} />}Nervos · referência</button>
                </div>
              ) : null}
            </div>
            <button type="button" disabled={realScan} aria-pressed={landmarks} onClick={() => { setLandmarks(!landmarks); setHovered(null); }} className={`${landmarks ? "pax-well" : "pax-key"} pax-fixed-sm`}><MapPin size={14} />Acidentes</button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" aria-expanded={implantMenu} aria-controls="implant-menu" onClick={() => { setImplantMenu(!implantMenu); }} className={implantMenu ? "pax-well" : "pax-key"}>Implante<ChevronDown size={14} /></button>
            <button type="button" role="switch" aria-checked={implantMode} onClick={() => { setImplantMode(!implantMode); lastClick.current = null; }} className={implantMode ? "pax-well" : "pax-key"}>{implantMode ? "Colocar implante · ligado" : "Colocar implante"}</button>
          </div>
          {implantMode ? <p className="pax-hint mt-2" aria-live="polite">Dois cliques no dente · põe · dois cliques de novo · tira</p> : null}
          {implantMenu ? <div id="implant-menu" className="pax-well mt-3 block p-3"><div className="w-full">
            <p className="pax-label">Tipo{selected === null ? "" : ` · dente ${String(selected)}`}</p>
            <div className="mt-1 grid grid-cols-2 gap-1" role="radiogroup" aria-label="Tipo de implante">
              {implantTypes.map((t) => { const fits = selected === null || fitsTooth(t.id, selected); return <button key={t.id} type="button" role="radio" aria-checked={implantType === t.id} disabled={!fits} title={t.note} onClick={() => { chooseImplant({ type: t.id }); }} className={`${implantType === t.id ? "pax-well" : "pax-key"} pax-mini justify-start`}>{t.label}</button>; })}
            </div>
            <p className="pax-label mt-3">Material</p>
            <div className="mt-1 grid grid-cols-2 gap-1" role="radiogroup" aria-label="Material do implante">
              {implantMaterials.map((m) => <button key={m.id} type="button" role="radio" aria-checked={implantMaterial === m.id} disabled={!fitsMaterial(m.id, implantType)} onClick={() => { chooseImplant({ material: m.id }); }} className={`${implantMaterial === m.id ? "pax-well" : "pax-key"} pax-mini justify-start`}><span className="pax-led" style={{ background: m.color }} aria-hidden="true" />{m.label}</button>)}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-1" role="radiogroup" aria-label="Coroa">
              <button type="button" role="radio" aria-checked={withCrown} onClick={() => { chooseImplant({ crown: true }); }} className={withCrown ? "pax-well" : "pax-key"}>Com coroa nova</button>
              <button type="button" role="radio" aria-checked={!withCrown} onClick={() => { chooseImplant({ crown: false }); }} className={withCrown ? "pax-key" : "pax-well"}>Só implante</button>
            </div>
            {withCrown ? <div className="mt-3 grid grid-cols-2 gap-1" role="radiogroup" aria-label="Vista da coroa sobre o implante">
              <button type="button" role="radio" aria-checked={!crownOpen} onClick={() => { setCrownOpen(false); }} className={crownOpen ? "pax-key" : "pax-well"}>Coroa fechada</button>
              <button type="button" role="radio" aria-checked={crownOpen} onClick={() => { setCrownOpen(true); }} className={crownOpen ? "pax-well" : "pax-key"}>Coroa vazada</button>
            </div> : null}
            <ul className="pax-hints mt-2">
              <li>{implantTypes.find((t) => t.id === implantType)?.note}</li>
              <li>Opções fora da posição ficam apagadas</li>
            </ul>
          </div></div> : null}
          {structuresMenu && realScan ? <div id="arch-structures" className="pax-well mt-3 block p-3" onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setStructuresMenu(false); } }}><ScanStructures token={access.token} selected={selected} layers={layers} surface={scanSurface} kind={kind} simulation={simulation} onSelect={(id) => { select(id); setPresentation(false); }} onLayers={setLayers} onSurface={setScanSurface} onPlan={(value) => { setKind(value); setPresentation(false); }} onSimulation={setSimulation} reports={reports} /></div> : null}
          <div data-testid="arch-stage" className={`pax-stage touch-none ${presentation ? "h-[65vh] min-h-[420px]" : "h-[420px] lg:h-[560px]"}`} onContextMenu={(e) => { e.preventDefault(); }} onPointerDown={archDown} onPointerMove={archMove} onPointerUp={() => { archDrag.current = null; }} onPointerCancel={() => { archDrag.current = null; }} aria-label="Arcada: botão direito arrasta, rodinha aproxima e setas giram">
            <ClientOnly fallback={loading}><Suspense fallback={loading}>
              {realScan ? (access.token === null ? <Link to="/clinica/exames" className="pax-key">Abrir central de exames</Link> : <ScannedArch token={access.token} yaw={archYaw} pitch={archPitch} open={open} resetKey={resetKey} reducedMotion={reducedMotion} jaw={scanJaw} surface={scanSurface} simulation={simulation} onReady={setScanReady} hidden={extracted} implants={implants} onPickTooth={select} onHoverTooth={setHover} hovered={hover} onScan={onScan} />) : <ArchScene open={open} xray={xray} selected={selected} tint={tint} dimmed={dimmed} onToggleMouth={() => { setOpen(!open); }} onSelect={select} reducedMotion={reducedMotion} yaw={archYaw} pitch={archPitch} resetKey={resetKey} structures={structures} landmarks={landmarks} onHoverLandmark={setHovered} extracted={extracted} implants={implants} crownOpen={crownOpen} />}
            </Suspense></ClientOnly>
            {realScan && access.token !== null && scanReady ? <ArchPaint token={access.token} pose={{ yaw: archYaw, pitch: archPitch, jaw: scanJaw }} missing={extracted} toothColor={simulation.toothColor} onToothColor={(color) => { setSimulation({ ...simulation, toothColor: color }); }} onPose={(p) => { setArchYaw(p.yaw); setArchPitch(p.pitch); setScanJaw(p.jaw); setResetKey((k) => k + 1); }} /> : null}
          </div>
          {realScan ? <p role="status" className="pax-hint mt-2">{scanReady ? (simulation.enabled ? `Arcada reconstruída · ${String(Object.values(scans).reduce((a, sc) => a + sc.bodies.size, 0))} dentes sólidos${simulation.pulp ? " · raiz e polpa" : simulation.roots ? " · raízes" : ""}` : "Escaneamento original") : "Selecione um escaneamento recebido na central"}</p> : null}
          {realScan ? <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Vistas do escaneamento">
            <button type="button" className="pax-key" onClick={() => { archReset(); }}>Vista frontal</button>
            <button type="button" className="pax-key" onClick={() => { setArchYaw(0); setArchPitch(80); setResetKey((k) => k + 1); }}>Vista oclusal</button>
            <button type="button" className="pax-key" onClick={() => { setArchYaw(90); setArchPitch(0); setResetKey((k) => k + 1); }}>Vista lateral</button>
            <button type="button" className="pax-key" aria-label="Girar arcada à esquerda" onClick={() => { setArchYaw((v) => v - 15); }}>← 15°</button>
            <Link to="/clinica/exames" className="pax-key">STL para impressão</Link>
            <button type="button" className="pax-key" aria-label="Girar arcada à direita" onClick={() => { setArchYaw((v) => v + 15); }}>15° →</button>
          </div> : null}
          <button type="button" aria-pressed={presentation} className="pax-key mt-3 w-full" onClick={() => { setPresentation(!presentation); }}>{presentation ? "Sair da apresentação" : "Modo apresentação"}</button>
          <div className="mt-3 grid gap-2">
            <p className="pax-well pax-readout min-w-0 truncate" aria-live="polite">{hovered ?? (landmarks ? "Passe o mouse sobre um ponto" : `Giro ${Math.round(normalizeAngle(archYaw))}° · Inclinação ${Math.round(normalizeAngle(archPitch))}°`)}</p>
            <p className="pax-hint">Botão direito + arrastar · gira e inclina · rodinha aproxima · setas giram</p>
            <button type="button" onClick={archReset} className="pax-key w-full"><RotateCcw size={14} />Centralizar</button>
          </div>
        </section>

        <section className={`pax-panel ${presentation ? "hidden" : ""} ${activePanel === "tooth" ? "pax-panel-active" : ""}`} aria-labelledby="col-dente" tabIndex={0} onKeyDown={toothKey} onPointerDownCapture={(event) => { activatePanel(event, "tooth"); }}>
          <div className="pax-head">
            <h2 id="col-dente" className="pax-plate">{realScan && !realFound ? "2 · Dente de referência" : "2 · Identificação isolada do dente"}</h2>
            <span className="pax-well pax-num">{tooth === null ? "—" : tooth.id}</span>
            <div className="ml-auto flex gap-1" role="group" aria-label="Passo das setas">
              {steps.map((s) => <button key={s} type="button" aria-pressed={step === s} onClick={() => { setStep(s); }} className={step === s ? "pax-well pax-mini" : "pax-key pax-mini"}>{s}°</button>)}
            </div>
          </div>
          {realScan ? <p className="pax-hint mt-3">{realFound ? `Coroa do escaneamento · raiz ${realJaw.bodies.get(shownId)?.solid.rootModel ?? ""} encaixada` : "Atlas de referência"}</p> : null}
          <div ref={toothStage} data-testid="tooth-stage" className="pax-stage h-[360px] touch-none lg:h-[460px]" onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onContextMenu={(e) => { e.preventDefault(); }} role="img" aria-label={tooth === null ? "Nenhum dente selecionado" : `${tooth.name}, mostrando ${region?.label ?? ""}`}>
            {tooth === null ? <span className="pax-hint">{realScan ? "Passe o mouse ou clique num dente" : "Escolha um dente na arcada"}</span> : (
              <ClientOnly fallback={loading}><Suspense fallback={loading}>{realScan && realFound ? <RealToothViewer scan={realJaw} tooth={tooth.id} yaw={yaw} pitch={pitch} zoom={toothZoom} layers={layers} crownOpen={crownOpen && implants[tooth.id] !== undefined} reducedMotion={reducedMotion} token={access.token} implant={implants[tooth.id]} /> : <ToothViewer tooth={tooth} yaw={yaw} pitch={pitch} zoom={toothZoom} layers={layers} crownOpen={crownOpen && implants[tooth.id] !== undefined} reducedMotion={reducedMotion} implant={implants[tooth.id]} />}</Suspense></ClientOnly>
            )}
          </div>
          <dl className="pax-grid">
            <dt>Giro</dt><dd className="pax-well pax-num">{normalizeAngle(yaw)}°</dd>
            <dt>Inclinação</dt><dd className="pax-well pax-num">{pitch}°</dd>
            <dt>Voltada</dt><dd className="pax-well">{region?.label ?? "—"}</dd>
          </dl>
          <ul className="pax-hints">
            <li>Botão direito + arrastar · gira e inclina</li>
            <li>Rodinha · aproxima e afasta</li>
            <li>Setas · giram o painel selecionado</li>
          </ul>
          <button type="button" className="pax-key pax-fixed mt-2" onClick={() => { setYaw(0); setPitch(0); setToothZoom(1); }} disabled={tooth === null}><RotateCcw size={14} />Frente</button>
          <button type="button" aria-pressed={layers} className={`${layers ? "pax-well" : "pax-key"} pax-fixed mt-2 ml-2`} onClick={() => { setLayers(!layers); }} disabled={tooth === null}>{layers ? <Eye size={14} /> : <EyeOff size={14} />}Polpa e canais</button>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" disabled={selected === null} aria-pressed={selected !== null && extracted.includes(selected)} onClick={() => { if (selected !== null) { setExtracted((all) => (all.includes(selected) ? all.filter((t) => t !== selected) : [...all, selected])); if (extracted.includes(selected)) { removeImplant(selected); } } }} className={selected !== null && extracted.includes(selected) ? "pax-well" : "pax-key"}>{selected !== null && extracted.includes(selected) ? "Recolocar dente" : "Manter fora"}</button>
            <button type="button" disabled={selected === null} onClick={() => { if (selected !== null) { if (implants[selected] === undefined) { placeImplant(selected); } else { removeImplant(selected); } } }} className={selected !== null && implants[selected] !== undefined ? "pax-well" : "pax-key"}>{selected !== null && implants[selected] !== undefined ? "Tirar implante" : "Pôr implante"}</button>
          </div>
          <p className="pax-hint mt-2" aria-live="polite">{extracted.length === 0 ? "Nenhum dente fora" : `Fora: ${extracted.join(" · ")}`}{Object.keys(implants).length > 0 ? ` · Implantes: ${Object.keys(implants).join(" · ")}` : ""}</p>
        </section>

        <section className={`pax-panel ${presentation ? "hidden" : ""}`} aria-labelledby="col-ficha">
          <h2 id="col-ficha" className="pax-plate">3 · Ficha do dente</h2>
          <h3 className="pax-label mt-3">Avaliação</h3>
          <div className="mt-1 grid grid-cols-3 gap-1" role="radiogroup" aria-label="Data da avaliação">
            {visits.map((v) => <button key={v} type="button" role="radio" aria-checked={visit === v} onClick={() => { setVisit(v); }} className={`${visit === v ? "pax-well" : "pax-key"} pax-mini`}>{v.split("-").toReversed().join("/")} · {String((dated[v] ?? []).length)}</button>)}
            <button type="button" disabled={visits.includes(today)} onClick={newVisit} className="pax-key pax-mini">Avaliação de hoje</button>
          </div>
          {visits.length > 1 && selected !== null ? <ul className="pax-hints mt-1">{visits.map((v) => <li key={v}>{v.split("-").toReversed().join("/")} · {visitSummary(dated[v] ?? [], selected)}</li>)}</ul> : null}
          {realScan ? <p className="pax-hint mt-3">{realFound ? "Dente identificado no seu escaneamento" : "Clique em um dente da arcada"}</p> : null}
          <p className="pax-name mt-3">{tooth?.name ?? "Nenhum dente"}</p>
          <h3 className="pax-label mt-3">Anatomia em vista</h3>
          <ul className="pax-list">{(region?.details ?? ["—"]).map((d) => <li key={d}>{d}</li>)}</ul>

          <h3 className="pax-label mt-4">Face</h3>
          <div className="grid grid-cols-4 gap-1">
            {faceOptions.map((f) => (
              <button key={f} type="button" disabled={tooth === null} aria-pressed={face === f} onClick={() => { setFaceChoice(f); }} className={face === f ? "pax-well pax-mini" : "pax-key pax-mini"}>{f}</button>
            ))}
          </div>

          <h3 className="pax-label mt-4">Achado</h3>
          <div className="grid grid-cols-2 gap-1">
            {findingKinds.map((k) => (
              <button key={k.id} type="button" disabled={tooth === null} aria-pressed={findings.some((f) => f.tooth === selected && f.kind === k.id && f.face === face)} onClick={() => { toggleFinding(k.id); }} className={`${findings.some((f) => f.tooth === selected && f.kind === k.id && f.face === face) ? "pax-well" : "pax-key"} pax-mini justify-start`} style={{ borderLeftColor: priorityColor[k.priority] }}>
                <span className="pax-led" style={{ background: priorityColor[k.priority] }} aria-hidden="true" />{k.label}
              </button>
            ))}
          </div>
          <label htmlFor="odonto-nota" className="pax-label mt-4 block">Anotação · opcional, antes de apertar o achado</label>
          <textarea id="odonto-nota" value={note} disabled={tooth === null} onChange={(e) => { setNote(e.target.value); }} rows={2} className="pax-field mt-1 w-full" />

          <h3 className="pax-label mt-4">Marcações</h3>
          <ul className="space-y-1">
            {toothFindings.length === 0 ? <li className="pax-hint">Nenhuma</li> : toothFindings.map(({ f, index }) => {
              const p = priorityOf(f.kind) ?? 6;
              return (
                <li key={index} className="pax-row" style={{ borderLeftColor: priorityColor[p] }}>
                  <span className="min-w-0 truncate">{f.face} · {findingKinds.find((k) => k.id === f.kind)?.label}{f.note === "" ? "" : ` · ${f.note}`}</span>
                  <button type="button" className="pax-key pax-mini" onClick={() => { remove(index); }}>Remover</button>
                  <button type="button" className={`pax-key pax-mini pax-danger ${confirming === index ? "" : "invisible"}`} onClick={() => { remove(index); }}>Confirmar</button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className={`pax-panel mx-auto mt-4 max-w-[1500px] ${presentation ? "hidden" : ""}`} aria-labelledby="orcamento">
        <h2 id="orcamento" className="pax-plate">Orçamento por prioridade</h2>
        {shown.length === 0 ? <p className="pax-hint mt-3">Marque achados nos dentes para montar as fases</p> : (
          <ol className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((phase) => (
              <li key={phase.level} className="pax-well pax-phase" style={{ borderLeft: `4px solid ${priorityColor[phase.level]}` }}>
                <p className="pax-label">Fase {phase.level} · {phase.label}</p>
                <ul className="mt-1 space-y-0.5 text-xs">
                  {phase.items.map((f, i) => <li key={`${f.tooth}-${f.kind}-${String(i)}`}>Dente <span className="pax-num">{f.tooth}</span> · {f.face} · {findingKinds.find((k) => k.id === f.kind)?.label}</li>)}
                </ul>
              </li>
            ))}
          </ol>
        )}
        <ul className="pax-hints mt-3">
          <li>Marcações ficam só nesta tela</li>
          <li>Salvar no prontuário · aguardando PaxMed</li>
          <li>Anatomia: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan · processamento Dental Scope</li>
          <li>Nervos de referência: Z-Anatomy, CC BY-SA 4.0 · ajuste Dental Scope</li>
        </ul>
      </section>
    </main>
  );
}
```

### `src/components/odontogram/ArchScene.tsx`

```tsx
import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF } from "@react-three/drei";
import { Box3, Color, Group, MathUtils, Quaternion, Vector3 } from "three";
import type { MeshPhysicalMaterial, Object3D } from "three";
import { coreModelUrl, extractionOf, toothSite } from "./anatomy-assets";
import { implantGingivaXray, implantXray } from "@/lib/implant-placement";
import { crownSize } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";
import { Implant3D } from "./Implant3D";
import { bone, enamel, gingiva, isMesh, makeSeeThrough } from "./anatomy-materials";
import { AnatomicTooth } from "./AnatomicTooth";
import { ArchNerves } from "./ArchNerves";
import { ImplantCrown } from "./ImplantCrown";
import { Finish, StudioLights } from "./scene-parts";

export type ArchProps = {
  open: boolean;
  xray: boolean;
  selected: number | null;
  tint: (tooth: number) => string | null;
  dimmed: (tooth: number) => boolean;
  onToggleMouth: () => void;
  onSelect: (tooth: number | null) => void;
  reducedMotion: boolean;
  /** Giro do modelo em graus: yaw horizontal, pitch vertical. */
  yaw: number;
  pitch: number;
  resetKey: number;
  structures: Structures;
  landmarks: boolean;
  onHoverLandmark: (name: string | null) => void;
  /** Dentes retirados: o alvéolo fica vazio mesmo com a boca fechada. */
  extracted: ReadonlyArray<number>;
  implants: Readonly<Record<number, PlacedImplant>>;
  crownOpen: boolean;
};

export type Structures = { gingiva: boolean; bone: boolean; sinus: boolean; nerves: boolean };

type Landmark = { name: string; jaw: "upper" | "lower"; at: Vector3 };

type Rig = {
  upper: Group;
  lower: Group;
  hinge: Vector3;
  teeth: Map<number, { node: Object3D; material: MeshPhysicalMaterial; rest: Vector3; cervical: Vector3; axis: Vector3; unitsPerMm: number }>;
  tissue: Array<{ material: MeshPhysicalMaterial; jaw: "upper" | "lower"; kind: "gingiva" | "bone" }>;
  gingiva: Array<Object3D>;
  bone: Array<Object3D>;
  sinus: Array<Object3D>;
  landmarks: Array<Landmark>;
};

// Vértice extremo de um nó, em coordenadas do modelo, segundo uma pontuação.
function extreme(node: Object3D | undefined, score: (v: Vector3) => number): Vector3 | null {
  if (node === undefined) { return null; }
  let best: Vector3 | null = null;
  let bestScore = -Infinity;
  const v = new Vector3();
  node.traverse((child) => {
    if (!isMesh(child)) { return; }
    const pos = child.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i += 3) {
      v.fromBufferAttribute(pos, i).applyMatrix4(child.matrixWorld);
      const value = score(v);
      if (value > bestScore) { bestScore = value; best = v.clone(); }
    }
  });
  return best;
}

function findLandmarks(byName: Map<string, Object3D>, mid: number): Array<Landmark> {
  const list: Array<Landmark> = [];
  const add = (name: string, jaw: Landmark["jaw"], at: Vector3 | null): void => { if (at !== null) { list.push({ name, jaw, at }); } };
  const body = byName.get("mandible-body");
  for (const [side, sign] of [["direito", -1], ["esquerdo", 1]] as const) {
    const lateral = (v: Vector3): boolean => (v.x - mid) * sign > 0;
    add(`Côndilo da mandíbula ${side}`, "lower", extreme(byName.get(`mandibular-condyle-${sign < 0 ? "right" : "left"}`), (v) => v.y));
    add(`Ângulo da mandíbula (gônio) ${side}`, "lower", extreme(body, (v) => (lateral(v) ? -v.y - v.z : -Infinity)));
    add(`Processo coronoide ${side}`, "lower", extreme(body, (v) => (lateral(v) ? v.y : -Infinity)));
    add(`Túber da maxila ${side}`, "upper", extreme(byName.get(`maxillary-alveolar-process-${sign < 0 ? "right" : "left"}`), (v) => -v.z));
  }
  add("Mento (sínfise mandibular)", "lower", extreme(body, (v) => v.z - v.y * 0.6 - Math.abs(v.x - mid) * 3));
  add("Espinha nasal anterior", "upper", extreme(byName.get("maxilla-right"), (v) => v.z + v.y * 0.4 - Math.abs(v.x - mid) * 3));
  return list;
}

function toothIdOf(object: Object3D | null): number | null {
  let node: Object3D | null = object;
  while (node !== null) {
    const match = /^tooth-(\d\d)$/u.exec(node.name);
    if (match !== null) { return Number(match[1]); }
    node = node.parent;
  }
  return null;
}

function buildRig(scene: Object3D): Rig {
  const root = scene.clone(true);
  root.updateMatrixWorld(true);
  const upper = new Group();
  const lower = new Group();
  const teeth: Rig["teeth"] = new Map();
  const tissue: Rig["tissue"] = [];
  const dentition = new Box3();
  const tops = [...root.children];
  const byName = new Map(tops.map((n) => [n.name, n]));
  const gingivaNodes: Array<Object3D> = [];
  const boneNodes: Array<Object3D> = [];
  const sinusNodes: Array<Object3D> = [];
  for (const node of tops) {
    const name = node.name;
    const id = toothIdOf(node);
    const isLower = name.startsWith("mandib") || name === "gingiva-lower" || (id !== null && id >= 30);
    if (id !== null) { dentition.expandByObject(node); }
    let material: MeshPhysicalMaterial;
    if (id === null) { (name.startsWith("gingiva") ? gingivaNodes : name.startsWith("maxillary-sinus") ? sinusNodes : boneNodes).push(node); }
    if (id !== null) { material = enamel(false); } else if (name.startsWith("gingiva")) { material = gingiva(); tissue.push({ material, jaw: isLower ? "lower" : "upper", kind: "gingiva" }); } else { material = bone(); tissue.push({ material, jaw: isLower ? "lower" : "upper", kind: "bone" }); }
    node.traverse((child) => { if (isMesh(child)) { child.material = material; } });
    (isLower ? lower : upper).add(node);
    if (id !== null) {
      const site = toothSite(id);
      const axis = site?.axis ?? new Vector3(0, 1, 0);
      const tip = extreme(node, (v) => v.dot(axis));
      const apex = extreme(node, (v) => -v.dot(axis));
      const unitsPerMm = tip !== null && apex !== null && site !== null
        ? tip.clone().sub(apex).dot(axis) / (site.rootMm + crownSize(id).height)
        : site?.unitsPerMm ?? 1;
      const cervical = apex !== null && site !== null
        ? apex.clone().addScaledVector(axis, site.rootMm * unitsPerMm)
        : site?.origin.clone() ?? new Vector3();
      teeth.set(id, { node, material, rest: node.position.clone(), cervical, axis, unitsPerMm });
    }
  }
  // Dobradiça no plano oclusal atrás dos molares: as arcadas abrem como um livro.
  const center = dentition.getCenter(new Vector3());
  const hinge = new Vector3(center.x, center.y, dentition.min.z);
  const landmarks = findLandmarks(byName, center.x);
  for (const l of landmarks) { l.at.sub(hinge); }
  for (const g of [upper, lower]) {
    const offset = new Group();
    offset.position.copy(hinge).negate();
    offset.add(...g.children);
    g.add(offset);
    g.position.copy(hinge);
  }
  return { upper, lower, hinge, teeth, tissue, gingiva: gingivaNodes, bone: boneNodes, sinus: sinusNodes, landmarks };
}

function Jaws(props: ArchProps): ReactNode {
  const gltf = useGLTF(coreModelUrl);
  const rig = useMemo(() => buildRig(gltf.scene), [gltf]);
  const anim = useRef(0);

  useEffect(() => {
    for (const [id, entry] of rig.teeth) {
      const tint = props.tint(id);
      entry.material.color = new Color(props.dimmed(id) ? "#77767c" : "#f7f3ea");
      entry.material.emissive = new Color(tint ?? "#000000");
      entry.material.emissiveIntensity = tint === null ? 0 : 0.45;
      entry.node.visible = props.implants[id] === undefined && props.selected !== id && !props.extracted.includes(id);
    }
  });
  useEffect(() => {
    for (const entry of rig.tissue) {
      const transparent = entry.kind === "bone" ? implantXray(props.implants, entry.jaw, props.xray) : implantGingivaXray(props.xray);
      makeSeeThrough(entry.material, transparent, entry.kind === "bone" ? 0.18 : 0.32);
    }
  }, [rig, props.xray, props.implants]);

  useEffect(() => {
    for (const n of rig.gingiva) { n.visible = props.structures.gingiva && !props.structures.nerves; }
    for (const n of rig.bone) { n.visible = props.structures.bone && !props.structures.nerves; }
    for (const n of rig.sinus) { n.visible = props.structures.sinus; }
  }, [rig, props.structures]);

  useFrame((_, delta) => {
    const target = props.open ? 1 : 0;
    anim.current = props.reducedMotion ? target : MathUtils.damp(anim.current, target, 3.5, delta);
    rig.upper.rotation.x = -1.32 * anim.current;
    rig.lower.rotation.x = 1.32 * anim.current;
    rig.upper.position.y = rig.hinge.y + 0.5 * anim.current;
    rig.lower.position.y = rig.hinge.y - 0.5 * anim.current;
  });

  const click = (event: ThreeEvent<MouseEvent>): void => {
    event.stopPropagation();
    const toothHit = event.intersections.find((intersection) => toothIdOf(intersection.object) !== null);
    const id = toothHit === undefined ? null : toothIdOf(toothHit.object);
    if (id === null) { props.onToggleMouth(); return; }
    props.onSelect(id);
  };
  return (
    <group position={[-rig.hinge.x, -rig.hinge.y, -rig.hinge.z]} onClick={click} onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = toothIdOf(e.object) === null ? "" : "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      <primitive object={rig.upper}>{props.landmarks ? <Markers rig={rig} jaw="upper" onHover={props.onHoverLandmark} /> : null}<Implants rig={rig} upper implants={props.implants} extracted={props.extracted} crownOpen={props.crownOpen} />{props.structures.nerves ? <group position={[-rig.hinge.x, -rig.hinge.y, -rig.hinge.z]}><ArchNerves upper /></group> : null}</primitive>
      <primitive object={rig.lower}>{props.landmarks ? <Markers rig={rig} jaw="lower" onHover={props.onHoverLandmark} /> : null}<Implants rig={rig} upper={false} implants={props.implants} extracted={props.extracted} crownOpen={props.crownOpen} />{props.structures.nerves ? <group position={[-rig.hinge.x, -rig.hinge.y, -rig.hinge.z]}><ArchNerves upper={false} /></group> : null}</primitive>
    </group>
  );
}

const UP = new Vector3(0, 1, 0);

function Implants({ rig, upper, implants, extracted, crownOpen }: { rig: Rig; upper: boolean; implants: Readonly<Record<number, PlacedImplant>>; extracted: ReadonlyArray<number>; crownOpen: boolean }): ReactNode {
  return Object.entries(implants).map(([key, implant]) => {
    const id = Number(key);
    if ((id < 30) !== upper) { return null; }
    const site = toothSite(id);
    const entry = rig.teeth.get(id);
    if (site === null || entry === undefined) { return null; }
    const cervical = entry.cervical.clone().sub(rig.hinge);
    const turn = new Quaternion().setFromUnitVectors(UP, entry.axis);
    const side = site.origin.x > rig.hinge.x ? 1 : -1;
    return <group key={id}>
      {implant.crown && !extracted.includes(id) ? <group position={[-rig.hinge.x, -rig.hinge.y, -rig.hinge.z]}><ImplantCrown id={id} open={crownOpen} /></group> : null}
      <group name={`tooth-${String(id)}`} position={cervical} quaternion={turn} scale={entry.unitsPerMm}><Implant3D implant={implant} tooth={id} side={side} /></group>
    </group>;
  });
}

function Markers({ rig, jaw, onHover }: { rig: Rig; jaw: Landmark["jaw"]; onHover: (name: string | null) => void }): ReactNode {
  return rig.landmarks.map((l, index) => (l.jaw === jaw ? (
    <Html key={l.name} position={l.at} center zIndexRange={[20, 0]}>
      <button type="button" aria-label={l.name} className="pax-landmark" onPointerEnter={() => { onHover(l.name); }} onPointerLeave={() => { onHover(null); }} onFocus={() => { onHover(l.name); }} onBlur={() => { onHover(null); }}>{index + 1}</button>
    </Html>
  ) : null));
}

// A pose acompanha imediatamente o mouse ou a seta, sem velocidade residual.
function Turntable({ yaw, pitch, children }: { yaw: number; pitch: number; children: ReactNode }): ReactNode {
  return <group rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}>{children}</group>;
}

function Lifted({ id, onClose, reducedMotion }: { id: number; onClose: () => void; reducedMotion: boolean }): ReactNode {
  const group = useRef<Group>(null);
  const lift = extractionOf(id);
  useFrame((_, delta) => {
    const g = group.current;
    if (g === null) { return; }
    g.scale.setScalar(reducedMotion ? 1 : MathUtils.damp(g.scale.x, 1, 4, delta));
  });
  return (
    <group position={[4.6, 4.4 + lift.distance * 0.1, 2]}>
      <group ref={group} scale={0.01} onClick={(e) => { e.stopPropagation(); onClose(); }}>
        <AnatomicTooth id={id} layers={false} scale={1.1} />
      </group>
    </group>
  );
}

export default function ArchScene(props: ArchProps): ReactNode {
  return (
    <Canvas camera={{ position: [0, 1, 26], fov: 34 }} dpr={[1, 2]} gl={{ antialias: false, alpha: true }} onContextMenu={(e) => { e.preventDefault(); }}>
      <StudioLights />
      <Suspense fallback={null}>
        <Turntable yaw={props.yaw} pitch={props.pitch}><group position={[0, -1.2, -3]}><Jaws {...props} /></group></Turntable>
        {props.selected === null || props.implants[props.selected] !== undefined ? null : <Lifted key={props.selected} id={props.selected} onClose={() => { props.onSelect(null); }} reducedMotion={props.reducedMotion} />}
      </Suspense>
      <OrbitControls key={props.resetKey} enablePan={false} enableRotate={false} enableDamping={false} minDistance={10} maxDistance={45} zoomSpeed={0.8} />
      <Finish />
    </Canvas>
  );
}
```

### `src/components/odontogram/ScannedArch.tsx`

```tsx
import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MathUtils, Quaternion, SRGBColorSpace, Vector3 } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { GINGIVA, UNMARKED, faceCentroids, labelColor, paintFaces } from "@/lib/scan-marking";
import type { MarkJaw, MarkStore } from "@/lib/scan-marking";
import { toothSegmentation } from "@/lib/scan-simulation";
import type { SimJaw, Simulation, ToothSegmentation } from "@/lib/scan-simulation";
import type { PlacedImplant } from "@/lib/implants";
import { implantXray } from "@/lib/implant-placement";
import { extractArchCrownPositions } from "@/lib/scan-crown";
import { Implant3D } from "./Implant3D";
import { SolidTooth, toBodies, useDisposeBodies } from "./real-tooth";
import type { JawScan, ToothBody } from "./real-tooth";
import { reconstructArch } from "@/lib/tooth-reconstruction";
import type { Group, Mesh } from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { scanPair, validBinaryStl } from "@/lib/exam-catalog";
import { StudioLights, Finish } from "./scene-parts";

export type Marking = { store: MarkStore; label: number; radius: number; version: number; onPaint: () => void };
type Props = { marking?: Marking; token: string; yaw: number; pitch: number; open: boolean; resetKey: number; reducedMotion: boolean; jaw: string; surface: string; simulation?: Simulation | undefined; onReady: (ready: boolean) => void; hidden?: ReadonlyArray<number>; implants?: Readonly<Record<number, PlacedImplant>>; onPickTooth?: (tooth: number) => void; onHoverTooth?: (tooth: number | null) => void; hovered?: number | null; onScan?: (scan: JawScan) => void };
type ScanGeometry = { upper: BufferGeometry | null; lower: BufferGeometry | null; center: Vector3; scale: number };

function ScanMesh({ geometry, jaw, surface, marking, simulation, seg, hidden, xray, onPick }: { geometry: BufferGeometry | null; jaw: MarkJaw; surface: string; marking: Marking | undefined; simulation: Simulation | undefined; seg: ToothSegmentation | null; hidden: ReadonlyArray<number>; xray: boolean; onPick: ((tooth: number) => void) | undefined }): ReactNode {
  const kept = useRef<Uint32Array | null>(null);
  const ref = useRef<Mesh>(null);
  const colorRef = useRef<Float32BufferAttribute | null>(null);
  const centroids = useMemo(() => geometry === null ? null : faceCentroids(geometry.getAttribute("position").array), [geometry]);
  const tint = (labels: Uint8Array, colors: Float32BufferAttribute, faces: Iterable<number>): void => {
    const base = new Color(surface);
    const c = new Color();
    for (const f of faces) {
      const rgb = labelColor(labels[f] ?? 0);
      if (rgb === null) { c.copy(base); } else { c.setRGB(rgb[0], rgb[1], rgb[2], SRGBColorSpace); }
      for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
    }
    colors.needsUpdate = true;
  };
  const labelsFor = (): Uint8Array | null => {
    if (geometry === null || marking === undefined) { return null; }
    const faces = geometry.getAttribute("position").count / 3;
    const existing = marking.store[jaw];
    if (existing?.length === faces) { return existing; }
    const fresh = new Uint8Array(faces);
    marking.store[jaw] = fresh;
    return fresh;
  };
  useEffect(() => {
    if (geometry === null || centroids === null) { return; }
    const faces = centroids.length / 3;
    const colors = new Float32BufferAttribute(new Float32Array(faces * 9), 3);
    geometry.setAttribute("color", colors);
    colorRef.current = colors;
    const c = new Color();
    if (marking !== undefined) {
      const labels = labelsFor();
      if (labels !== null) { tint(labels, colors, labels.keys()); }
      return;
    }
    if (simulation !== undefined && simulation.enabled) {
      const labels = seg?.labels ?? new Uint8Array(faces);
      const gum = new Color(simulation.gumColor);
      const tooth = new Color(simulation.toothColor);
      for (let f = 0; f < faces; f++) {
        c.copy((labels[f] ?? UNMARKED) === GINGIVA ? gum : tooth);
        for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
      }
      colors.needsUpdate = true;
      return;
    }
    const base = new Color(surface);
    for (let f = 0; f < faces; f++) {
      c.copy(base);
      for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
    }
    colors.needsUpdate = true;
  }, [geometry, surface, marking?.version, simulation?.enabled, simulation?.gumLine, simulation?.gumColor, simulation?.toothColor, centroids, jaw, seg]);
  const hiddenKey = hidden.join(",");
  useEffect(() => {
    if (geometry === null || marking !== undefined) { return; }
    if (seg === null || hidden.length === 0) { geometry.setIndex(null); kept.current = null; return; }
    const faces: Array<number> = [];
    for (let f = 0; f < seg.faceTooth.length; f++) { if (!hidden.includes(seg.faceTooth[f] ?? 0)) { faces.push(f); } }
    const index = new Uint32Array(faces.length * 3);
    faces.forEach((f, i) => { index[i * 3] = f * 3; index[i * 3 + 1] = f * 3 + 1; index[i * 3 + 2] = f * 3 + 2; });
    geometry.setIndex(new BufferAttribute(index, 1));
    kept.current = Uint32Array.from(faces);
  }, [geometry, seg, hiddenKey, marking]);
  if (geometry === null) { return null; }
  const paint = (event: ThreeEvent<PointerEvent>): void => {
    const labels = labelsFor();
    if (marking === undefined || labels === null || centroids === null || ref.current === null || event.buttons !== 1) { return; }
    event.stopPropagation();
    const local = ref.current.worldToLocal(event.point.clone());
    const changed = paintFaces(centroids, labels, [local.x, local.y, local.z], marking.radius, marking.label);
    const colors = colorRef.current;
    if (changed.length > 0 && colors !== null) { tint(labels, colors, changed); marking.onPaint(); }
  };
  const painting = marking !== undefined;
  const colored = painting || (simulation !== undefined && simulation.enabled);
  const pick = (event: ThreeEvent<MouseEvent>): void => {
    const hit = event.faceIndex;
    if (onPick === undefined || seg === null || event.delta > 6 || hit === undefined || hit === null) { return; }
    const face = kept.current === null ? hit : kept.current[hit];
    const tooth = face === undefined ? 0 : seg.faceTooth[face] ?? 0;
    if (tooth > 0) { event.stopPropagation(); onPick(tooth); }
  };
  return <mesh ref={ref} geometry={geometry} {...(painting ? { onPointerDown: paint, onPointerMove: paint } : { onClick: pick })}><meshPhysicalMaterial key={`${colored ? "colored" : "plain"}-${xray ? "xray" : "solid"}`} vertexColors={colored} color={colored ? "#ffffff" : surface} transparent={xray} opacity={xray ? 0.38 : 1} depthWrite={!xray} roughness={0.46} metalness={0} clearcoat={0.12} clearcoatRoughness={0.32} side={DoubleSide} /></mesh>;
}

const UP = new Vector3(0, 1, 0);

// Opaque original crown over the transparent jaw, preserving every scanned triangle.
function OriginalImplantCrown({ geometry, seg, tooth, color, onPick }: { geometry: BufferGeometry; seg: ToothSegmentation; tooth: number; color: string; onPick: ((tooth: number) => void) | undefined }): ReactNode {
  const crown = useMemo(() => {
    const positions = extractArchCrownPositions(geometry.getAttribute("position").array, seg.faceTooth, tooth);
    if (positions === null) { return null; }
    const result = new BufferGeometry();
    result.setAttribute("position", new BufferAttribute(positions, 3));
    result.computeVertexNormals();
    return result;
  }, [geometry, seg, tooth]);
  useEffect(() => () => { crown?.dispose(); }, [crown]);
  if (crown === null) { return null; }
  const pick = (event: ThreeEvent<MouseEvent>): void => {
    if (onPick === undefined || event.delta > 6) { return; }
    event.stopPropagation();
    onPick(tooth);
  };
  return <mesh name={`implant-crown-${String(tooth)}`} geometry={crown} onClick={pick}><meshPhysicalMaterial color={color} roughness={0.2} clearcoat={0.8} clearcoatRoughness={0.14} depthWrite /></mesh>;
}

function JawContent({ geometry, jaw, props }: { geometry: BufferGeometry | null; jaw: SimJaw; props: Props }): ReactNode {
  const sim = props.simulation;
  const gumLine = sim?.gumLine ?? 0.45;
  const seg = useMemo(() => {
    if (geometry === null || props.marking !== undefined) { return null; }
    return toothSegmentation(faceCentroids(geometry.getAttribute("position").array), geometry.getAttribute("normal").array, jaw, gumLine);
  }, [geometry, jaw, gumLine, props.marking]);
  const bodies = useMemo(() => {
    if (geometry === null || seg === null) { return new Map<number, ToothBody>(); }
    return toBodies(reconstructArch(geometry.getAttribute("position").array, seg.faceTooth, seg.sites, jaw === "upper"));
  }, [geometry, seg, jaw]);
  useDisposeBodies(bodies);
  const { onScan } = props;
  useEffect(() => { if (geometry !== null && seg !== null && onScan !== undefined) { onScan({ jaw, geometry, seg, bodies }); } }, [geometry, seg, jaw, onScan, bodies]);
  const implants = props.implants ?? {};
  const out = props.hidden ?? [];
  const implantIds = Object.keys(implants).map(Number);
  const rebuilt = sim !== undefined && sim.enabled && seg !== null;
  const hiddenFaces = rebuilt ? seg.sites.map((s) => s.tooth) : [...new Set([...out, ...implantIds])];
  const down = new Vector3(0, 0, jaw === "upper" ? -1 : 1);
  return <>
    <ScanMesh geometry={geometry} jaw={jaw} surface={props.surface} marking={props.marking} simulation={sim} seg={seg} hidden={hiddenFaces} xray={implantXray(implants, jaw, rebuilt && sim.roots)} onPick={props.onPickTooth} />
    {rebuilt ? [...bodies.values()].flatMap((b) => out.includes(b.solid.tooth) || implants[b.solid.tooth] !== undefined ? [] : [<SolidTooth key={b.solid.tooth} body={b} color={sim.toothColor} root={sim.roots} pulp={sim.pulp} highlight={props.hovered === b.solid.tooth} {...(props.onPickTooth === undefined ? {} : { onPick: props.onPickTooth })} {...(props.onHoverTooth === undefined ? {} : { onHover: props.onHoverTooth })} />]) : null}
    {seg === null || geometry === null ? null : seg.sites.map((site) => {
      const implant = implants[site.tooth];
      if (implant === undefined) { return null; }
      return <group key={site.tooth}>
        {implant.crown ? <OriginalImplantCrown geometry={geometry} seg={seg} tooth={site.tooth} color={sim?.toothColor ?? props.surface} onPick={props.onPickTooth} /> : null}
        <group position={site.position} quaternion={new Quaternion().setFromUnitVectors(UP, down)}><Implant3D implant={implant} tooth={site.tooth} side={Math.cos(site.theta) > 0 ? 1 : -1} /></group>
      </group>;
    })}
  </>;
}

function Meshes({ geometries, props }: { geometries: ScanGeometry; props: Props }): ReactNode {
  const turn = useRef<Group>(null);
  const top = useRef<Group>(null);
  const bottom = useRef<Group>(null);
  useEffect(() => { props.onReady(true); return () => { props.onReady(false); }; }, [props.onReady]);
  useFrame((state, delta) => {
    if (turn.current !== null) {
      turn.current.rotation.y = MathUtils.degToRad(props.yaw);
      turn.current.rotation.x = MathUtils.degToRad(props.pitch);
    }
    if (turn.current !== null) { state.gl.domElement.dataset["scanYaw"] = String(Math.round(MathUtils.radToDeg(turn.current.rotation.y))); state.gl.domElement.dataset["scanPitch"] = String(Math.round(MathUtils.radToDeg(turn.current.rotation.x))); }
    if (top.current !== null) { top.current.position.y = MathUtils.damp(top.current.position.y, props.open ? 2.2 : 0, 6, delta); }
    if (bottom.current !== null) { bottom.current.position.y = MathUtils.damp(bottom.current.position.y, props.open ? -2.2 : 0, 6, delta); }
  });

  const offset: [number, number, number] = [-geometries.center.x, -geometries.center.y, -geometries.center.z];
  return <group ref={turn}>
    <group ref={top} visible={props.jaw !== "lower"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}><JawContent geometry={geometries.upper} jaw="upper" props={props} /></group></group></group>
    <group ref={bottom} visible={props.jaw !== "upper"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}><JawContent geometry={geometries.lower} jaw="lower" props={props} /></group></group></group>
  </group>;
}

function ResponsiveCamera(): ReactNode {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1);
    camera.position.set(0, 2, Math.max(27, 9 / (Math.tan(Math.PI / 10) * aspect)));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

function ScanCanvas({ props, buffers }: { props: Props; buffers: { upper: ArrayBuffer | null; lower: ArrayBuffer | null } }): ReactNode {
  const geometries = useMemo(() => {
    const parse = (b: ArrayBuffer | null): BufferGeometry | null => {
      if (b === null) { return null; }
      if (!validBinaryStl(b) && !new TextDecoder().decode(b.slice(0, 80)).trim().startsWith("solid")) { throw new Error("O arquivo STL está incompleto."); }
      const g = new STLLoader().parse(b);
      g.computeVertexNormals();
      g.computeBoundingBox();
      return g;
    };
    const upper = parse(buffers.upper);
    const lower = parse(buffers.lower);
    const box = new Box3();
    for (const g of [upper, lower]) { if (g?.boundingBox !== null && g?.boundingBox !== undefined) { box.union(g.boundingBox); } }
    const size = box.getSize(new Vector3());
    return { upper, lower, center: box.getCenter(new Vector3()), scale: 13 / Math.max(size.x, size.y, size.z, 1) };
  }, [buffers]);
  useEffect(() => () => { geometries.upper?.dispose(); geometries.lower?.dispose(); }, [geometries]);
  return <Canvas camera={{ position: [0, 2, 27], fov: 36 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} onContextMenu={(e) => { e.preventDefault(); }}><ResponsiveCamera /><StudioLights /><Meshes geometries={geometries} props={props} /><OrbitControls key={props.resetKey} enablePan={false} enableRotate={false} enableDamping={false} zoomSpeed={0.6} minDistance={12} maxDistance={90} /><Finish /></Canvas>;
}

function LoadedScan(props: Props): ReactNode {
  const list = useServerFn(listExams);
  const fileUrl = useServerFn(examFileUrl);
  const { data } = useSuspenseQuery({ queryKey: ["exams", props.token], queryFn: () => list({ data: { token: props.token } }) });
  const pair = scanPair(data.exams);
  const load = async (id: string | undefined): Promise<ArrayBuffer | null> => {
      if (id === undefined) { return null; }
      const signed = await fileUrl({ data: { token: props.token, examId: id, download: false } });
      const response = await fetch(signed.url);
      if (!response.ok) { throw new Error("Não foi possível carregar a arcada. Reabra o exame."); }
      return response.arrayBuffer();
    };
  const { data: buffers } = useSuspenseQuery({ queryKey: ["scan-buffers", props.token, pair.upper?.id, pair.lower?.id], queryFn: async () => {
    return { upper: await load(pair.upper?.id), lower: await load(pair.lower?.id) };
  }, staleTime: Infinity, gcTime: 0 });
  if (buffers.upper === null && buffers.lower === null) { return <span className="pax-hint">Envie as arcadas superior e inferior na central de exames.</span>; }
  return <ScanCanvas props={props} buffers={buffers} />;
}

export default function ScannedArch(props: Props): ReactNode {
  return <Suspense fallback={<span role="status" className="pax-hint">Carregando seu escaneamento 3D…</span>}><LoadedScan {...props} /></Suspense>;
}
```

### `src/components/odontogram/ToothViewer.tsx`

```tsx
import { Suspense } from "react";
import type { ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { MathUtils } from "three";
import type { Tooth } from "@/lib/odontogram";
import type { PlacedImplant } from "@/lib/implants";
import { AnatomicTooth } from "./AnatomicTooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";

type Props = { tooth: Tooth; yaw: number; pitch: number; zoom: number; layers: boolean; crownOpen: boolean; reducedMotion: boolean; implant?: PlacedImplant | undefined };

function Turntable({ tooth, yaw, pitch, layers, crownOpen, implant }: Props): ReactNode {
  return <group rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}><AnatomicTooth id={tooth.id} layers={layers} scale={1.6} implant={implant} crownOpen={crownOpen} /></group>;
}

export default function ToothViewer(props: Props): ReactNode {
  return (
    <Canvas camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: false, alpha: true }}>
      <ZoomCamera zoom={props.zoom} />
      <StudioLights />
      <Suspense fallback={null}><Turntable {...props} /></Suspense>
      <Finish />
    </Canvas>
  );
}
```

### `src/components/odontogram/RealToothViewer.tsx`

```tsx
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useServerFn } from "@tanstack/react-start";
import { DoubleSide, MathUtils } from "three";
import type { Group } from "three";
import { implantCrownOpacity, implantSide } from "@/lib/implant-placement";
import { AtlasRoot } from "./AtlasRoot";
import { Implant3D } from "./Implant3D";
import type { PlacedImplant } from "@/lib/implants";
import { extractScanCrown } from "@/lib/scan-crown";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";
import { nearestToothView, PEARL, TOOTH_VIEWS } from "@/lib/tooth-render";
import { renderToothView } from "@/lib/tooth-render.functions";

type Props = { scan: JawScan; tooth: number; yaw: number; pitch: number; zoom: number; layers: boolean; crownOpen: boolean; reducedMotion: boolean; token?: string | null; implant?: PlacedImplant | undefined };
type Capture = { run: () => Array<string> };

const FIT = 4.6;

function Spin({ scan, tooth, yaw, pitch, implant, canal, crownOpen, capture }: Props & { canal: boolean; capture: { current: Capture | null } }): ReactNode {
  const group = useRef<Group>(null);
  const { gl, scene, camera } = useThree();
  const body = scan.bodies.get(tooth);
  const crown = useMemo(() => body === undefined ? null : extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, body.solid.frame), [body, scan.geometry, scan.seg.faceTooth, tooth]);
  useEffect(() => () => { crown?.geometry.dispose(); }, [crown]);
  useEffect(() => {
    capture.current = {
      run: () => {
        const g = group.current;
        if (g === null) { return []; }
        const saved = [g.rotation.x, g.rotation.y];
        const shots = TOOTH_VIEWS.map((v) => { g.rotation.set(MathUtils.degToRad(v.pitch), MathUtils.degToRad(v.yaw), 0); gl.render(scene, camera); return gl.domElement.toDataURL("image/png"); });
        g.rotation.set(saved[0] ?? 0, saved[1] ?? 0, 0);
        return shots;
      },
    };
    return () => { capture.current = null; };
  }, [gl, scene, camera, capture]);
  if (body === undefined || crown === null) { return null; }
  const { rootLength, cervicalRadius } = body.solid;
  const shownRoot = rootLength * 1.6;
  const scale = FIT / (crown.height + shownRoot);
  // Coroa para cima e face vestibular para a câmera; centro do dente inteiro no meio do quadro.
  return <group ref={group} rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}>
    <group scale={scale} rotation={[0, Math.PI, 0]}>
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <group position={[-crown.axis[0], -crown.axis[1], (shownRoot - crown.height) / 2]}>
          <mesh geometry={crown.geometry} renderOrder={2}>
            <meshPhysicalMaterial color={PEARL} roughness={0.3} clearcoat={0.6} clearcoatRoughness={0.18} sheen={0.3} side={DoubleSide} transparent={canal || crownOpen} opacity={canal ? 0.42 : implantCrownOpacity(crownOpen)} depthWrite={!canal && !crownOpen} />
          </mesh>
          {implant === undefined
            ? <Suspense fallback={null}><AtlasRoot tooth={tooth} neckRadius={cervicalRadius} axis={crown.axis} canal={canal} /></Suspense>
            : <group position={[crown.axis[0], crown.axis[1], 0]} rotation={[Math.PI / 2, 0, 0]}><Implant3D implant={implant} tooth={tooth} side={implantSide(tooth)} /></group>}
        </group>
      </group>
    </group>
  </group>;
}

export default function RealToothViewer(props: Props): ReactNode {
  const capture = useRef<Capture | null>(null);
  const render = useServerFn(renderToothView);
  const [views, setViews] = useState<Map<string, Array<string | null>>>(new Map());
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const [canal, setCanal] = useState(false);
  const total = TOOTH_VIEWS.length;
  const key = `${String(props.tooth)}:${String(canal)}`;
  const set = views.get(key);
  const ready = set !== undefined && set.some((v) => v !== null);
  const current = set === undefined ? null : (set[nearestToothView(props.yaw, props.pitch)] ?? null);
  const token = props.token ?? null;
  const generate = async (): Promise<void> => {
    if (token === null || capture.current === null) { return; }
    const shots = capture.current.run();
    setError(null);
    setBusy(0);
    let done = 0;
    const results = await Promise.all(shots.map(async (image, i) => {
      try {
        const view = TOOTH_VIEWS[i];
        const r = await render({ data: { token, tooth: props.tooth, yaw: view?.yaw ?? 0, pitch: view?.pitch ?? 0, canal, image } });
        return r.image;
      } catch {
        return null;
      } finally {
        done += 1;
        setBusy(done);
      }
    }));
    setViews((prev) => new Map(prev).set(key, results));
    if (results.some((r) => r === null)) { setError(`${String(results.filter((r) => r === null).length)} de ${String(total)} vistas falharam. Renderize de novo.`); }
    setBusy(null);
    setShow3d(false);
  };
  return <div className="relative h-full w-full">
    <Canvas camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}><ZoomCamera zoom={props.zoom} /><StudioLights /><Spin {...props} canal={canal} capture={capture} /><Finish /></Canvas>
    {ready && !show3d && current !== null ? <img src={current} alt={`Dente ${props.tooth} renderizado`} className="pointer-events-none absolute inset-0 h-full w-full object-contain" style={{ transform: `scale(${String(props.zoom)})` }} /> : null}
    {token === null ? null : <div className="absolute inset-x-2 bottom-2 flex flex-wrap justify-center gap-2">
      <button type="button" className={canal ? "pax-well" : "pax-key"} aria-pressed={canal} disabled={busy !== null} onClick={() => { setCanal(!canal); }}>Canal</button>
      {busy === null ? <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" onClick={() => { void generate(); }}>{ready ? "Renderizar de novo" : `Renderizar ${String(total)} vistas`}</button> : <span className="pax-key" role="status">Renderizando {busy}/{total}…</span>}
      {ready ? <button type="button" className="pax-key" aria-pressed={show3d} onClick={() => { setShow3d(!show3d); }}>{show3d ? "Ver renderizado" : "Ver 3D"}</button> : null}
    </div>}
    {error === null ? null : <p role="alert" className="absolute inset-x-2 top-2 text-center text-xs">{error}</p>}
  </div>;
}
```

### `src/components/odontogram/scene-parts.tsx`

```tsx
import { useEffect } from "react";
import type { ReactNode } from "react";
import { useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, N8AO, SMAA, Vignette } from "@react-three/postprocessing";

export function ZoomCamera({ zoom, distance = 9 }: { zoom: number; distance?: number }): ReactNode {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.z = distance / zoom;
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, distance, zoom]);
  return null;
}

export function StudioLights(): ReactNode {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 8]} intensity={1.6} />
      <directionalLight position={[-6, -2, 4]} intensity={0.5} color="#cfe0ff" />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.2} position={[0, 4, 6]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[-6, 0, 2]} rotation-y={Math.PI / 2} scale={[6, 4, 1]} />
        <Lightformer form="rect" intensity={1.2} position={[6, 0, 2]} rotation-y={-Math.PI / 2} scale={[6, 4, 1]} color="#ffe9c4" />
        <Lightformer form="ring" intensity={1.5} position={[0, -4, -4]} scale={4} />
      </Environment>
    </>
  );
}

export function Finish(): ReactNode {
  return (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <N8AO aoRadius={0.6} intensity={2.2} distanceFalloff={0.8} quality="high" />
      <SMAA />
      <Vignette offset={0.3} darkness={0.55} />
    </EffectComposer>
  );
}
```

### `src/lib/viewer-navigation.ts`

```ts
export type ViewerAngles = { yaw: number; pitch: number };

export const DRAG_DEGREES_PER_PIXEL = 0.5;
export const ARROW_STEP_DEGREES = 15;
export const MIN_TOOTH_ZOOM = 0.55;
export const MAX_TOOTH_ZOOM = 2.5;

/**
 * Applies the whole pointer delta immediately, without velocity or inertia.
 * @param current - Current viewer angles in degrees.
 * @param dx - Horizontal pointer movement in pixels.
 * @param dy - Vertical pointer movement in pixels.
 * @returns The exact new angles, with pitch limited to ±90°.
 */
export function draggedAngles(current: ViewerAngles, dx: number, dy: number): ViewerAngles {
  return {
    yaw: current.yaw + dx * DRAG_DEGREES_PER_PIXEL,
    pitch: Math.max(-90, Math.min(90, current.pitch + dy * DRAG_DEGREES_PER_PIXEL)),
  };
}

/**
 * Applies one discrete keyboard step to the selected viewer.
 * @param current - Current viewer angles in degrees.
 * @param key - Keyboard key name.
 * @param step - Rotation step in degrees.
 * @returns The angles after one arrow-key step.
 */
export function arrowAngles(current: ViewerAngles, key: string, step = ARROW_STEP_DEGREES): ViewerAngles {
  if (key === "ArrowLeft") { return { ...current, yaw: current.yaw - step }; }
  if (key === "ArrowRight") { return { ...current, yaw: current.yaw + step }; }
  if (key === "ArrowUp") { return { ...current, pitch: Math.max(-90, current.pitch - step) }; }
  if (key === "ArrowDown") { return { ...current, pitch: Math.min(90, current.pitch + step) }; }
  return current;
}

/**
 * Zooms proportionally to the wheel delta, including trackpad pinches.
 * @param current - Current zoom multiplier.
 * @param deltaY - Wheel delta reported by the browser.
 * @param deltaMode - Browser unit: pixels, lines or pages.
 * @returns The new zoom multiplier, within the allowed limits.
 */
export function wheelZoom(current: number, deltaY: number, deltaMode = 0): number {
  const pixels = deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 100 : 1);
  return Math.max(MIN_TOOTH_ZOOM, Math.min(MAX_TOOTH_ZOOM, current * Math.exp(-pixels * 0.0015)));
}
```

### `src/test/viewer-navigation.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { arrowAngles, draggedAngles, MAX_TOOTH_ZOOM, MIN_TOOTH_ZOOM, wheelZoom } from "@/lib/viewer-navigation";

describe("movimento direto do visualizador", () => {
  it("segue todo o arraste nos dois eixos, sem guardar velocidade", () => {
    expect(draggedAngles({ yaw: 10, pitch: 5 }, 40, -20)).toEqual({ yaw: 30, pitch: -5 });
    expect(draggedAngles({ yaw: 30, pitch: -5 }, 0, 0)).toEqual({ yaw: 30, pitch: -5 });
  });

  it("limita a inclinação a noventa graus", () => {
    expect(draggedAngles({ yaw: 0, pitch: 89 }, 0, 40).pitch).toBe(90);
    expect(draggedAngles({ yaw: 0, pitch: -89 }, 0, -40).pitch).toBe(-90);
  });
});

describe("setas do painel selecionado", () => {
  it("gira quinze graus para os lados", () => {
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowRight")).toEqual({ yaw: 25, pitch: 5 });
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowLeft")).toEqual({ yaw: -5, pitch: 5 });
  });

  it("muda somente o ângulo vertical para cima e para baixo", () => {
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowUp")).toEqual({ yaw: 10, pitch: -10 });
    expect(arrowAngles({ yaw: 10, pitch: 5 }, "ArrowDown")).toEqual({ yaw: 10, pitch: 20 });
  });
});

describe("rodinha do dente", () => {
  it("aproxima ao rolar para cima e afasta ao rolar para baixo", () => {
    expect(wheelZoom(1, -100)).toBeGreaterThan(1);
    expect(wheelZoom(1, 100)).toBeLessThan(1);
  });

  it("normaliza linhas e limita o zoom", () => {
    expect(wheelZoom(1, -10, 1)).toBeCloseTo(wheelZoom(1, -160));
    expect(wheelZoom(1, -100_000)).toBe(MAX_TOOTH_ZOOM);
    expect(wheelZoom(1, 100_000)).toBe(MIN_TOOTH_ZOOM);
  });
});
```

### `src/components/odontogram/ArchNerves.tsx`

```tsx
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { neurovascularModelUrl } from "./anatomy-assets";
import { isMesh, nerve } from "./anatomy-materials";

const UPPER = /maxillary|infraorbital|superior-alveolar|greater-palatine|nasopalatine/u;
const LOWER = /mandibular|inferior-alveolar|incisive|mental|lingual|buccal/u;

// Local oral nerves from the atlas, already fitted to the same jaws as the basic arch.
export function ArchNerves({ upper }: { upper: boolean }): ReactNode {
  const gltf = useGLTF(neurovascularModelUrl);
  const { object, materials } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const material = nerve();
    const pattern = upper ? UPPER : LOWER;
    clone.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      node.visible = name.includes("nerve") && pattern.test(name);
      node.material = material;
    });
    return { object: clone, materials: [material] };
  }, [gltf, upper]);
  useEffect(() => () => { for (const material of materials) { material.dispose(); } }, [materials]);
  return <group name={upper ? "nerves-upper" : "nerves-lower"}><primitive object={object} /></group>;
}
```

### `src/components/odontogram/ImplantCrown.tsx`

```tsx
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { DoubleSide } from "three";
import type { MeshPhysicalMaterial } from "three";
import { useGLTF } from "@react-three/drei";
import { implantCrownOpacity } from "@/lib/implant-placement";
import { toothModelUrl } from "./anatomy-assets";
import { enamel, isMesh, makeSeeThrough } from "./anatomy-materials";

// Original anatomical crown with its curved cemento-enamel junction; no planar root cut.
export function ImplantCrown({ id, open }: { id: number; open: boolean }): ReactNode {
  const url = toothModelUrl(id) ?? "";
  const gltf = useGLTF(url);
  const { object, materials } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.name = `tooth-${String(id)}`;
    const enamelMaterial = enamel(false);
    const dentinMaterial = enamel(false);
    dentinMaterial.color.set("#e5d9bf");
    dentinMaterial.roughness = 0.38;
    const list: Array<MeshPhysicalMaterial> = [enamelMaterial, dentinMaterial];
    clone.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      const isEnamel = name.startsWith("enamel");
      const isCoronalDentin = name.startsWith("dentin") && !name.startsWith("dentin-radicular");
      node.visible = isEnamel || isCoronalDentin;
      if (!node.visible) { return; }
      const material = isEnamel ? enamelMaterial : dentinMaterial;
      material.side = DoubleSide;
      makeSeeThrough(material, open, isEnamel ? implantCrownOpacity(open) : 0.16);
      node.material = material;
    });
    return { object: clone, materials: list };
  }, [gltf, id, open]);
  useEffect(() => () => { for (const material of materials) { material.dispose(); } }, [materials]);
  return <primitive object={object} />;
}
```

### `src/components/odontogram/AtlasRoot.tsx`

```tsx
import { useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Plane, Vector3 } from "three";
import type { Group, MeshPhysicalMaterial } from "three";
import { toothModelUrl, toothPose } from "./anatomy-assets";
import { isMesh, layer } from "./anatomy-materials";

type Props = { tooth: number; neckRadius: number; axis: readonly [number, number]; canal: boolean };

/**
 * Atlas root (BodyParts3D) of the same FDI tooth, cut at its cemento-enamel junction,
 * scaled to the real crown's neck and seated under it (tooth frame: z up, neck at z = 0).
 * @param props - FDI number, real neck radius in mm and crown axis offset.
 * @returns The fitted anatomical root.
 */
export function AtlasRoot(props: Props): ReactNode {
  const { tooth, neckRadius, axis, canal } = props;
  const gl = useThree((s) => s.gl);
  const gltf = useGLTF(toothModelUrl(tooth) ?? "");
  const fitted = useMemo(() => {
    const pose = toothPose(tooth);
    const object = gltf.scene.clone(true);
    object.applyMatrix4(pose);
    object.updateMatrixWorld(true);
    // Junção cemento-esmalte: ponto mais baixo do esmalte do atlas.
    let cej = Number.POSITIVE_INFINITY;
    const e = new Vector3();
    object.traverse((node) => {
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (!isMesh(node) || !name.startsWith("enamel")) { return; }
      const pos = node.geometry.getAttribute("position");
      for (let i = 0; i < pos.count; i += 1) { e.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld); cej = Math.min(cej, e.y); }
    });
    if (!Number.isFinite(cej)) { cej = 0; }
    let hasRadicularDentin = false;
    object.traverse((node) => {
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (isMesh(node) && name.startsWith("dentin-radicular")) { hasRadicularDentin = true; }
    });
    const isSurface = (name: string): boolean => hasRadicularDentin ? name.startsWith("dentin-radicular") : name.startsWith("cementum");
    // Largura do atlas no colo: raio médio dos vértices perto da junção.
    let sum = 0;
    let count = 0;
    const v = new Vector3();
    object.traverse((node) => {
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (!isMesh(node) || !isSurface(name)) { return; }
      const pos = node.geometry.getAttribute("position");
      for (let i = 0; i < pos.count; i += 3) {
        v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
        if (Math.abs(v.y - cej) < 0.06) { sum += Math.hypot(v.x, v.z); count += 1; }
      }
    });
    const atlasNeck = count > 0 ? sum / count : 0.4;
    const cut = new Plane(new Vector3(0, -1, 0), cej + 0.04);
    const mats: Array<MeshPhysicalMaterial> = [];
    object.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      const material = layer(name);
      const internal = name.startsWith("pulp") || name.startsWith("canal");
      if (material === null || (!isSurface(name) && !(canal && internal))) { node.visible = false; return; }
      if (internal) {
        node.renderOrder = 3;
      } else {
        // Uma única superfície externa evita sobreposição com as camadas internas.
        material.color.set("#f6f3ee");
        material.roughness = 0.2;
        material.metalness = 0;
        material.clearcoat = 1;
        material.clearcoatRoughness = 0.06;
        material.transparent = canal;
        material.opacity = canal ? 0.34 : 1;
        material.depthWrite = !canal;
      }
      material.clippingPlanes = [cut];
      material.clipShadows = true;
      node.material = material;
      mats.push(material);
    });
    return { object, scale: (neckRadius * 1.1) / atlasNeck, cej, mats, cut, local: cut.clone() };
  }, [gltf, tooth, neckRadius, canal]);
  const holder = useRef<Group>(null);
  useEffect(() => { gl.localClippingEnabled = true; }, [gl]);
  // Planos de corte são em coordenadas de mundo: acompanham o giro do dente.
  useFrame(() => {
    const g = holder.current;
    if (g === null) { return; }
    g.updateMatrixWorld(true);
    fitted.cut.copy(fitted.local).applyMatrix4(g.matrixWorld);
  });
  useEffect(() => () => { for (const m of fitted.mats) { m.dispose(); } }, [fitted]);
  // Atlas tem coroa em +Y; o referencial do dente tem coroa em +Z.
  return <group position={[axis[0], axis[1], 0.15]} rotation={[Math.PI / 2, 0, 0]} scale={fitted.scale}>
    <group position={[0, -fitted.cej, 0]}><group ref={holder}><primitive object={fitted.object} /></group></group>
  </group>;
}
```

### `src/components/odontogram/Implant3D.tsx`

```tsx
import { useMemo } from "react";
import type { ReactNode } from "react";
import { LatheGeometry, MathUtils, Vector2 } from "three";
import { implantConnection } from "@/lib/implant-placement";
import { implantMaterials, implantTypes } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";

const PITCH = 0.6;

type ImplantProps = { implant: PlacedImplant; tooth: number; side: number };

// External surface of the osseous fixture, from its apical end to the cervical platform.
function fixtureProfile(form: string, diameter: number, length: number): Array<Vector2> {
  const radius = diameter / 2;
  const points: Array<Vector2> = [new Vector2(0, -length), new Vector2(radius * 0.42, -length)];
  if (form === "basal") {
    for (let y = -length; y < 0; y += 0.2) {
      const disc = Math.abs(y + length * 0.8) < 0.35 || Math.abs(y + length * 0.55) < 0.35;
      points.push(new Vector2(disc ? radius : radius * 0.42, y));
    }
  } else {
    for (let y = -length + 0.4; y < -0.3; y += PITCH / 2) {
      const progress = (y + length) / length;
      const core = form === "conico" ? radius * (0.58 + 0.28 * progress) : radius * 0.8;
      const thread = form === "conico" ? radius * (0.7 + 0.3 * progress) : radius;
      // Rounded thread crest and root so the fixture reads as a machined part, not a sawtooth drawing.
      points.push(new Vector2(core, y), new Vector2(core + (thread - core) * 0.7, y + PITCH * 0.15), new Vector2(thread, y + PITCH * 0.25), new Vector2(core + (thread - core) * 0.7, y + PITCH * 0.35));
    }
  }
  points.push(new Vector2(radius * 0.9, -0.3), new Vector2(radius * 0.96, -0.12), new Vector2(radius * 0.92, 0), new Vector2(0, 0));
  return points;
}

/**
 * Only the fixture and its internal connection are drawn. The patient's/atlas crown is rendered
 * separately and is never replaced or scaled here. All parts use normal depth testing: the fixture shows
 * only through the transparent tissue of the implanted jaw and never in front of the crown.
 * @param props - Chosen implant, FDI tooth and side for tilted fixtures.
 * @returns The fixture and its internal connection, without a generated crown.
 */
export function Implant3D(props: ImplantProps): ReactNode {
  const { implant, tooth, side } = props;
  const type = implantTypes.find((candidate) => candidate.id === implant.type);
  const material = implantMaterials.find((candidate) => candidate.id === implant.material);
  const connection = implantConnection(tooth, implant.type);
  const fixture = useMemo(
    () => type === undefined ? null : new LatheGeometry(fixtureProfile(type.form, type.diameter, type.length), 128),
    [type],
  );
  if (type === undefined || material === undefined || connection === null || fixture === null) { return null; }
  const surface = {
    color: material.color,
    metalness: material.metal ? 0.95 : 0,
    roughness: material.metal ? 0.22 : 0.18,
    clearcoat: material.metal ? 0.6 : 1,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.4,
  };
  const tilt = MathUtils.degToRad(type.tilt) * side;
  const abutmentHeight = connection.abutmentTop;
  return (
    <group name={`implant-${String(tooth)}`}>
      <group name="implant-fixture" rotation={[0, 0, tilt]}>
        {type.form === "subperiosteo" ? (
          <>
            <mesh position={[0, -1.5, 0]}><cylinderGeometry args={[1.2, 1.5, 3, 64]} /><meshPhysicalMaterial {...surface} /></mesh>
            {[-2.5, 2.5].map((x) => <group key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}><mesh rotation={[0, 0, Math.PI]}><torusGeometry args={[4, 0.4, 24, 64, Math.PI]} /><meshPhysicalMaterial {...surface} /></mesh></group>)}
            <mesh position={[0, -0.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.4, 0.4, 5.8, 32]} /><meshPhysicalMaterial {...surface} /></mesh>
          </>
        ) : <mesh geometry={fixture}><meshPhysicalMaterial {...surface} /></mesh>}
      </group>
      <mesh name="implant-connection" position={[0, abutmentHeight / 2, 0]}>
        <cylinderGeometry args={[type.diameter * 0.28, type.diameter * 0.4, abutmentHeight, 64]} />
        <meshPhysicalMaterial {...surface} />
      </mesh>
      {implant.crown ? <group name="implant-retention-screw">
        <mesh position={[0, abutmentHeight - 0.2, 0]}><cylinderGeometry args={[0.42, 0.42, 1.25, 48]} /><meshPhysicalMaterial {...surface} /></mesh>
        <mesh position={[0, abutmentHeight + 0.45, 0]}><cylinderGeometry args={[0.62, 0.62, 0.34, 6]} /><meshPhysicalMaterial {...surface} roughness={0.16} /></mesh>
        {[-0.62, -0.38, -0.14].map((y) => <mesh key={y} position={[0, abutmentHeight + y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.45, 0.08, 12, 48]} /><meshPhysicalMaterial {...surface} /></mesh>)}
      </group> : null}
    </group>
  );
}
```

### `src/components/odontogram/AnatomicTooth.tsx`

```tsx
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { Box3, Vector3 } from "three";
import type { MeshPhysicalMaterial } from "three";
import { toothModelUrl, toothPose } from "./anatomy-assets";
import { isMesh, layer, makeSeeThrough } from "./anatomy-materials";
import { Implant3D } from "./Implant3D";
import { crownSize } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";
import { implantCrownOpacity, implantSide } from "@/lib/implant-placement";

const isRootPart = (name: string): boolean => name.startsWith("cementum") || name.startsWith("dentin-radicular") || name.startsWith("pulp") || name.startsWith("canal");

// Dente anatômico real (esmalte, dentina, cemento, polpa e canais) em pose de atlas.
export function AnatomicTooth({ id, layers, scale, implant, crownOpen = false }: { id: number; layers: boolean; scale: number; implant?: PlacedImplant | undefined; crownOpen?: boolean }): ReactNode {
  const url = toothModelUrl(id) ?? "";
  const gltf = useGLTF(url);
  const withImplant = implant !== undefined;
  const { object, materials, cej, unitsPerMm } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const list: Array<{ name: string; material: MeshPhysicalMaterial }> = [];
    clone.traverse((node) => {
      if (!isMesh(node)) { return; }
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      const material = layer(name);
      // Com implante, só a coroa original fica: a raiz natural dá lugar ao implante.
      if (material === null || (withImplant && isRootPart(name))) { node.visible = false; return; }
      node.material = material;
      list.push({ name, material });
    });
    clone.applyMatrix4(toothPose(id));
    clone.updateMatrixWorld(true);
    clone.position.sub(new Box3().setFromObject(clone).getCenter(new Vector3()));
    clone.updateMatrixWorld(true);
    const enamelBox = new Box3();
    clone.traverse((node) => {
      const name = node.name === "" ? node.parent?.name ?? "" : node.name;
      if (isMesh(node) && name.startsWith("enamel")) { enamelBox.expandByObject(node); }
    });
    const ok = !enamelBox.isEmpty();
    return { object: clone, materials: list, cej: ok ? enamelBox.min.y : 0, unitsPerMm: ok ? (enamelBox.max.y - enamelBox.min.y) / crownSize(id).height : 0.1 };
  }, [gltf, id, withImplant]);
  useEffect(() => {
    for (const { name, material } of materials) {
      if (name.startsWith("enamel") || name.startsWith("cementum")) { makeSeeThrough(material, layers || crownOpen, crownOpen ? implantCrownOpacity(true) : 0.22); }
      if (name.startsWith("dentin")) { makeSeeThrough(material, layers || crownOpen, crownOpen ? 0.2 : 0.45); }
    }
  }, [materials, layers, crownOpen]);
  useEffect(() => () => { for (const { material } of materials) { material.dispose(); } }, [materials]);
  return <group scale={scale}>
    <primitive object={object} />
    {implant === undefined ? null : <group position={[0, cej, 0]} scale={unitsPerMm}><Implant3D implant={implant} tooth={id} side={implantSide(id)} /></group>}
  </group>;
}
```

### `src/components/odontogram/real-tooth.tsx`

```tsx
import { useEffect } from "react";
import type { ReactNode } from "react";
import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import type { SimJaw, ToothSegmentation } from "@/lib/scan-simulation";
import type { SolidMesh, ToothSolid } from "@/lib/tooth-reconstruction";

/** Reconstructed tooth ready for three.js: closed geometries and its placement in the scan. */
export type ToothBody = { solid: ToothSolid; full: BufferGeometry; crown: BufferGeometry; pulp: BufferGeometry; matrix: Matrix4 };

/** Segmented real scan of one jaw, shared with the side viewer. */
export type JawScan = { jaw: SimJaw; geometry: BufferGeometry; seg: ToothSegmentation; bodies: Map<number, ToothBody> };

function toGeometry(mesh: SolidMesh): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(mesh.positions, 3));
  g.setIndex(new BufferAttribute(mesh.index, 1));
  g.computeVertexNormals();
  return g;
}

/**
 * Turns reconstructed solids into geometries placed in scan millimetres.
 * @param solids - Solids keyed by FDI number.
 * @returns Bodies keyed by FDI number.
 */
export function toBodies(solids: Map<number, ToothSolid>): Map<number, ToothBody> {
  const out = new Map<number, ToothBody>();
  for (const [tooth, solid] of solids) {
    const f = solid.frame;
    const matrix = new Matrix4().makeBasis(new Vector3(...f.x), new Vector3(...f.y), new Vector3(...f.z)).setPosition(...f.origin);
    out.set(tooth, { solid, full: toGeometry(solid.full), crown: toGeometry(solid.crown), pulp: toGeometry(solid.pulp), matrix });
  }
  return out;
}

/**
 * Frees the GPU buffers of reconstructed bodies when they are replaced.
 * @param bodies - Bodies to dispose on unmount.
 */
export function useDisposeBodies(bodies: Map<number, ToothBody>): void {
  useEffect(() => () => { for (const b of bodies.values()) { b.full.dispose(); b.crown.dispose(); b.pulp.dispose(); } }, [bodies]);
}

type BodyProps = {
  body: ToothBody;
  color: string;
  root: boolean;
  pulp: boolean;
  placed?: boolean;
  highlight?: boolean;
  onPick?: (tooth: number) => void;
  onHover?: (tooth: number | null) => void;
};

/**
 * One solid tooth: plaster-filled crown, fitted root and optional pulp.
 * @param props - Body, colour and visible layers.
 * @returns The tooth mesh in scan millimetres, or centred when not placed.
 */
export function SolidTooth(props: BodyProps): ReactNode {
  const { body, color, root, pulp, placed = true, highlight = false } = props;
  const geometry = root ? body.full : body.crown;
  const click = (event: ThreeEvent<MouseEvent>): void => {
    if (props.onPick === undefined || event.delta > 6) { return; }
    event.stopPropagation();
    props.onPick(body.solid.tooth);
  };
  const over = (event: ThreeEvent<PointerEvent>): void => {
    if (props.onHover === undefined) { return; }
    event.stopPropagation();
    props.onHover(body.solid.tooth);
  };
  const inner = <>
    <mesh geometry={geometry} renderOrder={2} {...(props.onPick === undefined ? {} : { onClick: click })} {...(props.onHover === undefined ? {} : { onPointerOver: over, onPointerOut: () => { props.onHover?.(null); } })}>
      <meshPhysicalMaterial color={color} emissive={highlight ? "#c9a24a" : "#000000"} emissiveIntensity={highlight ? 0.22 : 0} roughness={0.3} clearcoat={0.6} clearcoatRoughness={0.18} sheen={0.3} transparent={pulp} opacity={pulp ? 0.42 : 1} depthWrite={!pulp} />
    </mesh>
    {pulp ? <mesh geometry={body.pulp} renderOrder={3}><meshStandardMaterial color="#d2474f" emissive="#7a1d22" roughness={0.5} /></mesh> : null}
  </>;
  return placed ? <group matrixAutoUpdate={false} matrix={body.matrix}>{inner}</group> : inner;
}
```

### `src/components/odontogram/anatomy-assets.ts`

```ts
import core from "@/assets/models/dental-core-v2.glb.asset.json";
import neurovascular from "@/assets/models/dental-neurovascular.glb.asset.json";
import frames from "@/lib/tooth-frames.json";
import { Matrix4, Vector3 } from "three";

type AssetPointer = { url: string };
const toothAssets = import.meta.glob<AssetPointer>("../../assets/anatomy-v2/tooth-*.glb.asset.json", { eager: true, import: "default" });

export const coreModelUrl: string = core.url;
export const neurovascularModelUrl: string = neurovascular.url;

export function toothModelUrl(id: number): string | null {
  const entry = Object.entries(toothAssets).find(([path]) => path.endsWith(`tooth-${String(id)}.glb.asset.json`));
  return entry === undefined ? null : entry[1].url;
}

type Frame = { origin: Array<number>; axis: Array<number>; mesial: Array<number>; buccal: Array<number>; apex: Array<number>; extract: number };

function frameOf(id: number): Frame | null {
  const entry = Object.entries(frames).find(([key]) => key === String(id));
  return entry === undefined ? null : entry[1];
}

function vec(values: Array<number>): Vector3 {
  return new Vector3(values[0] ?? 0, values[1] ?? 0, values[2] ?? 0);
}

// Matriz que leva o dente real à pose de atlas: coroa para +Y, vestibular para +Z, centro na origem.
export function toothPose(id: number): Matrix4 {
  const frame = frameOf(id);
  if (frame === null) { return new Matrix4(); }
  const y = vec(frame.axis).normalize();
  const z = vec(frame.buccal).sub(y.clone().multiplyScalar(vec(frame.buccal).dot(y))).normalize();
  const x = new Vector3().crossVectors(y, z).normalize();
  const center = vec(frame.origin).add(vec(frame.apex)).multiplyScalar(0.5);
  const basis = new Matrix4().makeBasis(x, y, z).invert();
  return basis.multiply(new Matrix4().makeTranslation(-center.x, -center.y, -center.z));
}

// Direção em que o dente sai do alvéolo (do colo para a coroa) e a distância.
export type Extraction = { direction: Vector3; distance: number };

export function extractionOf(id: number): Extraction {
  const frame = frameOf(id);
  if (frame === null) { return { direction: new Vector3(0, 1, 0), distance: 2 }; }
  return { direction: vec(frame.axis).normalize(), distance: frame.extract };
}

const ROOT_MM = [0, 13, 13, 16, 14, 14, 13, 13, 12];

/** Cervical centre, crown direction and model units per millimetre of one atlas tooth. */
export type ToothSite = { origin: Vector3; axis: Vector3; unitsPerMm: number; rootMm: number };

export function toothSite(id: number): ToothSite | null {
  const frame = frameOf(id);
  if (frame === null) { return null; }
  const origin = vec(frame.origin);
  const rootMm = ROOT_MM[id % 10] ?? 13;
  return { origin, axis: vec(frame.axis).normalize(), unitsPerMm: origin.distanceTo(vec(frame.apex)) / rootMm, rootMm };
}
```

### `src/components/odontogram/anatomy-materials.ts`

```ts
import { Color, DoubleSide, MeshPhysicalMaterial } from "three";
import type { Mesh, Object3D } from "three";

export function isMesh(node: Object3D): node is Mesh {
  return "isMesh" in node && node.isMesh === true;
}

// Esmalte com acabamento de faceta cerâmica: verniz, brilho e leve translucidez.
export function enamel(translucent: boolean): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color: new Color("#f7f3ea"), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06, ior: 1.63, specularIntensity: 0.9,
    sheen: 0.4, sheenColor: new Color("#ffffff"), sheenRoughness: 0.35,
    transmission: translucent ? 0.18 : 0, thickness: 0.35, attenuationColor: new Color("#efe0bf"), attenuationDistance: 0.6,
  });
}

export function bone(): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({ color: new Color("#e9dcc0"), roughness: 0.62, clearcoat: 0.15, clearcoatRoughness: 0.6, sheen: 0.5, sheenColor: new Color("#fff4dc"), sheenRoughness: 0.8, side: DoubleSide });
}

export function gingiva(): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({ color: new Color("#c9767d"), roughness: 0.3, clearcoat: 0.62, clearcoatRoughness: 0.22, sheen: 1, sheenColor: new Color("#ffc2bd"), sheenRoughness: 0.4, transmission: 0.06, thickness: 0.45, attenuationColor: new Color("#e89aa0"), attenuationDistance: 0.8, side: DoubleSide });
}

export function nerve(): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({ color: new Color("#e7b45a"), roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2, emissive: new Color("#5b350c"), emissiveIntensity: 0.24, sheen: 0.5, sheenColor: new Color("#ffe0a0") });
}

export function layer(name: string): MeshPhysicalMaterial | null {
  if (name.startsWith("enamel")) { return enamel(true); }
  if (name.startsWith("dentin")) { return new MeshPhysicalMaterial({ color: new Color("#ecd8a6"), roughness: 0.45, clearcoat: 0.2 }); }
  if (name.startsWith("cementum")) { return new MeshPhysicalMaterial({ color: new Color("#e9e2d3"), roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.24 }); }
  if (name.startsWith("pulp") || name.startsWith("canal")) { return new MeshPhysicalMaterial({ color: new Color("#c23b48"), roughness: 0.4, emissive: new Color("#5a0d14"), emissiveIntensity: 0.4 }); }
  return null;
}

export function makeSeeThrough(material: MeshPhysicalMaterial, on: boolean, opacity: number): void {
  material.transparent = on;
  material.opacity = on ? opacity : 1;
  material.depthWrite = !on;
  material.needsUpdate = true;
}
```

### `src/lib/implants.ts`

```ts
/** Formato do corpo que vai dentro do osso. */
export type ImplantForm = "conico" | "cilindrico" | "basal" | "subperiosteo";

export type ImplantType = {
  id: string;
  label: string;
  form: ImplantForm;
  /** Diâmetro e comprimento típicos em mm. */
  diameter: number;
  length: number;
  /** Inclinação clínica típica em graus (zigomático, pterigoide). */
  tilt: number;
  jaws: ReadonlyArray<"upper" | "lower">;
  /** Posições FDI (1 a 8) em que o tipo é usado. */
  positions: ReadonlyArray<number>;
  note: string;
};

export type ImplantMaterial = { id: string; label: string; color: string; metal: boolean; onePieceOnly: boolean };

export type PlacedImplant = { type: string; material: string; crown: boolean };

const all = [1, 2, 3, 4, 5, 6, 7, 8];
const both = ["upper", "lower"] as const;

export const implantTypes: ReadonlyArray<ImplantType> = [
  { id: "conico", label: "Cônico · rosca", form: "conico", diameter: 4.1, length: 11.5, tilt: 0, jaws: both, positions: all, note: "Estabilidade primária · alvéolo pós-extração" },
  { id: "cilindrico", label: "Cilíndrico · rosca paralela", form: "cilindrico", diameter: 4.1, length: 10, tilt: 0, jaws: both, positions: all, note: "Osso denso · fresagem previsível" },
  { id: "estreito", label: "Estreito", form: "conico", diameter: 3.3, length: 11.5, tilt: 0, jaws: both, positions: [1, 2, 3, 4, 5], note: "Pouco espaço · incisivos" },
  { id: "largo", label: "Largo", form: "conico", diameter: 5, length: 10, tilt: 0, jaws: both, positions: [6, 7, 8], note: "Molares · alvéolo amplo" },
  { id: "curto", label: "Curto", form: "cilindrico", diameter: 5, length: 6, tilt: 0, jaws: both, positions: [4, 5, 6, 7, 8], note: "Pouca altura óssea · evita seio e nervo" },
  { id: "zigomatico", label: "Zigomático", form: "cilindrico", diameter: 4, length: 40, tilt: 40, jaws: ["upper"], positions: [4, 5, 6], note: "Maxila atrófica · ancora no osso zigomático" },
  { id: "pterigoide", label: "Pterigoide", form: "conico", diameter: 4, length: 18, tilt: 45, jaws: ["upper"], positions: [7, 8], note: "Túber da maxila · ancora na placa pterigoide" },
  { id: "basal", label: "Basal · discos", form: "basal", diameter: 7, length: 10, tilt: 0, jaws: both, positions: all, note: "Ancoragem cortical lateral" },
  { id: "subperiosteo", label: "Subperiosteal · ganchos", form: "subperiosteo", diameter: 4, length: 5, tilt: 0, jaws: both, positions: all, note: "Estrutura sobre o osso · sem rosca" },
];

export const implantMaterials: ReadonlyArray<ImplantMaterial> = [
  { id: "ti4", label: "Titânio grau 4", color: "#9ba1a8", metal: true, onePieceOnly: false },
  { id: "ti5", label: "Titânio grau 5", color: "#868c95", metal: true, onePieceOnly: false },
  { id: "tizr", label: "Titânio-zircônio", color: "#b0b2bd", metal: true, onePieceOnly: false },
  { id: "zirconia", label: "Zircônia · cerâmica", color: "#f3efe6", metal: false, onePieceOnly: true },
];

const position = (tooth: number): number => tooth % 10;
const jawOf = (tooth: number): "upper" | "lower" => (Math.floor(tooth / 10) <= 2 ? "upper" : "lower");

/**
 * Whether an implant type is used at a FDI tooth position.
 * @param typeId - Implant type id.
 * @param tooth - FDI number.
 * @returns True when the type fits that jaw and position.
 */
export function fitsTooth(typeId: string, tooth: number): boolean {
  const type = implantTypes.find((t) => t.id === typeId);
  if (type === undefined) { return false; }
  return type.jaws.includes(jawOf(tooth)) && type.positions.includes(position(tooth));
}

/**
 * Whether a material is made for an implant type (zircônia only as one-piece screw implants).
 * @param materialId - Material id.
 * @param typeId - Implant type id.
 * @returns True when the combination exists.
 */
export function fitsMaterial(materialId: string, typeId: string): boolean {
  const material = implantMaterials.find((m) => m.id === materialId);
  const type = implantTypes.find((t) => t.id === typeId);
  if (material === undefined || type === undefined) { return false; }
  if (!material.onePieceOnly) { return true; }
  return (type.form === "conico" || type.form === "cilindrico") && type.tilt === 0;
}

/**
 * Usual implant for a tooth position.
 * @param tooth - FDI number.
 * @returns Implant type id.
 */
export function recommendedImplant(tooth: number): string {
  const p = position(tooth);
  if (p <= 2) { return "estreito"; }
  if (p <= 5) { return "conico"; }
  return "largo";
}

/**
 * Typical crown width and height in mm for a FDI position.
 * @param tooth - FDI number.
 * @returns Width and height.
 */
export type CrownSize = { width: number; height: number };

export function crownSize(tooth: number): CrownSize {
  const upper = jawOf(tooth) === "upper";
  const table: Record<number, [number, number]> = upper
    ? { 1: [8.5, 10.5], 2: [6.5, 9], 3: [7.5, 10], 4: [7, 8.5], 5: [6.5, 7.5], 6: [10, 7.5], 7: [9, 7], 8: [8.5, 6.5] }
    : { 1: [5, 9], 2: [5.5, 9.5], 3: [7, 11], 4: [7, 8.5], 5: [7, 8], 6: [11, 7.5], 7: [10.5, 7], 8: [10, 7] };
  const [width, height] = table[position(tooth)] ?? [7, 8];
  const size: CrownSize = { width, height };
  return size;
}
```

### `src/lib/implant-placement.ts`

```ts
import { crownSize, implantTypes } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";

export type ImplantJaw = "upper" | "lower";

/**
 * @param tooth - FDI tooth number.
 * @returns The jaw that owns the implant; placing one never changes the opposite jaw.
 */
export function implantJaw(tooth: number): ImplantJaw {
  return Math.floor(tooth / 10) <= 2 ? "upper" : "lower";
}

/**
 * A crowned implant keeps the original crown visible. Without a crown, the original tooth is
 * treated as extracted. No coordinates or tooth geometry are changed by this state transition.
 * @param extracted - Teeth currently hidden from the arch.
 * @param tooth - FDI tooth receiving the implant.
 * @param crown - Whether the original crown remains visible.
 * @returns Updated extraction state without changing any tooth coordinates.
 */
export function extractionAfterImplant(extracted: ReadonlyArray<number>, tooth: number, crown: boolean): Array<number> {
  const without = extracted.filter((id) => id !== tooth);
  if (crown) { return without; }
  return without.includes(tooth) ? without : [...without, tooth].toSorted((a, b) => a - b);
}

/**
 * @param implants - Implants placed in either jaw.
 * @param jaw - Jaw being rendered.
 * @param manual - Whether the dentist explicitly selected Raízes.
 * @returns Transparency only for the affected jaw, unless Raízes was requested.
 */
export function implantXray(implants: Readonly<Record<number, PlacedImplant>>, jaw: ImplantJaw, manual: boolean): boolean {
  if (manual) { return true; }
  return Object.keys(implants).some((key) => implantJaw(Number(key)) === jaw);
}

/**
 * Closed crowns hide their internal connection; open crowns use a fixed translucent value.
 * @param open - Whether Coroa vazada is selected.
 * @returns One for closed crowns or 0.24 for open crowns.
 */
export function implantCrownOpacity(open: boolean): number {
  return open ? 0.24 : 1;
}

/**
 * Placing an implant never makes the gingiva transparent automatically; only Raízes does that.
 * @param manual - Whether the dentist explicitly selected Raízes.
 * @returns Whether gingival tissue is transparent.
 */
export function implantGingivaXray(manual: boolean): boolean {
  return manual;
}

export type ImplantConnection = {
  fixtureBottom: number;
  fixtureTop: number;
  abutmentBottom: number;
  abutmentTop: number;
  crownHeight: number;
};

/**
 * Millimetres relative to the cervical platform. The fixture goes into the bone (-Y); the short
 * connection enters the unchanged crown (+Y) and always ends below its incisal/occlusal surface.
 * @param tooth - FDI tooth number.
 * @param typeId - Chosen implant type.
 * @returns Fixture and connection limits relative to the cervical platform.
 */
export function implantConnection(tooth: number, typeId: string): ImplantConnection | null {
  const type = implantTypes.find((candidate) => candidate.id === typeId);
  if (type === undefined) { return null; }
  const crownHeight = crownSize(tooth).height;
  return {
    fixtureBottom: -type.length,
    fixtureTop: 0,
    abutmentBottom: 0,
    abutmentTop: Math.min(2.2, crownHeight * 0.24),
    crownHeight,
  };
}

/**
 * @param tooth - FDI tooth number.
 * @returns Tilt direction for angled fixtures: patient's right quadrants (1, 4) tilt to -1.
 */
export function implantSide(tooth: number): number {
  const quadrant = Math.floor(tooth / 10);
  return quadrant === 1 || quadrant === 4 ? -1 : 1;
}
```

### `src/lib/scan-crown.ts`

```ts
import { BufferAttribute, BufferGeometry } from "three";
import { toLocal } from "@/lib/tooth-reconstruction";
import type { ToothFrame } from "@/lib/tooth-reconstruction";

/** Exact crown surface copied from the original STL, expressed in the tooth's local frame. */
export type ScanCrown = {
  geometry: BufferGeometry;
  height: number;
  axis: [number, number];
};

function middle(values: Array<number>): number {
  const low = values[Math.floor(values.length * 0.05)] ?? 0;
  const high = values[Math.floor(values.length * 0.95)] ?? low;
  return (low + high) / 2;
}

/**
 * @param positions - Non-indexed STL positions, nine numbers per triangle.
 * @param faceTooth - FDI number assigned to each source triangle.
 * @param tooth - Requested FDI tooth.
 * @returns Original tooth triangles in arch coordinates, without transforms or generated vertices.
 */
export function extractArchCrownPositions(positions: ArrayLike<number>, faceTooth: Uint8Array, tooth: number): Float32Array | null {
  const source: Array<number> = [];
  for (let face = 0; face < faceTooth.length; face += 1) {
    if (faceTooth[face] !== tooth) { continue; }
    for (let offset = 0; offset < 9; offset += 1) { source.push(positions[face * 9 + offset] ?? 0); }
  }
  return source.length < 9 ? null : Float32Array.from(source);
}

/**
 * Extracts only the triangles assigned to one FDI tooth. No envelope, smoothing, filling or
 * procedural vertices are applied: every output coordinate comes from the patient's STL.
 * @param positions - Non-indexed STL positions, nine numbers per triangle.
 * @param faceTooth - FDI number assigned to each source triangle.
 * @param tooth - Requested FDI tooth.
 * @param frame - Cervical frame used only to rotate and centre the original coordinates.
 * @returns The unchanged scan surface in local coordinates, or null when the tooth is absent.
 */
export function extractScanCrown(positions: ArrayLike<number>, faceTooth: Uint8Array, tooth: number, frame: ToothFrame): ScanCrown | null {
  const source = extractArchCrownPositions(positions, faceTooth, tooth);
  if (source === null) { return null; }

  const local = toLocal(source, frame);
  const heights: Array<number> = [];
  for (let index = 2; index < local.length; index += 3) { heights.push(local[index] ?? 0); }
  heights.sort((a, b) => a - b);
  const base = heights[Math.floor(heights.length * 0.02)] ?? 0;
  let height = Number.NEGATIVE_INFINITY;
  const neckX: Array<number> = [];
  const neckY: Array<number> = [];
  for (let index = 2; index < local.length; index += 3) {
    const z = (local[index] ?? 0) - base;
    local[index] = z;
    height = Math.max(height, z);
  }
  for (let index = 0; index < local.length; index += 3) {
    if ((local[index + 2] ?? 0) > height * 0.18) { continue; }
    neckX.push(local[index] ?? 0);
    neckY.push(local[index + 1] ?? 0);
  }
  neckX.sort((a, b) => a - b);
  neckY.sort((a, b) => a - b);

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(local, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, height, axis: [middle(neckX), middle(neckY)] };
}
```

### `src/lib/tooth-reconstruction.ts`

```ts
import { crownSize } from "@/lib/implants";
import { buccolingual } from "@/lib/arch-teeth";

/** Closed triangle mesh in the tooth's own frame (millimetres). */
export type SolidMesh = { positions: Float32Array; index: Uint32Array };

/** Tooth frame: origin at the cervical centre, x mesiodistal, y buccal, z towards the biting surface. */
export type ToothFrame = { origin: [number, number, number]; x: [number, number, number]; y: [number, number, number]; z: [number, number, number] };

/** One reconstructed tooth: crown filled like plaster in its mould, fitted root and pulp. */
export type ToothSolid = {
  tooth: number;
  frame: ToothFrame;
  full: SolidMesh;
  crown: SolidMesh;
  pulp: SolidMesh;
  rootModel: "fino" | "grosso";
  rootScale: number;
  rootLength: number;
  crownHeight: number;
  cervicalRadius: number;
  /** Long axis position in the frame's xy plane. */
  axis: [number, number];
};

export const SEGMENTS = 48;
const CROWN_ROWS = 24;
const ROOT_ROWS = 20;
const DOME_ROWS = 4;
// Colo típico em relação à média das larguras mesiodistal e vestíbulo-lingual da coroa.
const NECK = 1.04;

type Row = { z: number; r: Float64Array };

/**
 * Builds the tooth frame from its cervical site.
 * @param origin - Cervical centre in scan millimetres.
 * @param theta - Arch angle of the tooth around the arch centre.
 * @param upper - Upper teeth point down the scan z axis.
 * @returns Right-handed frame with z towards the biting surface.
 */
export function toothFrame(origin: [number, number, number], theta: number, upper: boolean): ToothFrame {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  return upper
    ? { origin, x: [-s, c, 0], y: [c, s, 0], z: [0, 0, -1] }
    : { origin, x: [s, -c, 0], y: [c, s, 0], z: [0, 0, 1] };
}

/**
 * Typical number of roots by FDI tooth.
 * @param tooth - FDI number.
 * @returns One, two or three.
 */
export function rootCount(tooth: number): number {
  const position = tooth % 10;
  const upper = Math.floor(tooth / 10) <= 2;
  if (position >= 6) { return upper ? 3 : 2; }
  if (upper && position === 4) { return 2; }
  return 1;
}

/**
 * Typical root length in millimetres by FDI tooth.
 * @param tooth - FDI number.
 * @returns Root length before proportional scaling.
 */
export function typicalRootLength(tooth: number): number {
  const upper = Math.floor(tooth / 10) <= 2;
  const table = upper ? [0, 13, 13, 17, 14, 14, 13, 12.5, 11.5] : [0, 12.5, 13, 16, 14, 14, 13.5, 13, 11.5];
  return table[tooth % 10] ?? 13;
}

function lobeAngles(tooth: number): Array<number> {
  const count = rootCount(tooth);
  if (count === 3) { return [Math.PI / 3, (2 * Math.PI) / 3, (3 * Math.PI) / 2]; }
  if (count === 2 && Math.floor(tooth / 10) <= 2) { return [Math.PI / 2, -Math.PI / 2]; }
  if (count === 2) { return [0, Math.PI]; }
  return [];
}

const pick = (v: Array<number>, q: number): number => v[Math.floor((v.length - 1) * q)] ?? 0;

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function fillCircular(r: Float64Array): boolean {
  const known: Array<number> = [];
  for (let k = 0; k < SEGMENTS; k++) { if ((r[k] ?? 0) > 0) { known.push(k); } }
  if (known.length === 0) { return false; }
  for (let k = 0; k < SEGMENTS; k++) {
    if ((r[k] ?? 0) > 0) { continue; }
    let prev = known.at(-1) ?? 0;
    let next = known[0] ?? 0;
    for (const q of known) { if (q < k) { prev = q; } }
    for (let i = known.length - 1; i >= 0; i--) { const q = known[i] ?? 0; if (q > k) { next = q; } }
    const span = (next - prev + SEGMENTS) % SEGMENTS || SEGMENTS;
    const t = ((k - prev + SEGMENTS) % SEGMENTS) / span;
    r[k] = (r[prev] ?? 0) * (1 - t) + (r[next] ?? 0) * t;
  }
  return true;
}

// Esmeril virtual: média ponderada com os vizinhos em volta e acima/abaixo, sem mexer nos polos.
function grind(rows: Array<Row>, passes: number): void {
  for (let p = 0; p < passes; p++) {
    const copy = rows.map((row) => Float64Array.from(row.r));
    for (let j = 1; j < rows.length - 1; j++) {
      const row = rows[j];
      if (row === undefined) { continue; }
      for (let k = 0; k < SEGMENTS; k++) {
        const c = copy[j]?.[k] ?? 0;
        const l = copy[j]?.[(k + SEGMENTS - 1) % SEGMENTS] ?? c;
        const rr = copy[j]?.[(k + 1) % SEGMENTS] ?? c;
        const u = copy[j + 1]?.[k] ?? c;
        const d = copy[j - 1]?.[k] ?? c;
        row.r[k] = c * 0.5 + (l + rr + u + d) * 0.125;
      }
    }
  }
}

function buildMesh(rows: Array<Row>, bottom: number, top: number, cx: number, cy: number): SolidMesh {
  const ringCount = rows.length;
  const positions = new Float32Array((ringCount * SEGMENTS + 2) * 3);
  positions.set([cx, cy, bottom], 0);
  rows.forEach((row, j) => {
    for (let k = 0; k < SEGMENTS; k++) {
      const a = (k / SEGMENTS) * Math.PI * 2;
      const r = row.r[k] ?? 0;
      positions.set([cx + Math.cos(a) * r, cy + Math.sin(a) * r, row.z], (1 + j * SEGMENTS + k) * 3);
    }
  });
  const topIndex = 1 + ringCount * SEGMENTS;
  positions.set([cx, cy, top], topIndex * 3);
  const index: Array<number> = [];
  const v = (j: number, k: number): number => 1 + j * SEGMENTS + (k % SEGMENTS);
  for (let k = 0; k < SEGMENTS; k++) { index.push(0, v(0, k + 1), v(0, k)); }
  for (let j = 0; j < ringCount - 1; j++) {
    for (let k = 0; k < SEGMENTS; k++) {
      index.push(v(j, k), v(j, k + 1), v(j + 1, k + 1), v(j, k), v(j + 1, k + 1), v(j + 1, k));
    }
  }
  for (let k = 0; k < SEGMENTS; k++) { index.push(topIndex, v(ringCount - 1, k), v(ringCount - 1, k + 1)); }
  const mesh: SolidMesh = { positions, index: Uint32Array.from(index) };
  if (signedVolume(mesh) < 0) {
    for (let i = 0; i < mesh.index.length; i += 3) { const t = mesh.index[i + 1] ?? 0; mesh.index[i + 1] = mesh.index[i + 2] ?? 0; mesh.index[i + 2] = t; }
  }
  return mesh;
}

/**
 * Signed volume of a closed mesh (positive when faces point outwards).
 * @param mesh - Closed triangle mesh.
 * @returns Volume in cubic millimetres.
 */
export function signedVolume(mesh: SolidMesh): number {
  let volume = 0;
  const p = mesh.positions;
  for (let i = 0; i < mesh.index.length; i += 3) {
    const a = (mesh.index[i] ?? 0) * 3;
    const b = (mesh.index[i + 1] ?? 0) * 3;
    const c = (mesh.index[i + 2] ?? 0) * 3;
    const ax = p[a] ?? 0, ay = p[a + 1] ?? 0, az = p[a + 2] ?? 0;
    const bx = p[b] ?? 0, by = p[b + 1] ?? 0, bz = p[b + 2] ?? 0;
    const cx = p[c] ?? 0, cy = p[c + 1] ?? 0, cz = p[c + 2] ?? 0;
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

function merge(meshes: Array<SolidMesh>): SolidMesh {
  const total = meshes.reduce((a, m) => a + m.positions.length, 0);
  const faces = meshes.reduce((a, m) => a + m.index.length, 0);
  const positions = new Float32Array(total);
  const index = new Uint32Array(faces);
  let pOff = 0;
  let iOff = 0;
  for (const m of meshes) {
    positions.set(m.positions, pOff);
    for (let i = 0; i < m.index.length; i++) { index[iOff + i] = (m.index[i] ?? 0) + pOff / 3; }
    pOff += m.positions.length;
    iOff += m.index.length;
  }
  return { positions, index };
}

// Raiz separada a partir da furca: tubo que afina até o ápice e diverge levemente.
function rootTube(cx: number, cy: number, angle: number, offset: number, radius: number, top: number, length: number, p: number, q: number): SolidMesh {
  const rows: Array<Row> = [];
  const centres: Array<[number, number]> = [];
  for (let i = 0; i < ROOT_ROWS; i++) {
    const t = i / ROOT_ROWS;
    const taper = Math.max(0.05, (1 - t ** p) ** q);
    rows.push({ z: top - t * length, r: new Float64Array(SEGMENTS).fill(radius * taper) });
    const spread = offset * (1 + 1.25 * t);
    centres.push([cx + Math.cos(angle) * spread, cy + Math.sin(angle) * spread]);
  }
  rows.reverse();
  centres.reverse();
  const mesh = buildMesh(rows, top - length, top + 0.3, 0, 0);
  const ringCount = rows.length;
  for (let j = 0; j < ringCount; j++) {
    const [ox, oy] = centres[j] ?? [cx, cy];
    for (let k = 0; k < SEGMENTS; k++) {
      const v = (1 + j * SEGMENTS + k) * 3;
      mesh.positions[v] = (mesh.positions[v] ?? 0) + ox;
      mesh.positions[v + 1] = (mesh.positions[v + 1] ?? 0) + oy;
    }
  }
  const apex = centres[0] ?? [cx, cy];
  mesh.positions[0] = apex[0];
  mesh.positions[1] = apex[1];
  const lastTop = centres[ringCount - 1] ?? [cx, cy];
  mesh.positions[(1 + ringCount * SEGMENTS) * 3] = lastTop[0];
  mesh.positions[(1 + ringCount * SEGMENTS) * 3 + 1] = lastTop[1];
  return mesh;
}

/**
 * Converts scan points to the tooth frame.
 * @param points - xyz triples in scan millimetres.
 * @param frame - Tooth frame.
 * @returns xyz triples in the tooth frame.
 */
export function toLocal(points: ArrayLike<number>, frame: ToothFrame): Float32Array {
  const out = new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 3) {
    const dx = (points[i] ?? 0) - frame.origin[0];
    const dy = (points[i + 1] ?? 0) - frame.origin[1];
    const dz = (points[i + 2] ?? 0) - frame.origin[2];
    out[i] = dx * frame.x[0] + dy * frame.x[1] + dz * frame.x[2];
    out[i + 1] = dx * frame.y[0] + dy * frame.y[1] + dz * frame.y[2];
    out[i + 2] = dx * frame.z[0] + dy * frame.z[1] + dz * frame.z[2];
  }
  return out;
}

/**
 * Reconstructs a solid tooth from the crown surface of a scan: the outer envelope of every
 * height slab fills the crown like plaster poured in a mould (no hollows, no inner side), a
 * typical root is chosen thin or thick, scaled proportionally to the measured neck and joined
 * exactly on the cervical ring, and the joint is ground smooth.
 * @param local - Crown vertices in the tooth frame.
 * @param tooth - FDI number.
 * @param frame - Tooth frame kept with the result.
 * @returns The solid, or null when the crown is too small to rebuild.
 */
export function reconstructTooth(local: Float32Array, tooth: number, frame: ToothFrame): ToothSolid | null {
  const zs: Array<number> = [];
  for (let i = 2; i < local.length; i += 3) { const z = local[i] ?? 0; if (z > -1) { zs.push(z); } }
  if (zs.length < 30) { return null; }
  const sortedZ = zs.toSorted((a, b) => a - b);
  const height = sortedZ[Math.floor(sortedZ.length * 0.98)] ?? 0;
  if (height < 1.5) { return null; }
  const xs: Array<number> = [];
  const ys: Array<number> = [];
  for (let i = 0; i < local.length; i += 3) {
    const z = local[i + 2] ?? 0;
    if (z >= height * 0.4 && z <= height) { xs.push(local[i] ?? 0); ys.push(local[i + 1] ?? 0); }
  }
  if (xs.length < 10) { return null; }
  const sx = xs.toSorted((a, b) => a - b);
  const sy = ys.toSorted((a, b) => a - b);
  // Eixo no centro da silhueta oclusal (mais completa que as paredes do escaneamento).
  const cx = (pick(sx, 0.04) + pick(sx, 0.96)) / 2;
  const cy = (pick(sy, 0.04) + pick(sy, 0.96)) / 2;

  const crown: Array<Row> = [];
  const step = height / (CROWN_ROWS - 1);
  for (let j = 0; j < CROWN_ROWS; j++) { crown.push({ z: j * step * 0.97, r: new Float64Array(SEGMENTS) }); }
  for (let i = 0; i < local.length; i += 3) {
    const z = local[i + 2] ?? 0;
    if (z < -1 || z > height * 1.02) { continue; }
    const dx = (local[i] ?? 0) - cx;
    const dy = (local[i + 1] ?? 0) - cy;
    const r = Math.hypot(dx, dy);
    const k = Math.floor((((Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2)) * SEGMENTS) % SEGMENTS;
    const j0 = Math.max(0, Math.floor(z / step - 0.75));
    const j1 = Math.min(CROWN_ROWS - 1, Math.ceil(z / step + 0.75));
    for (let j = j0; j <= j1; j++) {
      const row = crown[j];
      if (row !== undefined && r > (row.r[k] ?? 0)) { row.r[k] = r; }
    }
  }
  // Gesso de cima para baixo: setor sem parede (ou com parede rasa) herda a fatia de cima.
  const topRow = crown.findLastIndex((row) => row.r.some((v) => v > 0));
  if (topRow < 0) { return null; }
  for (let j = topRow - 1; j >= 0; j--) {
    const row = crown[j];
    const above = crown[j + 1];
    if (row === undefined || above === undefined) { continue; }
    for (let k = 0; k < SEGMENTS; k++) {
      const up = above.r[k] ?? 0;
      if ((row.r[k] ?? 0) < up * 0.75) { row.r[k] = Math.max(row.r[k] ?? 0, up * 0.97); }
    }
  }
  for (let j = 0; j <= topRow; j++) { fillCircular(crown[j]?.r ?? new Float64Array(SEGMENTS)); }
  for (let j = topRow + 1; j < CROWN_ROWS; j++) { crown[j]?.r.set(crown[topRow]?.r ?? new Float64Array(SEGMENTS)); }
  // Sem saliências soltas: cada setor fica perto da mediana da própria fatia.
  for (const row of crown) {
    const med = [...row.r].toSorted((x, y) => x - y)[Math.floor(SEGMENTS / 2)] ?? 0;
    for (let k = 0; k < SEGMENTS; k++) { row.r[k] = Math.max(med * 0.55, Math.min(row.r[k] ?? 0, med * 1.3)); }
  }
  // Sem abas: nenhuma fatia cresce de repente em relação à de baixo.
  for (let j = 1; j < CROWN_ROWS; j++) {
    const row = crown[j];
    const below = crown[j - 1];
    if (row === undefined || below === undefined) { continue; }
    const upperHalf = row.z > height * 0.6;
    for (let k = 0; k < SEGMENTS; k++) { row.r[k] = Math.min(row.r[k] ?? 0, upperHalf ? (below.r[k] ?? 0) * 1.02 + 0.04 : (below.r[k] ?? 0) * 1.1 + 0.25); }
  }
  // Colo: a junção amelocementária é mais estreita que o equador da coroa.
  const neckRows = Math.max(2, Math.round(CROWN_ROWS * 0.35));
  const cervical = Float64Array.from(crown[neckRows]?.r ?? new Float64Array(SEGMENTS)).map((v) => v * 0.82);
  for (let j = 0; j < neckRows; j++) {
    const row = crown[j];
    if (row === undefined) { continue; }
    const t = smoothstep(0, 1, j / neckRows);
    for (let k = 0; k < SEGMENTS; k++) { row.r[k] = (cervical[k] ?? 0) * (1 - t) + (crown[neckRows]?.r[k] ?? 0) * t; }
  }
  const cervicalRadius = cervical.reduce((a, b) => a + b, 0) / SEGMENTS;

  const width = crownSize(tooth).width;
  const ratio = (2 * cervicalRadius) / (((width + buccolingual(tooth)) / 2) * NECK);
  const rootModel: "fino" | "grosso" = ratio >= 1 ? "grosso" : "fino";
  const rootScale = Math.max(0.82, Math.min(1.18, Math.sqrt(ratio)));
  const rootLength = typicalRootLength(tooth) * rootScale;
  const [p, q] = rootModel === "grosso" ? [2.2, 0.55] : [1.5, 0.8];
  const lobes = lobeAngles(tooth);
  const furcation = lobes.length === 0 ? 1 : 0.22;
  const root: Array<Row> = [];
  for (let i = ROOT_ROWS - 1; i >= 1; i--) {
    const t = (i / ROOT_ROWS) * furcation;
    const taper = lobes.length === 0 ? Math.max(0.04, (1 - t ** p) ** q) : 1 - 0.35 * smoothstep(0, 1, t / furcation);
    const r = new Float64Array(SEGMENTS);
    for (let k = 0; k < SEGMENTS; k++) { r[k] = (cervical[k] ?? cervicalRadius) * taper; }
    root.push({ z: -t * rootLength, r });
  }
  const separate: Array<SolidMesh> = [];
  const separatePulp: Array<SolidMesh> = [];
  const neck = cervicalRadius * 0.75;
  for (const angle of lobes) {
    const k = Math.round((((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2)) * SEGMENTS) % SEGMENTS;
    const reach = (cervical[k] ?? cervicalRadius) * 0.55;
    const radius = neck * (lobes.length === 3 ? 0.5 : 0.58);
    const top = -furcation * rootLength * 0.55;
    const length = rootLength * (1 - furcation * 0.55);
    separate.push(rootTube(cx, cy, angle, reach, radius, top, length, p, q));
    separatePulp.push(rootTube(cx, cy, angle, reach, radius * 0.3, top, length * 0.94, p, q));
  }
  const last = crown[CROWN_ROWS - 1];
  const dome: Array<Row> = [];
  const topZ = height * 1.02;
  for (let d = 1; d <= DOME_ROWS; d++) {
    const u = d / (DOME_ROWS + 1);
    const r = new Float64Array(SEGMENTS);
    for (let k = 0; k < SEGMENTS; k++) { r[k] = (last?.r[k] ?? 0) * Math.sqrt(1 - u * u); }
    dome.push({ z: (last?.z ?? height) + (topZ - (last?.z ?? height)) * u, r });
  }
  const fullRows = [...root, ...crown, ...dome].map((row) => ({ z: row.z, r: Float64Array.from(row.r) }));
  grind(fullRows, 3);
  const trunk = buildMesh(fullRows, -rootLength * furcation * 1.02, topZ + 0.2, cx, cy);
  const full = separate.length === 0 ? trunk : merge([trunk, ...separate]);

  const crownRows = [...crown, ...dome].map((row) => ({ z: row.z, r: Float64Array.from(row.r) }));
  grind(crownRows, 3);
  const crownMesh = buildMesh(crownRows, -0.4, topZ + 0.2, cx, cy);

  const pulpRows = fullRows.flatMap((row) => (row.z <= height * 0.62 ? [{ z: row.z, r: row.r.map((v) => v * (row.z >= 0 ? 0.36 : 0.3)) }] : []));
  const pulpTrunk = buildMesh(pulpRows, -rootLength * furcation * 0.96, height * 0.66, cx, cy);
  const pulp = separatePulp.length === 0 ? pulpTrunk : merge([pulpTrunk, ...separatePulp]);
  return { tooth, frame, full, crown: crownMesh, pulp, rootModel, rootScale, rootLength, crownHeight: height, cervicalRadius, axis: [cx, cy] };
}

/**
 * Reconstructs every identified tooth of a jaw at once.
 * @param positions - Non-indexed scan vertex positions (9 numbers per triangle).
 * @param faceTooth - FDI per triangle (0 = none).
 * @param sites - Cervical centre and arch angle per tooth.
 * @param upper - Upper jaw.
 * @returns Solids keyed by FDI number.
 */
export function reconstructArch(positions: ArrayLike<number>, faceTooth: Uint8Array, sites: ReadonlyArray<{ tooth: number; position: [number, number, number]; theta: number }>, upper: boolean): Map<number, ToothSolid> {
  const buckets = new Map<number, Array<number>>();
  for (let f = 0; f < faceTooth.length; f++) {
    const t = faceTooth[f] ?? 0;
    if (t === 0) { continue; }
    const list = buckets.get(t) ?? [];
    for (let k = 0; k < 9; k++) { list.push(positions[f * 9 + k] ?? 0); }
    buckets.set(t, list);
  }
  const out = new Map<number, ToothSolid>();
  for (const site of sites) {
    const points = buckets.get(site.tooth);
    if (points === undefined) { continue; }
    const frame = toothFrame(site.position, site.theta, upper);
    const solid = reconstructTooth(toLocal(points, frame), site.tooth, frame);
    if (solid !== null) { out.set(site.tooth, solid); }
  }
  return out;
}
```

### `src/lib/tooth-render.ts`

```ts
import { z } from "zod";

/** Yaw angles (degrees) of the realistic render set: one subdivision every 90°, i.e. every 45°. */
export const RENDER_YAWS = [0, 45, 90, 135, 180, 225, 270, 315] as const;

/** One render of the isolated tooth: 8 around it, then crown top and root tip. */
export type ToothView = { yaw: number; pitch: number; label: string };

const TILT = 80;

/** The 10 views the owner chose: every 45° around, plus crown top and root tip. */
export const TOOTH_VIEWS: ReadonlyArray<ToothView> = [
  ...RENDER_YAWS.map((yaw) => ({ yaw, pitch: 0, label: `${String(yaw)}°` })),
  { yaw: 0, pitch: TILT, label: "Topo da coroa" },
  { yaw: 0, pitch: -TILT, label: "Ponta da raiz" },
];

/** Pearl white of the isolated tooth panel. */
export const PEARL = "#f6f3ee";

/**
 * Picks the rendered view closest to the current rotation, including top and root tip.
 * @param yaw - Current yaw in degrees.
 * @param pitch - Current tilt in degrees; past 55° the top or tip view wins.
 * @returns Index into TOOTH_VIEWS.
 */
export function nearestToothView(yaw: number, pitch: number): number {
  if (pitch >= 55) { return 8; }
  if (pitch <= -55) { return 9; }
  return nearestView(yaw);
}

/**
 * Picks the rendered view closest to the current rotation.
 * @param yaw - Current yaw in degrees, any range.
 * @returns Index into RENDER_YAWS.
 */
export function nearestView(yaw: number): number {
  const a = ((yaw % 360) + 360) % 360;
  let best = 0;
  let gap = Number.POSITIVE_INFINITY;
  RENDER_YAWS.forEach((v, i) => {
    const d = Math.min(Math.abs(a - v), 360 - Math.abs(a - v));
    if (d < gap) { gap = d; best = i; }
  });
  return best;
}

/**
 * Typical root anatomy wording per FDI tooth, used to guide the render.
 * @param tooth - FDI number.
 * @returns Short root description.
 */
export function rootWording(tooth: number): string {
  const q = Math.floor(tooth / 10);
  const n = tooth % 10;
  const upper = q === 1 || q === 2;
  if (n >= 6) { return upper ? "three clearly separated divergent roots (mesiobuccal, distobuccal, palatal) splitting just below the neck like a tripod" : "two clearly separated roots, mesial and distal, with an open furcation just below the neck"; }
  if (n === 4 && upper) { return "two roots, buccal and palatal, separating in the apical half"; }
  return "one single conical root tapering to a rounded apex";
}

export const MAX_VIEW_CHARS = 4_000_000;

export const toothViewInput = z.object({
  token: z.string().min(16).max(400),
  tooth: z.number().int().min(11).max(48),
  yaw: z.number().int().min(0).max(359),
  pitch: z.number().int().min(-90).max(90),
  canal: z.boolean(),
  image: z.string().startsWith("data:image/png;base64,").max(MAX_VIEW_CHARS),
});

/**
 * Prompt that turns one 3D capture into a realistic render without changing its shape or pose.
 * @param tooth - FDI number.
 * @param canal - Show the root canal in red through translucent tooth.
 * @returns Prompt text.
 */
export function toothRenderPrompt(tooth: number, canal: boolean): string {
  const inside = canal
    ? "The whole tooth is softly translucent like polished glass porcelain, revealing a rounded red pulp chamber and red root canals running down each root to the apex."
    : "Closed, solid and opaque.";
  return `Photorealistic render of the single human tooth in this capture, FDI ${String(tooth)}, as a polished pearl-white porcelain sculpture. Keep the same orientation, camera angle, real cusp layout and proportions. Reconstruct a continuous smooth crown surface from the scanned crown: remove only STL scan holes, torn or jagged edges, floating fragments and other digitisation artifacts. Do not substitute a generic stock crown or change healthy dental anatomy. Crown and root share one continuous pearl-white glossy porcelain with soft nacre sheen. Root: ${rootWording(tooth)}, rounded and smooth, perfectly fused to the crown at the neck with no step, seam or gap, tapering naturally. ${inside} No gingiva. Plain soft dark studio background, gentle shadow. No text, no labels, no instruments.`;
}
```

### `src/test/implants.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { crownSize, fitsMaterial, fitsTooth, recommendedImplant } from "@/lib/implants";

describe("implantes por posição", () => {
  it("zigomático e pterigoide só na maxila, nas posições próprias", () => {
    expect(fitsTooth("zigomatico", 16)).toBe(true);
    expect(fitsTooth("zigomatico", 46)).toBe(false);
    expect(fitsTooth("zigomatico", 11)).toBe(false);
    expect(fitsTooth("pterigoide", 27)).toBe(true);
    expect(fitsTooth("pterigoide", 37)).toBe(false);
  });
  it("estreito nos incisivos, largo nos molares", () => {
    expect(recommendedImplant(11)).toBe("estreito");
    expect(recommendedImplant(44)).toBe("conico");
    expect(recommendedImplant(36)).toBe("largo");
    expect(fitsTooth("largo", 11)).toBe(false);
  });
  it("zircônia só em implante de rosca reto", () => {
    expect(fitsMaterial("zirconia", "conico")).toBe(true);
    expect(fitsMaterial("zirconia", "zigomatico")).toBe(false);
    expect(fitsMaterial("zirconia", "subperiosteo")).toBe(false);
    expect(fitsMaterial("ti4", "zigomatico")).toBe(true);
  });
  it("coroa do molar é mais larga que a do incisivo lateral", () => {
    expect(crownSize(16).width).toBeGreaterThan(crownSize(12).width);
  });
});
```

### `src/test/implant-placement.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { extractionAfterImplant, implantConnection, implantCrownOpacity, implantGingivaXray, implantJaw, implantSide, implantXray } from "@/lib/implant-placement";

const implant = { type: "conico", material: "ti4", crown: true };

describe("colocação do implante sem deformar a arcada", () => {
  it("com coroa, mantém o dente original visível", () => {
    expect(extractionAfterImplant([11, 16], 11, true)).toEqual([16]);
  });

  it("sem coroa, mantém somente o espaço do dente", () => {
    expect(extractionAfterImplant([16], 11, false)).toEqual([11, 16]);
  });

  it("a conexão termina dentro da coroa e o corpo fica abaixo do colo", () => {
    for (const tooth of [11, 41, 16, 46]) {
      const connection = implantConnection(tooth, "conico");
      expect(connection).not.toBeNull();
      if (connection === null) { continue; }
      expect(connection.fixtureTop).toBe(0);
      expect(connection.fixtureBottom).toBeLessThan(0);
      expect(connection.abutmentBottom).toBe(0);
      expect(connection.abutmentTop).toBeGreaterThan(0);
      expect(connection.abutmentTop).toBeLessThan(connection.crownHeight);
    }
  });

  it("um implante superior não muda a transparência da arcada inferior", () => {
    const upper = { 11: implant };
    expect(implantXray(upper, "upper", false)).toBe(true);
    expect(implantXray(upper, "lower", false)).toBe(false);
    expect(implantJaw(11)).toBe("upper");
  });

  it("um implante inferior não muda a transparência da arcada superior", () => {
    const lower = { 41: implant };
    expect(implantXray(lower, "lower", false)).toBe(true);
    expect(implantXray(lower, "upper", false)).toBe(false);
    expect(implantJaw(41)).toBe("lower");
  });

  it("o botão Raízes continua valendo para as duas arcadas", () => {
    expect(implantXray({}, "upper", true)).toBe(true);
    expect(implantXray({}, "lower", true)).toBe(true);
  });
});

describe("coroa e gengiva na emergência do implante", () => {
  it("a coroa fechada é opaca e a vazada usa 24% de opacidade", () => {
    expect(implantCrownOpacity(false)).toBe(1);
    expect(implantCrownOpacity(true)).toBe(0.24);
  });

  it("colocar implante não torna a gengiva transparente automaticamente", () => {
    expect(implantGingivaXray(false)).toBe(false);
    expect(implantGingivaXray(true)).toBe(true);
  });
});

describe("implantSide", () => {
  it("inclina para lados opostos à direita e à esquerda do paciente", () => {
    expect(implantSide(16)).toBe(-1);
    expect(implantSide(46)).toBe(-1);
    expect(implantSide(26)).toBe(1);
    expect(implantSide(36)).toBe(1);
  });
});
```

### `src/test/scan-crown.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { extractArchCrownPositions, extractScanCrown } from "@/lib/scan-crown";
import { toothFrame, toLocal } from "@/lib/tooth-reconstruction";

const frame = toothFrame([4, -2, 8], 0.7, true);

// Two asymmetric triangles: only the first belongs to the requested molar.
const positions = Float32Array.from([
  2, 3, 1,
  7, 4, 2,
  3, 9, 5,
  20, 20, 20,
  24, 20, 20,
  20, 24, 20,
]);

describe("coroa original do escaneamento", () => {
  it("copia os vértices reais do dente sem reconstruir ou arredondar a forma", () => {
    const crown = extractScanCrown(positions, new Uint8Array([16, 13]), 16, frame);
    expect(crown).not.toBeNull();
    if (crown === null) { return; }
    const actual = crown.geometry.getAttribute("position").array;
    const expected = toLocal(positions.slice(0, 9), frame);
    const base = Math.min(expected[2] ?? 0, expected[5] ?? 0, expected[8] ?? 0);
    expected[2] = (expected[2] ?? 0) - base;
    expected[5] = (expected[5] ?? 0) - base;
    expected[8] = (expected[8] ?? 0) - base;
    expect(Array.from(actual)).toEqual(Array.from(expected));
    expect(actual).toHaveLength(9);
    crown.geometry.dispose();
  });

  it("não mistura triângulos de outro dente", () => {
    const crown = extractScanCrown(positions, new Uint8Array([16, 13]), 13, frame);
    expect(crown).not.toBeNull();
    if (crown === null) { return; }
    const actual = crown.geometry.getAttribute("position").array;
    const expected = toLocal(positions.slice(9), frame);
    const base = Math.min(expected[2] ?? 0, expected[5] ?? 0, expected[8] ?? 0);
    expected[2] = (expected[2] ?? 0) - base;
    expected[5] = (expected[5] ?? 0) - base;
    expected[8] = (expected[8] ?? 0) - base;
    expect(Array.from(actual)).toEqual(Array.from(expected));
    crown.geometry.dispose();
  });

  it("não inventa uma coroa quando o dente não foi delimitado", () => {
    expect(extractScanCrown(positions, new Uint8Array([0, 0]), 16, frame)).toBeNull();
  });

  it("a coroa usada com o implante conserva as coordenadas originais na arcada", () => {
    const crown = extractArchCrownPositions(positions, new Uint8Array([16, 13]), 16);
    expect(crown).not.toBeNull();
    expect(Array.from(crown ?? [])).toEqual(Array.from(positions.slice(0, 9)));
  });
});
```
