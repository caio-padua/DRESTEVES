# PaxMed Odonto | Eixo do implante, encaixe da coroa e vistas do dente

**Entrega para revisão de engenharia por Caio, Gemini e Lovable.** Base do GitHub conferida em `7f8edd78c30caab532ca1947aed9d6e6ac655ab6`, na branch `main` de `caio-padua/DRESTEVES`. A implementação foi preparada em cópia local. [Abrir a revisão de origem](https://github.com/caio-padua/DRESTEVES/tree/7f8edd78c30caab532ca1947aed9d6e6ac655ab6)

## Resposta ao Caio

Sim. Numa coroa parafusada de canal reto, o eixo usado para desenhar o pilar precisa acompanhar a plataforma escolhida, e o arquivo exportado precisa conter tanto o alojamento do componente quanto o acesso ao parafuso. O contorno de um dente permite sugerir uma posição para o planejamento. Quando já existe um implante, a sua posição e a orientação da conexão podem ser recuperadas registrando o scanbody escaneado com a biblioteca CAD correspondente. A geometria do componente e a rotação ao redor do próprio eixo importam, principalmente se o encaixe tem uma face plana, chave ou hexágono. [Fluxo digital Variobase, seção 2.2](https://www.straumann.com/content/dam/media-center/straumann/pt/documents/brochure/technical-information/702087-pt_low.pdf#page=19)

## Auditoria do comportamento existente

| Ponto | O que foi possível verificar |
|---|---|
| Painéis 2 e 3 na tela publicada | Com o dente 11 em mesial, giro 85° e inclinação −8°, selecionei Apical na ficha. A ficha mudou e o giro e a inclinação do painel 2 ficaram iguais. Devolvi a seleção a Mesial. O commit de publicação do domínio não estava identificado na tela. |
| Origem lateral do cabeçote | Em `filled-tooth.ts`, `scanImplantSeat` já obtinha o contorno da **coroa preenchida**. A largura e a profundidade vinham de percentis da faixa cervical. Uma extensão palatina residual pode deslocar esse cálculo. O print de perfil só permite apontar a região a investigar. |
| Eixo e altura | No percurso do escaneamento, a direção inicial no referencial local era `[0, 0, 1]`. A transformação para a arcada não estimava a inclinação individual da coroa. A distância inicial de 2 mm era aplicada no sentido apical a partir do colo estimado. Essa constante do protótipo não mede a altura óssea. |
| Gengiva, aba e lente | A base atual já contém a trava cervical na suavização, proteção palatina, colar com dois raios e a transformação compartilhada da lente que recompõe o Z da base. Aplicar novamente os arquivos do commit antigo sobrescreveria evolução posterior. A anatomia visível do 11 do Caio ainda precisa ser comparada com o STL original. |
| Encaixe e canal | A opção Coroa vazada alterava a transparência. O modelo de implante era paramétrico. O render da rosca e do pilar não removia material do STL da coroa. |

## Implementação entregue

1. **Estimativa por dente.** Na coroa reconstruída, analisar até oito faixas de altura. Em cada faixa, usar os percentis 10 e 90 de X e Y. Estimar a inclinação pela mediana das inclinações entre pares de centros e extrapolar o centro para a base cervical. Exigir pelo menos quatro faixas utilizáveis. Quando faltam faixas ou a inclinação estimada ultrapassa 45°, usar o referencial anterior. As porcentagens e esse limite são parâmetros de engenharia deste protótipo. A técnica não identifica automaticamente a junção cemento-esmalte ou o cíngulo.
2. **Ajuste e inspeção.** A arcada escaneada e o dente isolado usam o mesmo assentamento e os mesmos deslocamentos. Ajustar X, Y e altura em passos de 0,1 mm e as duas inclinações em passos de 1°. Na coroa transparente, a linha acompanha o eixo. O marcador mostra a última interseção desse eixo com a superfície reconstruída. Ao informar o diâmetro, o guia passa a exibir a largura correspondente.
3. **Seis vistas em um clique.** Os controles dos painéis 2 e 3 compartilham a ação de escolher face. A orientação depende do quadrante e as nomenclaturas variam conforme o dente. A vista apical permite conferir a plataforma por baixo.
4. **Exportação booleana.** Gerar o sólido da coroa menos o volume do encaixe e menos o cilindro passante. O corte acontece no referencial compartilhado. O motor valida a interseção das peças e recusa entradas inválidas ou um resultado dividido em partes. Exporta o resultado em milímetros na posição da arcada original.

### Entradas exatas da exportação

| Entrada | Convenção |
|---|---|
| Coroa em STL | Sólido fechado e orientado da coroa escolhida, na posição original da arcada, em mm. O STL fornecido deve corresponder à coroa exibida se o objetivo for comparar a saída indicada na tela com a da peça. A interface atual solicita essa coroa como arquivo. |
| Ferramenta de alojamento em STL | Volume fechado a remover, com a geometria interna e folgas apropriadas ao componente escolhido. Origem na plataforma, +Z orientado para a coroa. |
| Rotação do encaixe | Informar o ângulo ao redor do +Z local em graus. Zero corresponde à orientação do STL após a rotação mínima que alinha +Z ao eixo definido. Para um componente indexado, determinar o ângulo a partir da orientação registrada. |
| Canal | Diâmetro em mm e eixo ajustado no planejamento. Esta versão gera canal reto. Componentes com canal angulado requerem a geometria e o eixo de acesso específicos. |

Na versão alterada, selecionar um dente do escaneamento com implante e coroa, abrir **Exportar coroa sobre implante**, carregar os dois arquivos, informar diâmetro e rotação, e baixar o STL. A saída é um arquivo para o protético ou para abrir no fatiador. O ensaio não inclui impressão física, registro de scanbody ou registro de tomografia.

### Como demonstrar precisão de 0,1 mm

Comparar a posição sugerida com referências independentes. Para um implante já instalado, registrar a pose da biblioteca sobre o scanbody do escaneamento. Medir a distância tridimensional entre centros de plataforma, a componente axial de altura, o erro angular entre os eixos e a distância entre pontos de saída sobre a mesma superfície. Registrar ainda a rotação axial em interfaces indexadas. Repetir com orientações e densidades de malha diferentes. Separar os resultados por dente e por cobertura do colo. Os testes abaixo verificam consistência geométrica e persistência no STL. O erro no caso do Caio continua sem medição.

**Alternativas a comparar com o método implementado.** Uma margem editável com 24 setores permite ajustar um plano robusto e uma elipse, ponderar cada setor por cobertura e calcular resíduos. O atlas já possuía uma abordagem setorial distinta para a margem. Uma PCA ponderada por área de triângulo na coroa recortada reduz o viés de triangulação densa. O eixo obtido ainda depende da distribuição da superfície e precisa de comparação com referência. Para prótese sobre implante já existente, manter fixa a conexão registrada. Para planejamento livre, comparar eixos candidatos pelo ponto de saída, espessura residual ao redor do canal e interferências ao longo da direção de inserção. Esses três refinamentos são propostas adicionais.

## Aplicação e testes

Para aplicar na Lovable, usar os arquivos completos abaixo nos caminhos indicados sobre a revisão citada. Caso a branch tenha avançado, incorporar as mudanças por comparação de versões. Adicionar a dependência e regenerar o lock de Bun na raiz do projeto.

```sh
bun add --exact manifold-3d@4.0.0
bunx tsc --noEmit
bunx eslint . --quiet
bunx oxlint
bunx vitest run --maxWorkers=2
bunx vite build
```

A verificação da árvore sintática dos 21 arquivos TypeScript e TSX encontrou zero coerções de tipo por `as` ou `<T>`, zero tipos `any`, zero referências a `console` e retornos explícitos nas funções declaradas e funções atribuídas a variáveis. O TypeScript, o ESLint e o build Vite passaram. Oxlint terminou sem erros e indicou um aviso no arquivo gerado vazio `drizzle/schema.ts`.

Para incluir o teste do atlas, definir `PAXMIND_ATLAS_11` com o caminho local do GLB correspondente a `src/assets/anatomy-v2/tooth-11.glb.asset.json`. Esse teste carrega o atlas público e usa pontos de escaneamento controlados. Na execução com o GLB, **43 arquivos de teste e 217 testes passaram**. Entre os ensaios estão as faces em todos os quadrantes, interação entre dois conjuntos de botões, inclinação do eixo, saída da coroa, corte de encaixe não circular com rotação de 90°, rotação da arcada, exportação e reabertura do STL. O teste do STL reaberto consulta pontos dentro do canal, no encaixe e no material preservado. O navegador conectado permitiu testar a versão publicada. A versão alterada foi verificada em código, testes e compilação. A inspeção visual da versão nova com o STL pessoal depende de aplicá-la à prévia.

## `src/components/odontogram/Implant3D.tsx`

```tsx
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { MathUtils } from "three";
import { implantCollarGeometry, implantFixtureGeometry } from "@/lib/implant-geometry";
import { implantConnection } from "@/lib/implant-placement";
import { implantMaterials, implantTypes } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";

export type Emergence = { heightMm: number; radiusMm: number; radiiMm?: readonly [number, number] };

type ImplantProps = { implant: PlacedImplant; tooth: number; side: number; emergence?: Emergence | null; guideHeightMm?: number };

/**
 * Only the fixture and its internal connection are drawn. The patient's/atlas crown is rendered
 * separately and is never replaced or scaled here. All parts use normal depth testing: the fixture shows
 * only through the transparent tissue of the implanted jaw and never in front of the crown.
 * @param props - Chosen implant, FDI tooth and side for tilted fixtures.
 * @returns The fixture and its internal connection, without a generated crown.
 */
export function Implant3D(props: ImplantProps): ReactNode {
  const { implant, tooth, side } = props;
  const emergence = props.emergence ?? null;
  const type = implantTypes.find((candidate) => candidate.id === implant.type);
  const material = implantMaterials.find((candidate) => candidate.id === implant.material);
  const connection = implantConnection(tooth, implant.type);
  const fixture = useMemo(
    () => type === undefined ? null : implantFixtureGeometry(type.form, type.diameter, type.length, MathUtils.degToRad(type.tilt) * side),
    [type, side],
  );
  const collar = useMemo(
    () => (type === undefined || emergence === null ? null : implantCollarGeometry(type.diameter * 0.46, emergence.heightMm, emergence.radiiMm ?? [emergence.radiusMm, emergence.radiusMm])),
    [type, emergence?.heightMm, emergence?.radiusMm, emergence?.radiiMm?.[0], emergence?.radiiMm?.[1]],
  );
  useEffect(() => () => { fixture?.dispose(); collar?.dispose(); }, [fixture, collar]);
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
  const base = emergence?.heightMm ?? 0;
  const abutmentHeight = connection.abutmentTop + base;
  const channelRadius = implant.channelDiameterMm !== undefined && implant.channelDiameterMm !== null && implant.channelDiameterMm > 0 ? implant.channelDiameterMm / 2 : 0.08;
  return (
    <group name={`implant-${String(tooth)}`}>
      <group name="implant-fixture">
        {type.form === "subperiosteo" ? (
          <group rotation={[0, 0, tilt]}>
            <mesh position={[0, -1.5, 0]}><cylinderGeometry args={[1.2, 1.5, 3, 64]} /><meshPhysicalMaterial {...surface} /></mesh>
            {[-2.5, 2.5].map((x) => <group key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}><mesh rotation={[0, 0, Math.PI]}><torusGeometry args={[4, 0.4, 24, 64, Math.PI]} /><meshPhysicalMaterial {...surface} /></mesh></group>)}
            <mesh position={[0, -0.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.4, 0.4, 5.8, 32]} /><meshPhysicalMaterial {...surface} /></mesh>
          </group>
        ) : <mesh geometry={fixture}><meshPhysicalMaterial {...surface} /></mesh>}
      </group>
      <mesh name="implant-connection" position={[0, abutmentHeight / 2, 0]}>
        <cylinderGeometry args={[type.diameter * 0.28, type.diameter * 0.4, abutmentHeight, 64]} />
        <meshPhysicalMaterial {...surface} />
      </mesh>
      {collar === null ? null : <mesh name="implant-emergence" geometry={collar}><meshPhysicalMaterial color="#efe9dc" roughness={0.3} clearcoat={1} clearcoatRoughness={0.2} /></mesh>}
      {props.guideHeightMm === undefined || props.guideHeightMm <= 0 ? null : <mesh name="implant-access-axis-guide" position={[0, props.guideHeightMm / 2, 0]}>
        <cylinderGeometry args={[channelRadius, channelRadius, props.guideHeightMm, 32, 1, true]} />
        <meshBasicMaterial color="#20b6b0" wireframe transparent opacity={0.45} depthWrite={false} />
      </mesh>}
      {implant.crown ? <group name="implant-retention-screw">
        <mesh position={[0, abutmentHeight - 0.2, 0]}><cylinderGeometry args={[0.42, 0.42, 1.25, 48]} /><meshPhysicalMaterial {...surface} /></mesh>
        <mesh position={[0, abutmentHeight + 0.45, 0]}><cylinderGeometry args={[0.62, 0.62, 0.34, 6]} /><meshPhysicalMaterial {...surface} roughness={0.16} /></mesh>
        {[-0.62, -0.38, -0.14].map((y) => <mesh key={y} position={[0, abutmentHeight + y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.45, 0.08, 12, 48]} /><meshPhysicalMaterial {...surface} /></mesh>)}
      </group> : null}
    </group>
  );
}
```

## `src/components/odontogram/ImplantCrownExport.tsx`

```tsx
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
  const prepared = body === undefined ? null : preparedTooth(scan, tooth, body.solid.frame);
  const seat = useScanImplantSeat(scan, tooth, implant.adjustment);
  const diameter = Number(diameterText.replace(",", "."));
  const indexAngle = Number(indexText);
  const ready = indexText.trim() !== "" && Number.isFinite(indexAngle) && crownFile !== null && voidFile !== null && Number.isFinite(diameter) && diameter > 0 && body !== undefined && prepared !== null && seat !== null && !busy;

  const download = async (): Promise<void> => {
    if (!ready || crownFile === null || voidFile === null || body === undefined || prepared === null || seat === null) { return; }
    setError(null);
    setBusy(true);
    try {
      const crown = solidFromStl(await crownFile.arrayBuffer());
      const tool = solidFromStl(await voidFile.arrayBuffer());
      const toArch = veneerArchMatrix(body.matrix, prepared.crown.baseZ);
      const inArch = await buildCrownInArch(crown, tool, seat, toArch, diameter, indexAngle);
      downloadStl(`coroa-implante-${String(tooth)}.stl`, inArch.positions, inArch.index);
    } catch (error_) {
      setError(error_ instanceof Error ? error_.message : "Não foi possível gerar a coroa.");
    } finally { setBusy(false); }
  };

  return <details className="pax-well mt-3 p-2">
    <summary className="cursor-pointer pax-label">Exportar coroa sobre implante</summary>
    <p className="pax-hint mt-2">Coroa STL fechada na posição original da arcada; ferramenta STL do encaixe com origem na plataforma e eixo +Z.</p>
    <label className="pax-label mt-2 block">Coroa fechada · STL<input className="pax-field mt-1 w-full" type="file" accept=".stl,model/stl" onChange={(event) => { setCrownFile(event.currentTarget.files?.item(0) ?? null); }} /></label>
    <label className="pax-label mt-2 block">Volume do encaixe · STL<input className="pax-field mt-1 w-full" type="file" accept=".stl,model/stl" onChange={(event) => { setVoidFile(event.currentTarget.files?.item(0) ?? null); }} /></label>
    <label className="pax-label mt-2 block">Diâmetro do canal · mm<input className="pax-field mt-1 w-full" type="number" min="0.1" step="0.1" value={diameterText} onChange={(event) => { const value = event.currentTarget.value; const parsed = Number(value); setDiameterText(value); onDiameterChange(value !== "" && Number.isFinite(parsed) && parsed > 0 ? parsed : null); }} /></label>
    <label className="pax-label mt-2 block">Rotação do encaixe em torno do eixo +Z · graus<input className="pax-field mt-1 w-full" type="number" step="0.1" value={indexText} onChange={(event) => { setIndexText(event.currentTarget.value); }} /></label>
    <p className="pax-hint">Use a orientação registrada do componente. Para um encaixe circular ou já orientado, informe 0°.</p>
    <button type="button" className="pax-key mt-2 w-full" disabled={!ready} onClick={() => { void download(); }}>{busy ? "Preparando coroa…" : "Baixar coroa com canal · STL"}</button>
    {error === null ? null : <p role="alert" className="pax-hint mt-2">{error}</p>}
  </details>;
}
```

## `src/components/odontogram/Odontogram.tsx`

```tsx
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronDown, Eye, EyeOff, MapPin, Maximize2, Minimize2, RotateCcw } from "lucide-react";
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
import type { ScanMaskCaptureRef } from "@/lib/scan-capture";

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
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(q.matches);
    const update = (): void => { setReduced(q.matches); };
    q.addEventListener("change", update);
    return () => { q.removeEventListener("change", update); };
  }, []);
  return reduced;
}

type OdontogramProps = { initialSimulation?: Simulation | undefined; initialTooth?: number | undefined; workspace?: ClinicalWorkspace };

export function Odontogram({ workspace = unconnectedWorkspace, ...props }: OdontogramProps = {}): ReactNode {
  return <ClinicalOdontogram key={clinicalWorkspaceKey(workspace)} {...props} workspace={workspace} />;
}

function ClinicalOdontogram({ initialSimulation, initialTooth, workspace = unconnectedWorkspace }: OdontogramProps): ReactNode {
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
  const [step, setStep] = useState<5 | 10 | 15>(10);
  const [expandedPanel, setExpandedPanel] = useState<"arch" | "tooth" | null>(null);
  const [pathologyMenu, setPathologyMenu] = useState(true);
  const [kind, setKind] = useState<string>("carie");
  const [note, setNote] = useState("");
  const [faceChoice, setFaceChoice] = useState<Face | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [archYaw, setArchYaw] = useState(0);
  const [archPitch, setArchPitch] = useState(0);
  const [resetKey, setResetKey] = useState(0);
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
  const [gumCuts, setGumCuts] = useState<Record<number, number>>({});
  const [veneerProfile, setVeneerProfile] = useState<VeneerProfileId>("porcelana");
  const [veneers, setVeneers] = useState<Record<number, VeneerProfileId>>({});
  const maskCapture = useRef<ScanMaskCaptureRef>({ current: null, sources: new Map() });
  const [implantType, setImplantType] = useState("conico");
  const [implantMaterial, setImplantMaterial] = useState("ti4");
  const [withCrown, setWithCrown] = useState(true);
  const [crownOpen, setCrownOpen] = useState(false);
  const [scans, setScans] = useState<Partial<Record<"upper" | "lower", JawScan>>>({});
  const onScan = useCallback((scan: JawScan): void => { setScans((all) => (all[scan.jaw] === scan ? all : { ...all, [scan.jaw]: scan })); }, []);
  const [hover, setHover] = useState<number | null>(null);
  const reports: Array<JawReport> = jaws.flatMap((j) => { const sc = scans[j]; return sc === undefined ? [] : [{ label: j === "upper" ? "Superior" : "Inferior", stages: sc.seg.stages, audit: sc.seg.audit, missing: sc.seg.missing }]; });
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
      setImplants((all) => {
        const current = all[selected];
        if (current === undefined) { return { ...all, [selected]: implant }; }
        const nextImplant: PlacedImplant = { ...implant };
        if (current.adjustment !== undefined) { nextImplant.adjustment = current.adjustment; }
        if (current.channelDiameterMm !== undefined) { nextImplant.channelDiameterMm = current.channelDiameterMm; }
        return { ...all, [selected]: nextImplant };
      });
      setExtracted((all) => extractionAfterImplant(all, selected, implant.crown));
    }
  }

  function planVisibleVeneers(): void {
    const planned: Record<number, VeneerProfileId> = {};
    for (const scan of Object.values(scans)) {
      if (scan === undefined) { continue; }
      for (const site of scan.seg.sites) { planned[site.tooth] = veneerProfile; }
    }
    setVeneers(planned);
    setVeneerMenu(true);
    setImplantMenu(false);
    setGumMenu(false);
    setTissueView("arcada");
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

  function selectFace(next: Face): void {
    if (tooth === null) { return; }
    const angles = toothFaceAngles(tooth, next);
    setYaw(angles.yaw);
    setPitch(angles.pitch);
    setFaceChoice(next);
    setActivePanel("tooth");
  }

  function adjustImplant(key: keyof ImplantAdjustment, delta: number): void {
    if (selected === null) { return; }
    setImplants((all) => {
      const current = all[selected];
      if (current === undefined) { return all; }
      const adjustment = current.adjustment ?? emptyAdjustment;
      return { ...all, [selected]: { ...current, adjustment: { ...adjustment, [key]: Math.round((adjustment[key] + delta) * 10) / 10 } } };
    });
  }

  function resetImplantAdjustment(): void {
    if (selected === null) { return; }
    setImplants((all) => {
      const current = all[selected];
      return current === undefined ? all : { ...all, [selected]: { ...current, adjustment: { ...emptyAdjustment } } };
    });
  }

  function setImplantChannelDiameter(diameter: number | null): void {
    if (selected === null) { return; }
    setImplants((all) => {
      const current = all[selected];
      return current === undefined ? all : { ...all, [selected]: { ...current, channelDiameterMm: diameter } };
    });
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
    if (event.button === 1) { event.preventDefault(); archReset(); return; }
    if (event.pointerType === "mouse" && event.button !== 2) { return; }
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
    if (event.button === 1) { event.preventDefault(); setYaw(0); setPitch(0); setFaceChoice(null); setToothZoom(1); return; }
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
    <main className="pax-console pax-light min-h-screen px-3 py-4 sm:px-6">
      <header className="pax-workspace-header mx-auto max-w-[1500px]">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="pax-label">{workspace.clinicLabel}</span><span className="pax-hint">{workspace.specialtyLabel} · {workspace.licenseLabel}</span>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-3">
        <Link to="/clinica/avaliacao" className="pax-key" aria-label="Voltar à avaliação clínica"><ArrowLeft size={15} /></Link>
        <h1 className="pax-title text-2xl sm:text-3xl">Odontograma 3D</h1>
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
        <button type="button" aria-pressed={filter === null} onClick={() => { setFilter(null); }} className={filter === null ? "pax-well pax-chip" : "pax-key pax-chip"}>Todos</button>
        {priorities.map((p) => (
          <button key={p.level} type="button" aria-pressed={filter === p.level} onClick={() => { setFilter(filter === p.level ? null : p.level); }} className={filter === p.level ? "pax-well pax-chip" : "pax-key pax-chip"} style={{ borderLeftColor: priorityColor[p.level] }}>
            <span className="pax-led" style={{ background: priorityColor[p.level] }} aria-hidden="true" />{p.level} · {p.label}
          </button>
        ))}
      </nav>

      <div className={`mx-auto mt-4 grid max-w-[1500px] gap-4 ${presentation ? "" : "pax-viewer-grid"}`}>
        <section data-testid="arch-panel" className={`pax-panel ${expandedPanel === "tooth" && !presentation ? "hidden" : ""} ${activePanel === "arch" ? "pax-panel-active" : ""} ${expandedPanel === "arch" ? "lg:col-span-2" : ""}`} onPointerDownCapture={(event) => { activatePanel(event, "arch"); }} aria-labelledby="col-arcadas" tabIndex={0} onKeyDown={archKey} onFocusCapture={() => { setActivePanel("arch"); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setStructuresMenu(false); } }}>
          <div className="mb-3 grid grid-cols-3 gap-2" role="group" aria-label="Origem da arcada">
            <button type="button" aria-pressed={source === "basic"} onClick={() => { setSource("basic"); archReset(); }} className={source === "basic" ? "pax-well" : "pax-key"}>Arcada básica</button>
            <button type="button" aria-pressed={source === "patient"} onClick={() => { setSource("patient"); archReset(); }} className={source === "patient" ? "pax-well" : "pax-key"}>Minha arcada</button>
            <button type="button" aria-pressed={source === "premium"} onClick={() => { setSource("premium"); }} className={source === "premium" ? "pax-well" : "pax-key"}>Arcada premium</button>
          </div>
          {source === "premium" ? <p className="pax-well mb-3 p-2 text-xs">Serviço pago · ainda não ativado · nenhuma cobrança · exibindo o escaneamento original</p> : null}
          {realScan ? <div className="mb-3 grid grid-cols-3 gap-2" role="group" aria-label="Arcada do escaneamento">{[{ id: "both", label: "Ambas" }, { id: "upper", label: "Superior" }, { id: "lower", label: "Inferior" }].map((j) => <button key={j.id} type="button" aria-pressed={scanJaw === j.id} onClick={() => { setScanJaw(j.id); }} className={scanJaw === j.id ? "pax-well" : "pax-key"}>{j.label}</button>)}</div> : null}
          <div className="pax-head">
            <h2 id="col-arcadas" className="pax-plate">1 · Arcadas</h2>
            <button type="button" className="pax-key pax-mini" aria-label="Expandir painel de arcadas" aria-pressed={expandedPanel === "arch"} onClick={() => { setExpandedPanel(expandedPanel === "arch" ? null : "arch"); }}>{expandedPanel === "arch" ? <Minimize2 size={14} /> : <Maximize2 size={14} />}{expandedPanel === "arch" ? "Restaurar" : "Expandir"}</button>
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
          {structuresMenu && realScan ? <div id="arch-structures" className="pax-well mt-3 block p-3" onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); setStructuresMenu(false); } }}><ScanStructures token={access.token} selected={selected} layers={layers} surface={scanSurface} kind={kind} simulation={simulation} onSelect={(id) => { select(id); setPresentation(false); }} onLayers={setLayers} onSurface={setScanSurface} onPlan={(value) => { setKind(value); setPresentation(false); }} onSimulation={setSimulation} reports={reports} /></div> : null}
          <div data-testid="arch-stage" className={`pax-stage touch-none ${presentation ? "h-[65vh] min-h-[420px]" : "h-[420px] lg:h-[560px]"}`} onContextMenu={(e) => { e.preventDefault(); }} onPointerDown={archDown} onPointerMove={archMove} onPointerUp={() => { archDrag.current = null; }} onPointerCancel={() => { archDrag.current = null; }} aria-label="Arcada: botão direito arrasta, rodinha aproxima e setas giram">
            <ClientOnly fallback={loading}><Suspense fallback={loading}>
              {realScan ? (access.token === null ? <Link to="/clinica/exames" className="pax-key">Abrir central de exames</Link> : <ScannedArch token={access.token} yaw={archYaw} pitch={archPitch} open={open} resetKey={resetKey} reducedMotion={reducedMotion} jaw={scanJaw} surface={scanSurface} simulation={simulation} onReady={setScanReady} hidden={extracted} implants={implants} crownOpen={crownOpen} onPickTooth={select} onHoverTooth={setHover} hovered={hover} onScan={onScan} tissueView={tissueView} gumCuts={gumCuts} veneers={veneers} captureRef={maskCapture.current} />) : <ArchScene open={open} xray={xray} selected={selected} tint={tint} dimmed={dimmed} onToggleMouth={() => { setOpen(!open); }} onSelect={select} reducedMotion={reducedMotion} yaw={archYaw} pitch={archPitch} resetKey={resetKey} structures={structures} landmarks={landmarks} onHoverLandmark={setHovered} extracted={extracted} implants={implants} crownOpen={crownOpen} />}
            </Suspense></ClientOnly>
            {realScan && access.token !== null && scanReady ? <ArchPaint token={access.token} pose={{ yaw: archYaw, pitch: archPitch, jaw: scanJaw }} missing={extracted} toothColor={simulation.toothColor} onToothColor={(color) => { setSimulation({ ...simulation, toothColor: color }); }} onPose={(p) => { setArchYaw(p.yaw); setArchPitch(p.pitch); setScanJaw(p.jaw); setTissueView("arcada"); setResetKey((k) => k + 1); }} captureMask={() => maskCapture.current.current?.() ?? null} onPlanVeneers={planVisibleVeneers} /> : null}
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
            <p className="pax-hint">Botão direito · giro direto · rodinha · zoom · clique central · reset · setas · 10°</p>
            <button type="button" onClick={archReset} className="pax-key w-full"><RotateCcw size={14} />Centralizar</button>
          </div>
        </section>

        <section data-testid="tooth-panel" className={`pax-panel ${presentation || expandedPanel === "arch" ? "hidden" : ""} ${activePanel === "tooth" ? "pax-panel-active" : ""} ${expandedPanel === "tooth" ? "lg:col-span-2" : ""}`} aria-labelledby="col-dente" tabIndex={0} onKeyDown={toothKey} onFocusCapture={() => { setActivePanel("tooth"); }} onPointerDownCapture={(event) => { activatePanel(event, "tooth"); }}>
          <div className="pax-head">
            <h2 id="col-dente" className="pax-plate">{realScan && !realFound ? "2 · Dente de referência" : "2 · Identificação isolada do dente"}</h2>
            <span className="pax-well pax-num">{tooth === null ? "—" : tooth.id}</span>
            <button type="button" className="pax-key pax-mini" aria-label="Expandir painel do dente" aria-pressed={expandedPanel === "tooth"} onClick={() => { setExpandedPanel(expandedPanel === "tooth" ? null : "tooth"); }}>{expandedPanel === "tooth" ? <Minimize2 size={14} /> : <Maximize2 size={14} />}{expandedPanel === "tooth" ? "Restaurar" : "Expandir"}</button>
            <div className="ml-auto flex gap-1" role="group" aria-label="Passo das setas">
              {steps.map((s) => <button key={s} type="button" aria-pressed={step === s} onClick={() => { setStep(s); }} className={step === s ? "pax-well pax-mini" : "pax-key pax-mini"}>{s}°</button>)}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1" role="status" aria-label="Estado do dente">
            <span className="pax-well pax-mini">{tooth === null ? "Sem seleção" : `Dente ${String(tooth.id)}`}</span>
            {shownId !== null && implants[shownId] !== undefined ? <span className="pax-well pax-mini">Implante · {implants[shownId].crown ? (crownOpen ? "coroa vazada" : "com coroa") : "sem coroa"}</span> : null}
            {shownId !== null && implants[shownId] === undefined && veneers[shownId] !== undefined ? <span className="pax-well pax-mini">Lente · {veneers[shownId]}</span> : null}
            {layers ? <span className="pax-well pax-mini">Polpa e canais</span> : null}
            {shownId !== null && gumCuts[shownId] !== undefined ? <span className="pax-well pax-mini">Recorte · {String(gumCuts[shownId])} mm</span> : null}
            {shownId !== null && extracted.includes(shownId) ? <span className="pax-well pax-mini">Dente fora</span> : null}
          </div>
          <ToothFaceButtons faces={faceOptions} selected={face} disabled={tooth === null} onSelect={selectFace} viewer />
          {realScan ? <p className="pax-hint mt-3">{realFound ? `Coroa do escaneamento · raiz ${realJaw.bodies.get(shownId)?.solid.rootModel ?? ""} encaixada` : "Atlas de referência"}</p> : null}
          <div ref={toothStage} data-testid="tooth-stage" className="pax-stage h-[360px] touch-none lg:h-[460px]" onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onContextMenu={(e) => { e.preventDefault(); }} role="img" aria-label={tooth === null ? "Nenhum dente selecionado" : `${tooth.name}, mostrando ${region?.label ?? ""}`}>
            {tooth === null ? <span className="pax-hint">{realScan ? "Passe o mouse ou clique num dente" : "Escolha um dente na arcada"}</span> : (
              <ClientOnly fallback={loading}><Suspense fallback={loading}>{realScan && realFound ? <RealToothViewer scan={realJaw} tooth={tooth.id} yaw={yaw} pitch={pitch} zoom={toothZoom} layers={layers} onLayers={setLayers} crownOpen={crownOpen && implants[tooth.id] !== undefined} reducedMotion={reducedMotion} token={access.token} implant={implants[tooth.id]} veneer={implants[tooth.id] === undefined ? veneers[tooth.id] : undefined} /> : <ToothViewer tooth={tooth} yaw={yaw} pitch={pitch} zoom={toothZoom} layers={layers} crownOpen={crownOpen && implants[tooth.id] !== undefined} reducedMotion={reducedMotion} implant={implants[tooth.id]} />}</Suspense></ClientOnly>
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
          <button type="button" className="pax-key pax-fixed mt-2" onClick={() => { setYaw(0); setPitch(0); setFaceChoice(null); setToothZoom(1); }} disabled={tooth === null}><RotateCcw size={14} />Frente</button>
          <button type="button" aria-pressed={layers} className={`${layers ? "pax-well" : "pax-key"} pax-fixed mt-2 ml-2`} onClick={() => { setLayers(!layers); }} disabled={tooth === null}>{layers ? <Eye size={14} /> : <EyeOff size={14} />}Polpa e canais</button>
          {selected !== null && realFound && implants[selected] !== undefined ? <div className="pax-well mt-3 p-2" role="group" aria-label="Ajuste do implante">
            <div className="flex items-center justify-between gap-2"><span className="pax-label">Ajuste do implante</span><button type="button" className="pax-key pax-mini" onClick={resetImplantAdjustment}>Restaurar posição</button></div>
            <div className="mt-2 grid gap-1">{adjustments.map((item) => {
              const value = implants[selected]?.adjustment?.[item.key] ?? 0;
              return <div key={item.key} className="grid grid-cols-[minmax(0,1fr)_auto_4.8rem_auto] items-center gap-1">
                <span className="pax-hint">{item.label}</span>
                <button type="button" className="pax-key pax-mini" aria-label={`Diminuir ${item.label}`} onClick={() => { adjustImplant(item.key, -item.step); }}>−</button>
                <span className="pax-num text-center">{value.toFixed(item.unit === "mm" ? 1 : 0)} {item.unit}</span>
                <button type="button" className="pax-key pax-mini" aria-label={`Aumentar ${item.label}`} onClick={() => { adjustImplant(item.key, item.step); }}>+</button>
              </div>;
            })}</div>
          </div> : null}
          {selected !== null && realJaw !== undefined && realFound && implants[selected] !== undefined && implants[selected].crown ? <ImplantCrownExport key={`${realJaw.jaw}-${String(selected)}`} scan={realJaw} tooth={selected} implant={implants[selected]} onDiameterChange={setImplantChannelDiameter} /> : null}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button type="button" disabled={selected === null} aria-pressed={selected !== null && extracted.includes(selected)} onClick={() => { if (selected !== null) { setExtracted((all) => (all.includes(selected) ? all.filter((t) => t !== selected) : [...all, selected])); if (extracted.includes(selected)) { removeImplant(selected); } } }} className={selected !== null && extracted.includes(selected) ? "pax-well" : "pax-key"}>{selected !== null && extracted.includes(selected) ? "Recolocar dente" : "Manter fora"}</button>
            <button type="button" disabled={selected === null} onClick={() => { if (selected !== null) { if (implants[selected] === undefined) { placeImplant(selected); } else { removeImplant(selected); } } }} className={selected !== null && implants[selected] !== undefined ? "pax-well" : "pax-key"}>{selected !== null && implants[selected] !== undefined ? "Tirar implante" : "Pôr implante"}</button>
          </div>
          <p className="pax-hint mt-2" aria-live="polite">{extracted.length === 0 ? "Nenhum dente fora" : `Fora: ${extracted.join(" · ")}`}{Object.keys(implants).length > 0 ? ` · Implantes: ${Object.keys(implants).join(" · ")}` : ""}</p>
        </section>


      </div>

      <section className={`pax-panel mx-auto mt-4 max-w-[1500px] ${presentation ? "hidden" : ""}`} aria-label="Ferramentas de planejamento">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            <h2 className="pax-plate">Planejamento · Implantes e estética</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label="Ferramentas de implantes e estética">
            <button type="button" aria-expanded={implantMenu} aria-controls="implant-menu" onClick={() => { setImplantMenu(!implantMenu); setGumMenu(false); setVeneerMenu(false); }} className={implantMenu ? "pax-well" : "pax-key"}>Implante<ChevronDown size={14} /></button>
            <button type="button" disabled={!realScan} aria-expanded={gumMenu} aria-controls="gum-menu" onClick={() => { setGumMenu(!gumMenu); setImplantMenu(false); setVeneerMenu(false); }} className={gumMenu ? "pax-well" : "pax-key"}>Gengiva<ChevronDown size={14} /></button>
            <button type="button" disabled={!realScan} aria-expanded={veneerMenu} aria-controls="veneer-menu" onClick={() => { setVeneerMenu(!veneerMenu); setImplantMenu(false); setGumMenu(false); setTissueView("arcada"); }} className={veneerMenu ? "pax-well" : "pax-key"}>Lentes<ChevronDown size={14} /></button>
            <button type="button" role="switch" aria-checked={implantMode} onClick={() => { setImplantMode(!implantMode); lastClick.current = null; }} className={implantMode ? "pax-well" : "pax-key"}>{implantMode ? "Implante · ligado" : "Colocar implante"}</button>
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
          {gumMenu && realScan ? <GingivaPlanner scans={scans} selected={selected} onSelect={select} cuts={gumCuts} onCuts={setGumCuts} view={tissueView} onView={setTissueView} /> : null}
          {veneerMenu && realScan ? <VeneerPlanner scans={scans} selected={selected} onSelect={select} profile={veneerProfile} onProfile={setVeneerProfile} veneers={veneers} onVeneers={setVeneers} /> : null}
          </div>
        <section className="min-w-0" aria-labelledby="col-ficha">
          <button type="button" className="pax-key w-full justify-between" aria-expanded={pathologyMenu} aria-controls="pathology-drawer" onClick={() => { setPathologyMenu(!pathologyMenu); }}>3 · Ficha do dente · Patologias<ChevronDown size={14} /></button>
          <div id="pathology-drawer" hidden={!pathologyMenu}>
          <h2 id="col-ficha" className="pax-label mt-3">Avaliação do dente</h2>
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
          <ToothFaceButtons faces={faceOptions} selected={face} disabled={tooth === null} onSelect={selectFace} />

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
          </div>
        </section>        </div>
      </section>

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
          <li>Planos e marcações ficam nesta sessão</li>
          <li>Salvar no prontuário · aguardando integração clínica</li>
          <li>Anatomia: BodyParts3D, © The Database Center for Life Science, CC BY-SA 2.1 Japan · processamento Dental Scope</li>
          <li>Nervos de referência: Z-Anatomy, CC BY-SA 4.0 · ajuste Dental Scope</li>
        </ul>
      </section>
    </main>
  );
}
```

## `src/components/odontogram/RealToothViewer.tsx`

```tsx
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useServerFn } from "@tanstack/react-start";
import { DoubleSide, MathUtils, Quaternion, Vector3 } from "three";
import type { Group } from "three";
import { implantCrownOpacity, implantSide, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import { AtlasRoot } from "./AtlasRoot";
import { AtlasCrownFill } from "./AtlasCrownFill";
import { preparedTooth, useScanImplantExit, useScanImplantSeat, useScanVeneer, windowFor } from "./filled-tooth";
import { Implant3D } from "./Implant3D";
import type { PlacedImplant } from "@/lib/implants";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";
import { nearestToothView, PEARL, TOOTH_VIEWS, toothViewPlanKey } from "@/lib/tooth-render";
import { renderToothView } from "@/lib/tooth-render.functions";
import { veneerProfile } from "@/lib/scan-restorations";
import type { VeneerProfileId } from "@/lib/scan-restorations";

type Props = { scan: JawScan; tooth: number; yaw: number; pitch: number; zoom: number; layers: boolean; onLayers: (layers: boolean) => void; crownOpen: boolean; reducedMotion: boolean; token?: string | null; implant?: PlacedImplant | undefined; veneer?: VeneerProfileId | undefined };
type Capture = { run: () => Array<string> };

const FIT = 4.6;

function Spin({ scan, tooth, yaw, pitch, implant, canal, crownOpen, capture, veneer: veneerId }: Props & { canal: boolean; capture: { current: Capture | null } }): ReactNode {
  const group = useRef<Group>(null);
  const { gl, scene, camera, invalidate } = useThree();
  const body = scan.bodies.get(tooth);
  const prepared = useMemo(() => body === undefined ? null : preparedTooth(scan, tooth, body.solid.frame), [body, scan, tooth]);
  const crown = prepared?.crown ?? null;
  const finish = prepared?.finish ?? null;
  const seat = useScanImplantSeat(scan, tooth, implant?.adjustment);
  const exit = useScanImplantExit(scan, tooth, implant !== undefined && implant.crown && crownOpen ? seat : null);
  const moldArea = useMemo(() => (body === undefined || finish === null ? null : windowFor(scan, tooth, body.solid.frame, finish.geometry)), [body, finish, scan, tooth]);
  const filled = !crownOpen && moldArea !== null;
  const veneer = useScanVeneer(scan, tooth, veneerId === undefined ? undefined : veneerProfile(veneerId).thicknessMm);
  useEffect(() => {
    capture.current = {
      run: () => {
        const g = group.current;
        if (g === null) { return []; }
        const saved = [g.rotation.x, g.rotation.y];
        const shots = TOOTH_VIEWS.map((v) => { g.rotation.set(MathUtils.degToRad(v.pitch), MathUtils.degToRad(v.yaw), 0); gl.render(scene, camera); return gl.domElement.toDataURL("image/png"); });
        g.rotation.set(saved[0] ?? 0, saved[1] ?? 0, 0);
        invalidate();
        return shots;
      },
    };
    return () => { capture.current = null; };
  }, [gl, scene, camera, capture, invalidate]);
  if (body === undefined || crown === null || finish === null) { return null; }
  const { rootLength, cervicalRadius } = body.solid;
  const shownRoot = rootLength * 1.6;
  const scale = FIT / (crown.height + shownRoot);
  // Coroa para cima e face vestibular para a câmera; centro do dente inteiro no meio do quadro.
  return <group ref={group} rotation={[MathUtils.degToRad(pitch), MathUtils.degToRad(yaw), 0]}>
    <group scale={scale} rotation={[0, Math.PI, 0]}>
      <group rotation={[-Math.PI / 2, 0, 0]}>
        <group position={[-crown.axis[0], -crown.axis[1], (shownRoot - crown.height) / 2]}>
          {implant?.crown === false ? null : filled && moldArea !== null ? (
            <Suspense fallback={<mesh geometry={finish.geometry}><meshPhysicalMaterial color={PEARL} roughness={0.3} side={DoubleSide} /></mesh>}>
              <AtlasCrownFill tooth={tooth} scanGeometry={finish.geometry} crownHeight={crown.height} window={moldArea} canal={canal} showRoot={implant === undefined} />
            </Suspense>
          ) : (
            <mesh geometry={finish.geometry} renderOrder={2}>
              <meshPhysicalMaterial color={PEARL} roughness={0.3} clearcoat={0.6} clearcoatRoughness={0.18} sheen={0.3} side={DoubleSide} transparent={canal || crownOpen} opacity={canal ? 0.42 : implantCrownOpacity(crownOpen)} depthWrite={!canal && !crownOpen} />
            </mesh>
          )}
          {veneer === null || implant?.crown === false ? null : <mesh name={`lente-isolada-${String(tooth)}`} geometry={veneer}><meshPhysicalMaterial color={PEARL} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} side={DoubleSide} /></mesh>}
          {implant === undefined || !implant.crown || !crownOpen || exit === null ? null : <mesh name="implant-access-exit" position={exit}><sphereGeometry args={[0.22, 16, 12]} /><meshBasicMaterial color="#20b6b0" /></mesh>}
          {implant === undefined
            ? (filled ? null : <Suspense fallback={null}><AtlasRoot tooth={tooth} neckRadius={cervicalRadius} axis={crown.axis} canal={canal} /></Suspense>)
            : seat === null ? null : <group name={`isolated-scan-implant-${String(tooth)}`} position={seat.platform} quaternion={new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...seat.axis))}><Implant3D implant={implant} tooth={tooth} side={implantSide(tooth)} emergence={implant.crown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: seat.emergenceRadiusMm, radiiMm: seat.emergenceRadiiMm } : null} {...(crownOpen && implant.crown ? { guideHeightMm: crown.height + PLATFORM_BELOW_CEJ_MM } : {})} /></group>}
        </group>
      </group>
    </group>
  </group>;
}

export default function RealToothViewer(props: Props): ReactNode {
  const capture = useRef<Capture | null>(null);
  const render = useServerFn(renderToothView);
  const [views, setViews] = useState<Map<string, { scan: JawScan; images: Array<string | null> }>>(new Map());
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [show3d, setShow3d] = useState(false);
  const canal = props.layers;
  const total = TOOTH_VIEWS.length;
  const key = toothViewPlanKey(props.tooth, canal, props.crownOpen, props.implant ?? null, props.veneer ?? null);
  const cached = views.get(key);
  const set = cached?.scan === props.scan ? cached.images : undefined;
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
    setViews((prev) => new Map(prev).set(key, { scan: props.scan, images: results }));
    if (results.some((r) => r === null)) { setError(`${String(results.filter((r) => r === null).length)} de ${String(total)} vistas falharam. Renderize de novo.`); }
    setBusy(null);
    setShow3d(false);
  };
  return <div className="relative h-full w-full">
    <Canvas frameloop="demand" camera={{ position: [0, 0, 9], fov: 34 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}><ZoomCamera zoom={props.zoom} /><StudioLights /><Spin {...props} canal={canal} capture={capture} /><Finish /></Canvas>
    {ready && !show3d && current !== null ? <img src={current} alt={`Dente ${props.tooth} renderizado`} className="pointer-events-none absolute inset-0 h-full w-full object-contain" style={{ transform: `scale(${String(props.zoom)})` }} /> : null}
    {token === null ? null : <div className="absolute inset-x-2 bottom-2 flex flex-wrap justify-center gap-2">
      <button type="button" className={canal ? "pax-well" : "pax-key"} aria-pressed={canal} disabled={busy !== null} onClick={() => { props.onLayers(!canal); }}>Canal</button>
      {busy === null ? <button type="button" className="pax-key" title="Serviço pago · PaxMed Odonto" onClick={() => { void generate(); }}>{ready ? "Renderizar de novo" : `Renderizar ${String(total)} vistas`}</button> : <span className="pax-key" role="status">Renderizando {busy}/{total}…</span>}
      {ready ? <button type="button" className="pax-key" aria-pressed={show3d} onClick={() => { setShow3d(!show3d); }}>{show3d ? "Ver renderizado" : "Ver 3D"}</button> : null}
    </div>}
    {error === null ? null : <p role="alert" className="absolute inset-x-2 top-2 text-center text-xs">{error}</p>}
  </div>;
}
```

## `src/components/odontogram/ScannedArch.tsx`

```tsx
import { Suspense, useEffect, useMemo, useRef } from "react";
import type { ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Box3, BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MathUtils, Mesh, MeshBasicMaterial, Quaternion, Scene, SRGBColorSpace, Vector3 } from "three";
import type { ThreeEvent } from "@react-three/fiber";
import { GINGIVA, UNMARKED, faceCentroids, labelColor, paintFaces } from "@/lib/scan-marking";
import type { MarkJaw, MarkStore } from "@/lib/scan-marking";
import { toothSegmentation } from "@/lib/scan-simulation";
import type { SimJaw, Simulation, ToothSegmentation } from "@/lib/scan-simulation";
import type { PlacedImplant } from "@/lib/implants";
import { implantCrownOpacity, implantSide, implantXray, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import { extractArchCrownPositions } from "@/lib/scan-crown";
import { Implant3D } from "./Implant3D";
import { SolidTooth, toBodies, useDisposeBodies } from "./real-tooth";
import type { JawScan, ToothBody } from "./real-tooth";
import { reconstructArch } from "@/lib/tooth-reconstruction";
import type { Group } from "three";
import { gingivaCutFaces, veneerArchMatrix, veneerProfile } from "@/lib/scan-restorations";
import type { TissueView, VeneerProfileId } from "@/lib/scan-restorations";
import { hierarchyVisible } from "@/lib/scan-capture";
import type { ScanMaskCaptureRef } from "@/lib/scan-capture";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { examFileUrl, listExams } from "@/lib/exams.functions";
import { scanPair, validBinaryStl } from "@/lib/exam-catalog";
import { StudioLights, Finish } from "./scene-parts";
import { archCameraDistance } from "@/lib/viewer-navigation";
import { preparedTooth, useScanImplantExit, useScanImplantSeat, useScanVeneer } from "./filled-tooth";

export type Marking = { store: MarkStore; label: number; radius: number; version: number; onPaint: () => void };
type Props = { marking?: Marking; token: string; yaw: number; pitch: number; open: boolean; resetKey: number; reducedMotion: boolean; jaw: string; surface: string; simulation?: Simulation | undefined; onReady: (ready: boolean) => void; hidden?: ReadonlyArray<number>; implants?: Readonly<Record<number, PlacedImplant>>; crownOpen?: boolean; onPickTooth?: (tooth: number) => void; onHoverTooth?: (tooth: number | null) => void; hovered?: number | null; onScan?: (scan: JawScan) => void; tissueView?: TissueView; gumCuts?: Readonly<Record<number, number>>; veneers?: Readonly<Record<number, VeneerProfileId>>; captureRef?: ScanMaskCaptureRef };
type ScanGeometry = { upper: BufferGeometry | null; lower: BufferGeometry | null; center: Vector3; scale: number };

function ScanMesh({ geometry, jaw, surface, marking, simulation, seg, hidden, xray, onPick, tissueView, gumCuts, captureRef }: { geometry: BufferGeometry | null; jaw: MarkJaw; surface: string; marking: Marking | undefined; simulation: Simulation | undefined; seg: ToothSegmentation | null; hidden: ReadonlyArray<number>; xray: boolean; onPick: ((tooth: number) => void) | undefined; tissueView: TissueView; gumCuts: Readonly<Record<number, number>>; captureRef: ScanMaskCaptureRef | undefined }): ReactNode {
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
    if (tissueView === "gengiva") {
      c.set(simulation?.gumColor ?? "#d9828f");
      for (let f = 0; f < faces; f++) {
        for (let v = 0; v < 3; v++) { colors.setXYZ(f * 3 + v, c.r, c.g, c.b); }
      }
      colors.needsUpdate = true;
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
  }, [geometry, surface, marking?.version, simulation?.enabled, simulation?.gumLine, simulation?.gumColor, simulation?.toothColor, centroids, jaw, seg, tissueView]);
  const hiddenKey = hidden.join(",");
  const cutFaces = useMemo(() => geometry === null || seg === null ? new Set<number>() : gingivaCutFaces({ geometry, jaw, seg }, gumCuts), [geometry, jaw, seg, gumCuts]);
  useEffect(() => {
    if (geometry === null || marking !== undefined) { return; }
    if (seg === null) { geometry.setIndex(null); kept.current = null; return; }
    const faces: Array<number> = [];
    for (let f = 0; f < seg.faceTooth.length; f++) {
      const tooth = seg.faceTooth[f] ?? 0;
      if (tissueView === "gengiva" && seg.labels[f] !== GINGIVA) { continue; }
      if (tissueView === "dentes" && tooth === 0) { continue; }
      if (!hidden.includes(tooth) && !cutFaces.has(f)) { faces.push(f); }
    }
    const index = new Uint32Array(faces.length * 3);
    faces.forEach((f, i) => { index[i * 3] = f * 3; index[i * 3 + 1] = f * 3 + 1; index[i * 3 + 2] = f * 3 + 2; });
    geometry.setIndex(new BufferAttribute(index, 1));
    kept.current = Uint32Array.from(faces);
  }, [geometry, seg, hiddenKey, marking, tissueView, cutFaces]);
  useEffect(() => {
    const mesh = ref.current;
    const source = mesh === null || seg === null ? null : { geometry: mesh.geometry, matrixWorld: mesh.matrixWorld, updateWorldMatrix: mesh.updateWorldMatrix.bind(mesh), isVisible: () => hierarchyVisible(ref.current), faceTooth: seg.faceTooth };
    if (source !== null && captureRef !== undefined) { captureRef.sources.set(jaw, source); }
    return () => { if (source !== null && captureRef !== undefined && captureRef.sources.get(jaw) === source) { captureRef.sources.delete(jaw); } };
  }, [geometry, seg, jaw, captureRef]);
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
  const colored = painting || tissueView === "gengiva" || (simulation !== undefined && simulation.enabled);
  const pick = (event: ThreeEvent<MouseEvent>): void => {
    const hit = event.faceIndex;
    if (onPick === undefined || seg === null || event.delta > 6 || hit === undefined || hit === null) { return; }
    const face = kept.current === null ? hit : kept.current[hit];
    const tooth = face === undefined ? 0 : seg.faceTooth[face] ?? 0;
    if (tooth > 0) { event.stopPropagation(); onPick(tooth); }
  };
  return <mesh ref={ref} name={`scan-${jaw}`} geometry={geometry} {...(painting ? { onPointerDown: paint, onPointerMove: paint } : { onClick: pick })}><meshPhysicalMaterial key={`${colored ? "colored" : "plain"}-${xray ? "xray" : "solid"}`} vertexColors={colored} color={colored ? "#ffffff" : surface} transparent={xray} opacity={xray ? 0.38 : 1} depthWrite={!xray} roughness={0.46} metalness={0} clearcoat={0.12} clearcoatRoughness={0.32} side={DoubleSide} /></mesh>;
}

const UP = new Vector3(0, 1, 0);

// Opaque original crown over the transparent jaw, preserving every scanned triangle.
function OriginalImplantCrown({ geometry, seg, tooth, color, open, onPick }: { geometry: BufferGeometry; seg: ToothSegmentation; tooth: number; color: string; open: boolean; onPick: ((tooth: number) => void) | undefined }): ReactNode {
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
  return <mesh name={`implant-crown-${String(tooth)}`} geometry={crown} onClick={pick}><meshPhysicalMaterial color={color} roughness={0.2} clearcoat={0.8} clearcoatRoughness={0.14} side={DoubleSide} transparent={open} opacity={implantCrownOpacity(open)} depthWrite={!open} /></mesh>;
}

// An open STL has no complete enamel CEJ: use the reconstructed tooth's reviewed cervical frame.
function ScanSeatedImplant({ scan, body, implant, crownOpen }: { scan: JawScan; body: ToothBody; implant: PlacedImplant; crownOpen: boolean }): ReactNode {
  const { tooth, frame } = body.solid;
  const seat = useScanImplantSeat(scan, tooth, implant.adjustment);
  const exit = useScanImplantExit(scan, tooth, crownOpen && implant.crown ? seat : null);
  const prepared = preparedTooth(scan, tooth, frame);
  if (seat === null || prepared === null) { return null; }
  const turn = new Quaternion().setFromUnitVectors(UP, new Vector3(...seat.axis));
  const emergence = implant.crown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: seat.emergenceRadiusMm, radiiMm: seat.emergenceRadiiMm } : null;
  return <group matrixAutoUpdate={false} matrix={veneerArchMatrix(body.matrix, prepared.crown.baseZ)}>
    {crownOpen && implant.crown && exit !== null ? <mesh name="scan-implant-access-exit" position={exit}><sphereGeometry args={[0.22, 16, 12]} /><meshBasicMaterial color="#20b6b0" /></mesh> : null}
    <group name={`scan-implant-seat-${String(tooth)}`} position={seat.platform} quaternion={turn}><Implant3D implant={implant} tooth={tooth} side={implantSide(tooth)} emergence={emergence} {...(crownOpen && implant.crown ? { guideHeightMm: prepared.crown.height + PLATFORM_BELOW_CEJ_MM } : {})} /></group>
  </group>;
}

function VeneerShell({ scan, tooth, profile, color, onPick }: { scan: JawScan; tooth: number; profile: VeneerProfileId; color: string; onPick: ((tooth: number) => void) | undefined }): ReactNode {
  const geometry = useScanVeneer(scan, tooth, veneerProfile(profile).thicknessMm);
  const body = scan.bodies.get(tooth);
  const prepared = body === undefined ? null : preparedTooth(scan, tooth, body.solid.frame);
  if (geometry === null || body === undefined || prepared === null) { return null; }
  const pick = (event: ThreeEvent<MouseEvent>): void => {
    if (onPick === undefined || event.delta > 6) { return; }
    event.stopPropagation();
    onPick(tooth);
  };
  return <group matrixAutoUpdate={false} matrix={veneerArchMatrix(body.matrix, prepared.crown.baseZ)}><mesh name={`lente-${String(tooth)}`} geometry={geometry} onClick={pick}><meshPhysicalMaterial color={color} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} side={DoubleSide} /></mesh></group>;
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
  const scan = useMemo(() => geometry === null || seg === null ? null : { jaw, geometry, seg, bodies }, [geometry, seg, jaw, bodies]);
  const { onScan } = props;
  useEffect(() => { if (scan !== null && onScan !== undefined) { onScan(scan); } }, [scan, onScan]);
  const implants = props.implants ?? {};
  const out = props.hidden ?? [];
  const implantIds = Object.keys(implants).map(Number);
  const rebuilt = sim !== undefined && sim.enabled && seg !== null;
  const hiddenFaces = rebuilt ? seg.sites.map((s) => s.tooth) : [...new Set([...out, ...implantIds])];
  const tissueView = props.tissueView ?? "arcada";
  return <>
    <ScanMesh geometry={geometry} jaw={jaw} surface={props.surface} marking={props.marking} simulation={sim} seg={seg} hidden={hiddenFaces} xray={implantXray(implants, jaw, rebuilt && sim.roots)} onPick={props.onPickTooth} tissueView={tissueView} gumCuts={props.gumCuts ?? {}} captureRef={props.captureRef} />
    {rebuilt && tissueView !== "gengiva" ? [...bodies.values()].flatMap((b) => out.includes(b.solid.tooth) || implants[b.solid.tooth] !== undefined ? [] : [<SolidTooth key={b.solid.tooth} body={b} color={sim.toothColor} root={sim.roots} pulp={sim.pulp} highlight={props.hovered === b.solid.tooth} {...(props.onPickTooth === undefined ? {} : { onPick: props.onPickTooth })} {...(props.onHoverTooth === undefined ? {} : { onHover: props.onHoverTooth })} />]) : null}
    {scan === null || tissueView === "gengiva" ? null : Object.entries(props.veneers ?? {}).map(([id, profile]) => {
      const tooth = Number(id);
      if (out.includes(tooth) || implants[tooth] !== undefined) { return null; }
      return <VeneerShell key={id} scan={scan} tooth={tooth} profile={profile} color={sim?.toothColor ?? props.surface} onPick={props.onPickTooth} />;
    })}
    {seg === null || geometry === null || scan === null || tissueView === "gengiva" ? null : seg.sites.map((site) => {
      const implant = implants[site.tooth];
      const body = bodies.get(site.tooth);
      if (implant === undefined || body === undefined) { return null; }
      return <group key={site.tooth}>
        {implant.crown ? <OriginalImplantCrown geometry={geometry} seg={seg} tooth={site.tooth} color={sim?.toothColor ?? props.surface} open={props.crownOpen ?? false} onPick={props.onPickTooth} /> : null}
        <ScanSeatedImplant scan={scan} body={body} implant={implant} crownOpen={props.crownOpen ?? false} />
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
    const upperTarget = props.open ? 2.2 : 0;
    const lowerTarget = props.open ? -2.2 : 0;
    if ((top.current !== null && Math.abs(top.current.position.y - upperTarget) > 0.001) || (bottom.current !== null && Math.abs(bottom.current.position.y - lowerTarget) > 0.001)) { state.invalidate(); }
  });

  const offset: [number, number, number] = [-geometries.center.x, -geometries.center.y, -geometries.center.z];
  return <group ref={turn}>
    <group ref={top} visible={props.jaw !== "lower"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}><JawContent geometry={geometries.upper} jaw="upper" props={props} /></group></group></group>
    <group ref={bottom} visible={props.jaw !== "upper"}><group rotation={[-Math.PI / 2, 0, 0]} scale={geometries.scale}><group position={offset}><JawContent geometry={geometries.lower} jaw="lower" props={props} /></group></group></group>
  </group>;
}

function ResponsiveCamera({ resetKey }: { resetKey: number }): ReactNode {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    camera.position.set(0, 2, archCameraDistance(size.width, size.height, 27, 36));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size.width, size.height, resetKey, invalidate]);
  useFrame(({ gl }) => { gl.domElement.dataset["cameraZ"] = String(camera.position.z); });
  return null;
}

// Second image sent to the painter: one flat colour per delimited FDI tooth, grey gingiva.
function MaskCapture({ captureRef }: { captureRef: ScanMaskCaptureRef | undefined }): ReactNode {
  const { gl, scene, camera, invalidate } = useThree();
  useEffect(() => {
    const capture = (): string | null => {
      if (captureRef === undefined) { return null; }
      const temporaryScene = new Scene();
      temporaryScene.background = new Color("#000000");
      const disposables: Array<{ geometry: BufferGeometry; material: MeshBasicMaterial }> = [];
      for (const jaw of ["upper", "lower"]) {
        const source = captureRef.sources.get(jaw);
        if (source === undefined || !source.isVisible()) { continue; }
        source.updateWorldMatrix(true, false);
        const geometry = source.geometry.clone();
        const colors = new Float32Array(geometry.getAttribute("position").count * 3);
        const color = new Color();
        for (let vertex = 0; vertex < geometry.getAttribute("position").count; vertex += 1) {
          const tooth = source.faceTooth[Math.floor(vertex / 3)] ?? 0;
          if (tooth === 0) { color.set("#666666"); } else { color.setHSL(((tooth * 47) % 360) / 360, 0.8, 0.58); }
          colors[vertex * 3] = color.r;
          colors[vertex * 3 + 1] = color.g;
          colors[vertex * 3 + 2] = color.b;
        }
        geometry.setAttribute("color", new BufferAttribute(colors, 3));
        const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
        const mesh = new Mesh(geometry, material);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(source.matrixWorld);
        mesh.frustumCulled = false;
        temporaryScene.add(mesh);
        disposables.push({ geometry, material });
      }
      if (disposables.length === 0) { return null; }
      gl.render(temporaryScene, camera);
      const image = gl.domElement.toDataURL("image/png");
      gl.render(scene, camera);
      invalidate();
      for (const item of disposables) { item.geometry.dispose(); item.material.dispose(); }
      return image;
    };
    if (captureRef !== undefined) { captureRef.current = capture; }
    return () => { if (captureRef !== undefined && captureRef.current === capture) { captureRef.current = null; } };
  }, [gl, scene, camera, captureRef, invalidate]);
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
  return <Canvas frameloop="demand" camera={{ position: [0, 2, 27], fov: 36 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} onContextMenu={(e) => { e.preventDefault(); }}><ResponsiveCamera resetKey={props.resetKey} /><StudioLights /><Meshes geometries={geometries} props={props} /><MaskCapture captureRef={props.captureRef} /><OrbitControls key={props.resetKey} enablePan={false} enableRotate={false} enableDamping={false} zoomSpeed={0.6} minDistance={12} maxDistance={90} /><Finish /></Canvas>;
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

## `src/components/odontogram/ToothFaceButtons.tsx`

```tsx
import type { ReactNode } from "react";
import type { Face } from "@/lib/odontogram";

type Props = { faces: ReadonlyArray<Face>; selected: Face; disabled: boolean; onSelect: (face: Face) => void; viewer?: boolean };

/**
 * One set of synchronized anatomical view controls.
 * @param props - Available faces, selection, callback and layout.
 * @param props.faces - Faces available for this tooth.
 * @param props.selected - Currently selected face.
 * @param props.disabled - Whether a tooth is unavailable.
 * @param props.onSelect - Selection callback.
 * @param props.viewer - Use the viewer's compact layout.
 * @returns Accessible face buttons.
 */
export function ToothFaceButtons({ faces, selected, disabled, onSelect, viewer = false }: Props): ReactNode {
  return <div className={viewer ? "mt-3 grid grid-cols-3 gap-1" : "grid grid-cols-4 gap-1"} role="group" aria-label={viewer ? "Vistas rápidas do dente" : "Faces do dente"}>
    {faces.map((face) => <button key={face} type="button" disabled={disabled} aria-pressed={selected === face} onClick={() => { onSelect(face); }} className={selected === face ? "pax-well pax-mini" : "pax-key pax-mini"}>{viewer && face === "apical" ? "Apical / implante" : face}</button>)}
  </div>;
}
```

## `src/components/odontogram/filled-tooth.ts`

```ts
import type { BufferGeometry } from "three";
import { useEffect, useMemo, useState } from "react";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { extractScanCrown } from "@/lib/scan-crown";
import type { ScanCrown } from "@/lib/scan-crown";
import type { SolidMesh, ToothFrame } from "@/lib/tooth-reconstruction";
import { toLocal } from "@/lib/tooth-reconstruction";
import { finishScanSurface } from "@/lib/scan-surface-finish";
import { cutPlan } from "@/lib/tooth-contact";
import { moldWindow, robustExtent } from "@/lib/tooth-fill";
import type { MoldWindow } from "@/lib/tooth-fill";
import { cachedAtlasTooth } from "./AtlasCrownFill";
import { toothModelUrl } from "./anatomy-assets";
import type { JawScan } from "./real-tooth";
import { crownEmergenceOutline, implantSeatFromCervical } from "@/lib/implant-placement";
import type { AnatomicalImplantSeat, Point3 } from "@/lib/implant-placement";
import { adjustedImplantSeat, estimateCrownAxis } from "@/lib/implant-fit";
import { implantAxisExit } from "@/lib/implant-exit";
import type { ImplantAdjustment } from "@/lib/implants";
import { createVeneerMesh, meshGeometry } from "@/lib/scan-restorations";

export type Prepared = { crown: ScanCrown; finish: ReturnType<typeof finishScanSurface> };
/** Per-scan cache: a tooth is extracted and finished once, so later clicks show it at once. */
const preparedCache = new WeakMap<JawScan, Map<number, Prepared | null>>();
const filledCache = new WeakMap<JawScan, Map<number, Promise<BufferGeometry | null>>>();

/**
 * Shared normalized scan seat; arch placement restores the crown's baseZ separately.
 * @param scan - Segmented jaw.
 * @param tooth - FDI tooth.
 * @param filledCrown - Same filled crown used by the panel, never a different scan shell.
 * @param adjustment - Optional translation and inclination in tooth coordinates.
 * @returns Cervical implant seat in the same frame as the filled crown, or null.
 */
export function scanImplantSeat(scan: JawScan, tooth: number, filledCrown: BufferGeometry, adjustment?: ImplantAdjustment): AnatomicalImplantSeat | null {
  const body = scan.bodies.get(tooth);
  if (body === undefined) { return null; }
  const prepared = preparedTooth(scan, tooth, body.solid.frame);
  if (prepared === null) { return null; }
  const outline = crownEmergenceOutline(filledCrown.getAttribute("position").array, prepared.crown.height);
  const estimate = estimateCrownAxis(filledCrown.getAttribute("position").array, prepared.crown.height);
  const seat = implantSeatFromCervical(estimate?.center ?? outline.center, estimate?.axis ?? [0, 0, 1], body.solid.cervicalRadius);
  return seat === null ? null : adjustedImplantSeat({ ...seat, emergenceRadiiMm: outline.radii }, adjustment);
}

export function preparedTooth(scan: JawScan, tooth: number, frame: ToothFrame): Prepared | null {
  let teeth = preparedCache.get(scan);
  if (teeth === undefined) { teeth = new Map(); preparedCache.set(scan, teeth); }
  const cached = teeth.get(tooth);
  if (cached !== undefined) { return cached; }
  const crown = extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, frame);
  const result = crown === null ? null : { crown, finish: finishScanSurface(crown.geometry) };
  teeth.set(tooth, result);
  return result;
}

/**
 * Scan points allowed to shape the crown: tight towards a touching neighbour, free on a terminal side.
 * @param scan - Segmented jaw.
 * @param tooth - FDI tooth.
 * @param frame - Tooth frame.
 * @param crownGeometry - Scan crown in the tooth frame.
 * @returns Mesiodistal window in the tooth frame.
 */
export function windowFor(scan: JawScan, tooth: number, frame: ToothFrame, crownGeometry: ReturnType<typeof finishScanSurface>["geometry"]): MoldWindow {
  const plan = cutPlan(tooth, new Set(scan.bodies.keys()));
  const positions = crownGeometry.getAttribute("position").array;
  const rough = robustExtent(positions, 0);
  const centre = (rough[0] + rough[1]) / 2;
  const side = (neighbour: number | null): number | null => {
    const site = scan.seg.sites.find((entry) => entry.tooth === neighbour);
    if (site === undefined) { return null; }
    return (toLocal(site.position, frame)[0] ?? 0) - centre;
  };
  const mesialOffset = side(plan.mesial.tooth);
  const distalOffset = side(plan.distal.tooth);
  let mesialSign: 1 | -1 = 1;
  if (mesialOffset !== null) { mesialSign = mesialOffset >= 0 ? 1 : -1; }
  else if (distalOffset !== null) { mesialSign = distalOffset >= 0 ? -1 : 1; }
  const mesialTouching = plan.mesial.contact === "touching";
  const distalTouching = plan.distal.contact === "touching";
  // Do lado com vizinho, os últimos pontos costumam ser a casca do dente ao lado: corte mais justo.
  const plusTouching = mesialSign === 1 ? mesialTouching : distalTouching;
  const minusTouching = mesialSign === 1 ? distalTouching : mesialTouching;
  const extent: [number, number] = [
    robustExtent(positions, 0, minusTouching ? 0.07 : 0.02, 0.5)[0],
    robustExtent(positions, 0, 0.5, plusTouching ? 0.93 : 0.98)[1],
  ];
  return moldWindow(extent, mesialSign, mesialTouching, distalTouching);
}

/**
 * The same filled crown the isolated-tooth panel shows, built outside the 3D view
 * (for the prosthetist's veneer STL).
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @returns Filled crown in the tooth frame, or null when the tooth or its model is missing.
 */
async function buildFilledCrown(scan: JawScan, tooth: number): Promise<BufferGeometry | null> {
  const body = scan.bodies.get(tooth);
  const url = toothModelUrl(tooth);
  if (body === undefined || url === null) { return null; }
  const prepared = preparedTooth(scan, tooth, body.solid.frame);
  if (prepared === null) { return null; }
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const built = cachedAtlasTooth(gltf.scene, tooth, prepared.finish.geometry, prepared.crown.height, windowFor(scan, tooth, body.solid.frame, prepared.finish.geometry));
  return built?.crown ?? null;
}

/**
 * One pending/completed filled crown per scan and FDI for preview and export.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI number.
 * @returns Cached normalized filled crown, or null when unavailable.
 */
export function loadFilledCrown(scan: JawScan, tooth: number): Promise<BufferGeometry | null> {
  let teeth = filledCache.get(scan);
  if (teeth === undefined) { teeth = new Map(); filledCache.set(scan, teeth); }
  const existing = teeth.get(tooth);
  if (existing !== undefined) { return existing; }
  const pending = buildFilledCrown(scan, tooth).catch(() => { teeth.delete(tooth); throw new Error("Não foi possível carregar o dente preenchido."); });
  teeth.set(tooth, pending);
  return pending;
}

/**
 * Waits for the same filled cervical surface in both implant views instead of fitting a scan fragment.
 * @param scan - Segmented jaw.
 * @param tooth - FDI number.
 * @param adjustment - Optional translation and inclination in tooth coordinates.
 * @returns Shared normalized implant seat, or null while its tooth is unavailable.
 */
export function useScanImplantSeat(scan: JawScan, tooth: number, adjustment?: ImplantAdjustment): AnatomicalImplantSeat | null {
  const [result, setResult] = useState<{ scan: JawScan; tooth: number; crown: BufferGeometry } | null>(null);
  useEffect(() => {
    let active = true;
    void loadFilledCrown(scan, tooth).then((crown) => {
      if (active && crown !== null) { setResult({ scan, tooth, crown }); }
      return null;
    }).catch(() => { if (active) { setResult(null); } });
    return () => { active = false; };
  }, [scan, tooth]);
  const base = useMemo(() => result === null || result.scan !== scan || result.tooth !== tooth ? null : scanImplantSeat(scan, tooth, result.crown), [result, scan, tooth]);
  return useMemo(() => base === null ? null : adjustedImplantSeat(base, adjustment), [base, adjustment]);
}

/**
 * Computes the current axis exit on the same filled crown used to seat the implant.
 * @param scan - Segmented jaw.
 * @param tooth - FDI tooth.
 * @param seat - Current adjusted implant seat.
 * @returns Exit point in normalized tooth millimetres, or null.
 */
export function useScanImplantExit(scan: JawScan, tooth: number, seat: AnatomicalImplantSeat | null): Point3 | null {
  const [result, setResult] = useState<{ scan: JawScan; tooth: number; crown: BufferGeometry } | null>(null);
  useEffect(() => {
    let active = true;
    void loadFilledCrown(scan, tooth).then((crown) => {
      if (active && crown !== null) { setResult({ scan, tooth, crown }); }
      return null;
    }).catch(() => { if (active) { setResult(null); } });
    return () => { active = false; };
  }, [scan, tooth]);
  return useMemo(() => result === null || result.scan !== scan || result.tooth !== tooth || seat === null ? null : implantAxisExit(result.crown, seat), [result, scan, tooth, seat]);
}

/**
 * All three veneer paths use the filled crown; a failure never silently substitutes a scan shell.
 * @param scan - Segmented jaw.
 * @param tooth - FDI number.
 * @param thickness - Thickness in millimetres.
 * @returns Shared veneer mesh in normalized tooth coordinates, or null.
 */
export async function loadScanVeneer(scan: JawScan, tooth: number, thickness: number): Promise<SolidMesh | null> {
  const crown = await loadFilledCrown(scan, tooth);
  return crown === null ? null : createVeneerMesh(scan, tooth, thickness, crown);
}

/**
 * Loads the identical veneer for either 3D panel, with no stale tooth after selection changes.
 * @param scan - Segmented jaw.
 * @param tooth - FDI number.
 * @param thickness - Optional thickness; undefined hides the veneer.
 * @returns View-owned geometry of the shared normalized mesh, or null.
 */
export function useScanVeneer(scan: JawScan, tooth: number, thickness: number | undefined): BufferGeometry | null {
  const [result, setResult] = useState<{ scan: JawScan; tooth: number; thickness: number; mesh: SolidMesh } | null>(null);
  useEffect(() => {
    let active = true;
    if (thickness !== undefined) {
      void loadScanVeneer(scan, tooth, thickness).then((mesh) => {
        if (active && mesh !== null) { setResult({ scan, tooth, thickness, mesh }); }
        return null;
      }).catch(() => { if (active) { setResult(null); } });
    }
    return () => { active = false; };
  }, [scan, tooth, thickness]);
  const geometry = useMemo(() => result === null || result.scan !== scan || result.tooth !== tooth || result.thickness !== thickness ? null : meshGeometry(result.mesh), [result, scan, tooth, thickness]);
  useEffect(() => () => { geometry?.dispose(); }, [geometry]);
  return geometry;
}
```

## `src/lib/implant-crown-boolean.ts`

```ts
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Manifold, ManifoldToplevel, Mat4 } from "manifold-3d";
import type { Point3 } from "@/lib/implant-placement";
import type { SolidMesh } from "@/lib/tooth-reconstruction";
import { binaryStl } from "@/lib/scan-restorations";

export type ScrewChannel = { start: Point3; axis: Point3; lengthMm: number; diameterMm: number };
export type ImplantCrownInput = { crown: SolidMesh; interfaceVoid: SolidMesh; channel: ScrewChannel };

let enginePromise: Promise<ManifoldToplevel> | null = null;

function engine(): Promise<ManifoldToplevel> {
  enginePromise ??= import("manifold-3d").then(async (module) => {
    const api = await module.default();
    api.setup();
    return api;
  }).catch(() => { enginePromise = null; throw new Error("Não foi possível iniciar o motor de geometria."); });
  return enginePromise;
}

function validMesh(mesh: SolidMesh): boolean {
  if (mesh.positions.length < 12 || mesh.positions.length % 3 !== 0 || mesh.index.length < 12 || mesh.index.length % 3 !== 0) { return false; }
  return mesh.positions.every((value) => Number.isFinite(value)) && mesh.index.every((index) => index < mesh.positions.length / 3);
}

function channelMatrix(start: Point3, axis: Vector3): Mat4 {
  const rotation = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), axis);
  const values = new Matrix4().compose(new Vector3(...start), rotation, new Vector3(1, 1, 1)).elements;
  return [values[0] ?? 0, values[1] ?? 0, values[2] ?? 0, values[3] ?? 0,
    values[4] ?? 0, values[5] ?? 0, values[6] ?? 0, values[7] ?? 0,
    values[8] ?? 0, values[9] ?? 0, values[10] ?? 0, values[11] ?? 0,
    values[12] ?? 0, values[13] ?? 0, values[14] ?? 0, values[15] ?? 0];
}

/**
 * Subtracts a supplied implant-interface void and through-channel from a closed crown.
 * Both input meshes and the channel must already share the same millimetre frame.
 * @param input - Closed crown, closed interface tool and fully specified channel.
 * @returns A new closed crown mesh; throws when geometry or intersections are invalid.
 */
export async function buildImplantCrown(input: ImplantCrownInput): Promise<SolidMesh> {
  const { crown, interfaceVoid, channel } = input;
  if (!validMesh(crown) || !validMesh(interfaceVoid)) { throw new Error("Coroa e ferramenta do encaixe precisam de malhas triangulares válidas."); }
  if (![...channel.start, ...channel.axis, channel.lengthMm, channel.diameterMm].every((value) => Number.isFinite(value)) || channel.lengthMm <= 0 || channel.diameterMm <= 0) { throw new Error("Informe eixo, comprimento e diâmetro válidos para o canal."); }
  const direction = new Vector3(...channel.axis);
  if (direction.lengthSq() < 1e-12) { throw new Error("O eixo do canal não pode ser nulo."); }
  direction.normalize();
  const api = await engine();
  const allocated: Array<Manifold> = [];
  const keep = (solid: Manifold): Manifold => { allocated.push(solid); return solid; };
  try {
    const body = keep(new api.Manifold(new api.Mesh({ numProp: 3, vertProperties: crown.positions, triVerts: crown.index })));
    const pocket = keep(new api.Manifold(new api.Mesh({ numProp: 3, vertProperties: interfaceVoid.positions, triVerts: interfaceVoid.index })));
    const rawChannel = keep(api.Manifold.cylinder(channel.lengthMm, channel.diameterMm / 2, channel.diameterMm / 2, 96));
    const tool = keep(rawChannel.transform(channelMatrix(channel.start, direction)));
    const overlap = keep(body.intersect(pocket));
    const joined = keep(overlap.intersect(tool));
    const channelInside = keep(body.intersect(tool));
    const end = new Vector3(...channel.start).addScaledVector(direction, channel.lengthMm);
    const crossings = body.rayCast([channel.start[0], channel.start[1], channel.start[2]], [end.x, end.y, end.z]);
    if (body.volume() <= 1e-6 || overlap.volume() <= 1e-6 || pocket.volume() - overlap.volume() <= 1e-6 || joined.volume() <= 1e-6 || channelInside.volume() <= 1e-6 || crossings.length < 2) {
      throw new Error("A ferramenta do encaixe e o canal devem atravessar a coroa e se encontrar.");
    }
    const hollow = keep(body.subtract(pocket));
    const result = keep(hollow.subtract(tool));
    if (result.status() !== "NoError" || result.volume() <= 1e-6 || result.volume() >= body.volume() - 1e-6) { throw new Error("Não foi possível produzir uma coroa sólida com canal."); }
    const components = result.decompose();
    const count = components.length;
    for (const component of components) { component.delete(); }
    if (count !== 1) { throw new Error("A subtração dividiu a coroa em partes separadas."); }
    const mesh = result.getMesh();
    if (mesh.numProp !== 3 || mesh.triVerts.length === 0) { throw new Error("A coroa resultante está vazia ou tem formato inesperado."); }
    return { positions: Float32Array.from(mesh.vertProperties), index: Uint32Array.from(mesh.triVerts) };
  } finally {
    for (const solid of allocated.toReversed()) { solid.delete(); }
  }
}

/**
 * Serializes the Boolean result to a binary STL in the same input coordinates.
 * @param input - Crown, interface void and channel in one coordinate frame.
 * @returns Binary STL bytes.
 */
export async function buildImplantCrownStl(input: ImplantCrownInput): Promise<Uint8Array<ArrayBuffer>> {
  const mesh = await buildImplantCrown(input);
  return binaryStl(mesh.positions, mesh.index);
}
```

## `src/lib/implant-crown-frame.ts`

```ts
import { Matrix4, Quaternion, Vector3 } from "three";
import type { AnatomicalImplantSeat } from "@/lib/implant-placement";
import type { SolidMesh } from "@/lib/tooth-reconstruction";
import { buildImplantCrown } from "@/lib/implant-crown-boolean";
import { transformSolid } from "@/lib/stl-solid";

function rigidMillimetreFrame(matrix: Matrix4): boolean {
  const e = matrix.elements;
  if (!e.every((value) => Number.isFinite(value))) { return false; }
  const x = new Vector3(e[0], e[1], e[2]);
  const y = new Vector3(e[4], e[5], e[6]);
  const z = new Vector3(e[8], e[9], e[10]);
  const unit = [x.length(), y.length(), z.length()].every((value) => Math.abs(value - 1) < 1e-5);
  const orthogonal = Math.abs(x.dot(y)) < 1e-5 && Math.abs(x.dot(z)) < 1e-5 && Math.abs(y.dot(z)) < 1e-5;
  const affine = Math.abs(e[3] ?? 0) < 1e-5 && Math.abs(e[7] ?? 0) < 1e-5 && Math.abs(e[11] ?? 0) < 1e-5 && Math.abs((e[15] ?? 0) - 1) < 1e-5;
  return unit && orthogonal && affine && Math.abs(matrix.determinant() - 1) < 1e-5;
}

/**
 * Positions an implant-local void on the shared tooth seat and exports in the original arch frame.
 * @param crownArch - Closed crown in original arch millimetres.
 * @param interfaceLocal - Closed void with platform origin and implant axis +Z.
 * @param seat - Implant seat in normalized tooth coordinates.
 * @param toothToArch - Normalized tooth-to-arch matrix including the removed base Z.
 * @param diameterMm - Actual requested screw-channel diameter.
 * @param indexAngleDeg - Clocking of the component around its local +Z axis in degrees.
 * @returns Closed crown in original arch millimetres.
 */
export async function buildCrownInArch(crownArch: SolidMesh, interfaceLocal: SolidMesh, seat: AnatomicalImplantSeat, toothToArch: Matrix4, diameterMm: number, indexAngleDeg: number): Promise<SolidMesh> {
  if (!rigidMillimetreFrame(toothToArch)) { throw new Error("A transformação da arcada precisa preservar milímetros e orientação."); }
  const crownLocal = transformSolid(crownArch, toothToArch.clone().invert());
  const axis = new Vector3(...seat.axis).normalize();
  const platform = new Vector3(...seat.platform);
  if (!Number.isFinite(indexAngleDeg)) { throw new TypeError("Informe a rotação do encaixe em graus."); }
  const localZ = new Vector3(0, 0, 1);
  const align = new Quaternion().setFromUnitVectors(localZ, axis);
  const clocking = new Quaternion().setFromAxisAngle(localZ, indexAngleDeg * Math.PI / 180);
  const toolMatrix = new Matrix4().compose(platform, align.multiply(clocking), new Vector3(1, 1, 1));
  const toolLocal = transformSolid(interfaceLocal, toolMatrix);
  let low = Number.POSITIVE_INFINITY; let high = Number.NEGATIVE_INFINITY;
  const point = new Vector3();
  for (let i = 0; i < crownLocal.positions.length; i += 3) {
    point.set(crownLocal.positions[i] ?? 0, crownLocal.positions[i + 1] ?? 0, crownLocal.positions[i + 2] ?? 0).sub(platform);
    const projected = point.dot(axis);
    low = Math.min(low, projected); high = Math.max(high, projected);
  }
  const start = platform.clone().addScaledVector(axis, low - 2);
  const result = await buildImplantCrown({ crown: crownLocal, interfaceVoid: toolLocal, channel: { start: [start.x, start.y, start.z], axis: [axis.x, axis.y, axis.z], lengthMm: high - low + 4, diameterMm } });
  return transformSolid(result, toothToArch);
}
```

## `src/lib/implant-exit.ts`

```ts
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import type { BufferGeometry } from "three";
import type { AnatomicalImplantSeat, Point3 } from "@/lib/implant-placement";

/**
 * Finds the last intersection of the implant axis with the supplied crown surface.
 * @param crown - Crown surface in normalized tooth coordinates.
 * @param seat - Implant seat in those same coordinates.
 * @returns Surface exit point in millimetres, or null when the axis misses the crown.
 */
export function implantAxisExit(crown: BufferGeometry, seat: AnatomicalImplantSeat): Point3 | null {
  const direction = new Vector3(...seat.axis);
  if (direction.lengthSq() < 1e-12) { return null; }
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const mesh = new Mesh(crown, material);
  mesh.updateMatrixWorld();
  const ray = new Raycaster(new Vector3(...seat.platform), direction.normalize());
  const hits = ray.intersectObject(mesh, false);
  material.dispose();
  const last = hits.at(-1);
  return last === undefined ? null : [last.point.x, last.point.y, last.point.z];
}
```

## `src/lib/implant-fit.ts`

```ts
import { Euler, MathUtils, Vector3 } from "three";
import { PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import type { AnatomicalImplantSeat, Point3 } from "@/lib/implant-placement";
import type { ImplantAdjustment } from "@/lib/implants";

export type CrownAxisEstimate = { center: Point3; axis: Point3; sections: number };

type Section = { z: number; x: number; y: number };

function quantile(values: Array<number>, fraction: number): number {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) * fraction)] ?? 0;
}

function sectionAt(positions: ArrayLike<number>, low: number, high: number): Section | null {
  const x: Array<number> = [];
  const y: Array<number> = [];
  const z: Array<number> = [];
  for (let i = 0; i + 2 < positions.length; i += 3) {
    const px = positions[i]; const py = positions[i + 1]; const pz = positions[i + 2];
    if (px === undefined || py === undefined || pz === undefined || !Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz) || pz < low || pz >= high) { continue; }
    x.push(px); y.push(py); z.push(pz);
  }
  if (x.length < 24) { return null; }
  const xLow = quantile(x, 0.1); const xHigh = quantile(x, 0.9);
  const yLow = quantile(y, 0.1); const yHigh = quantile(y, 0.9);
  if (xHigh - xLow < 0.2 || yHigh - yLow < 0.2) { return null; }
  return { z: quantile(z, 0.5), x: (xLow + xHigh) / 2, y: (yLow + yHigh) / 2 };
}

function medianSlope(sections: ReadonlyArray<Section>, coordinate: "x" | "y"): number {
  const slopes: Array<number> = [];
  for (let i = 0; i < sections.length; i += 1) {
    const a = sections[i];
    if (a === undefined) { continue; }
    for (let j = i + 1; j < sections.length; j += 1) {
      const b = sections[j];
      if (b === undefined || Math.abs(b.z - a.z) < 0.25) { continue; }
      slopes.push((b[coordinate] - a[coordinate]) / (b.z - a.z));
    }
  }
  return slopes.length === 0 ? 0 : quantile(slopes, 0.5);
}

/**
 * Estimates a crown centreline from trimmed cross-sections in normalized tooth millimetres.
 * @param positions - Crown points as x, y, z triples.
 * @param height - Normalized crown height in millimetres.
 * @returns Suggested centreline, or null when the sections are insufficient.
 */
export function estimateCrownAxis(positions: ArrayLike<number>, height: number): CrownAxisEstimate | null {
  if (!Number.isFinite(height) || height <= 0 || positions.length < 72 || positions.length % 3 !== 0) { return null; }
  const sections: Array<Section> = [];
  for (let i = 0; i < 8; i += 1) {
    const section = sectionAt(positions, height * (0.04 + i * 0.09), height * (0.13 + i * 0.09));
    if (section !== null) { sections.push(section); }
  }
  if (sections.length < 4) { return null; }
  const slopeX = medianSlope(sections, "x"); const slopeY = medianSlope(sections, "y");
  // Bound a numerically unstable fit; the operator can still change either inclination.
  if (Math.hypot(slopeX, slopeY) > Math.tan(Math.PI / 4)) { return null; }
  const centerX = quantile(sections.map((section) => section.x - slopeX * section.z), 0.5);
  const centerY = quantile(sections.map((section) => section.y - slopeY * section.z), 0.5);
  const length = Math.hypot(slopeX, slopeY, 1);
  return { center: [centerX, centerY, 0], axis: [slopeX / length, slopeY / length, 1 / length], sections: sections.length };
}

/**
 * Applies reversible tooth-frame adjustments while keeping the cervical pivot fixed on rotation.
 * @param seat - Suggested seat in tooth coordinates in millimetres.
 * @param adjustment - User translation and inclination, when present.
 * @returns Adjusted seat in the same coordinates.
 */
export function adjustedImplantSeat(seat: AnatomicalImplantSeat, adjustment: ImplantAdjustment | undefined): AnatomicalImplantSeat {
  if (adjustment === undefined || !Object.values(adjustment).every((value) => Number.isFinite(value))) { return seat; }
  const oldAxis = new Vector3(...seat.axis).normalize();
  const pivot = new Vector3(...seat.platform).addScaledVector(oldAxis, PLATFORM_BELOW_CEJ_MM);
  const rotation = new Euler(MathUtils.degToRad(adjustment.tiltXDeg), MathUtils.degToRad(adjustment.tiltYDeg), 0);
  const axis = oldAxis.clone().applyEuler(rotation).normalize();
  const platform = pivot.add(new Vector3(adjustment.xMm, adjustment.yMm, adjustment.zMm)).addScaledVector(axis, -PLATFORM_BELOW_CEJ_MM);
  return { ...seat, platform: [platform.x, platform.y, platform.z], axis: [axis.x, axis.y, axis.z] };
}
```

## `src/lib/implants.ts`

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

export type ImplantAdjustment = { xMm: number; yMm: number; zMm: number; tiltXDeg: number; tiltYDeg: number };
export type PlacedImplant = { type: string; material: string; crown: boolean; adjustment?: ImplantAdjustment; channelDiameterMm?: number | null };

const all = [1, 2, 3, 4, 5, 6, 7, 8];
const both: ReadonlyArray<"upper" | "lower"> = ["upper", "lower"];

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

## `src/lib/stl-solid.ts`

```ts
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import type { Matrix4 } from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { SolidMesh } from "@/lib/tooth-reconstruction";

/**
 * Reads STL triangles and welds matching positions for subsequent solid validation.
 * @param bytes - Binary or ASCII STL bytes.
 * @returns Indexed mesh in the original STL coordinates.
 */
export function solidFromStl(bytes: ArrayBuffer): SolidMesh {
  const input = new STLLoader().parse(bytes);
  const raw = new BufferGeometry();
  const positions = input.getAttribute("position");
  if (positions === undefined || positions.count < 12) { input.dispose(); throw new Error("STL sem triângulos suficientes."); }
  raw.setAttribute("position", new BufferAttribute(Float32Array.from(positions.array), 3));
  const welded = mergeVertices(raw, 1e-5);
  const index = welded.getIndex();
  if (index === null) { input.dispose(); raw.dispose(); welded.dispose(); throw new Error("Não foi possível indexar o STL."); }
  const result = { positions: Float32Array.from(welded.getAttribute("position").array), index: Uint32Array.from(index.array) };
  input.dispose(); raw.dispose(); welded.dispose();
  return result;
}

/**
 * Applies a matrix to a solid without modifying the source.
 * @param mesh - Input indexed solid.
 * @param matrix - Coordinate-frame transformation.
 * @returns Transformed copy.
 */
export function transformSolid(mesh: SolidMesh, matrix: Matrix4): SolidMesh {
  const output = new Float32Array(mesh.positions.length);
  const point = new Vector3();
  for (let i = 0; i < output.length; i += 3) {
    point.set(mesh.positions[i] ?? 0, mesh.positions[i + 1] ?? 0, mesh.positions[i + 2] ?? 0).applyMatrix4(matrix);
    output[i] = point.x; output[i + 1] = point.y; output[i + 2] = point.z;
  }
  return { positions: output, index: Uint32Array.from(mesh.index) };
}
```

## `src/lib/tooth-render.ts`

```ts
import { z } from "zod";
import type { PlacedImplant } from "@/lib/implants";

/** Yaw angles (degrees) of the realistic render set: one subdivision every 90°, i.e. every 45°. */
export const RENDER_YAWS: ReadonlyArray<number> = [0, 45, 90, 135, 180, 225, 270, 315];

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
 * A rendered image must belong to the current tooth plan, not hide a changed implant or veneer.
 * @param tooth - FDI tooth.
 * @param canal - Canal visibility.
 * @param crownOpen - Open crown visibility.
 * @param implant - Current implant, when present.
 * @param veneer - Current veneer profile, when present.
 * @returns Stable key for exactly this presentation state.
 */
export function toothViewPlanKey(tooth: number, canal: boolean, crownOpen: boolean, implant: PlacedImplant | null = null, veneer: string | null = null): string {
  return JSON.stringify([tooth, canal, crownOpen, implant?.type ?? null, implant?.material ?? null, implant?.crown ?? null, implant?.adjustment ?? null, implant?.channelDiameterMm ?? null, veneer ?? null]);
}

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

## `src/lib/tooth-view-presets.ts`

```ts
import type { Face, Tooth } from "@/lib/odontogram";
import type { ViewerAngles } from "@/lib/viewer-navigation";

/**
 * Returns the tooth rotation associated with a named surface.
 * @param tooth - FDI tooth with quadrant and upper/lower jaw.
 * @param face - Chosen anatomical surface.
 * @returns Viewer yaw and pitch in degrees.
 */
export function toothFaceAngles(tooth: Tooth, face: Face): ViewerAngles {
  if (face === "incisal" || face === "oclusal") { return { yaw: 0, pitch: 80 }; }
  if (face === "apical") { return { yaw: 0, pitch: -80 }; }
  if (face === "palatina" || face === "lingual") { return { yaw: 180, pitch: 0 }; }
  const mesialLeft = tooth.quadrant === 1 || tooth.quadrant === 3;
  if (face === "mesial") { return { yaw: mesialLeft ? 90 : 270, pitch: 0 }; }
  if (face === "distal") { return { yaw: mesialLeft ? 270 : 90, pitch: 0 }; }
  return { yaw: 0, pitch: 0 };
}
```

## `src/test/implant-atlas-reference.test.ts`

```ts
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { BufferAttribute, BufferGeometry } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { buildAtlasTooth } from "@/components/odontogram/AtlasCrownFill";
import { estimateCrownAxis } from "@/lib/implant-fit";

const atlasPath = process.env["PAXMIND_ATLAS_11"];

describe("eixo no modelo de referência do dente 11", () => {
  it.skipIf(atlasPath === undefined)("constrói a coroa do atlas e produz um eixo finito", async () => {
    if (atlasPath === undefined) { throw new Error("PAXMIND_ATLAS_11 ausente"); }
    const bytes = await readFile(atlasPath);
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(Uint8Array.from(bytes).buffer, "");
    const points: Array<number> = [];
    for (let level = 0; level <= 10; level += 1) {
      for (let step = 0; step < 64; step += 1) {
        const angle = (step / 64) * Math.PI * 2;
        points.push(3.7 * Math.cos(angle), 2.2 * Math.sin(angle), level * 0.9);
      }
    }
    const scan = new BufferGeometry();
    scan.setAttribute("position", new BufferAttribute(Float32Array.from(points), 3));
    const built = buildAtlasTooth(gltf.scene, 11, scan, 9, { minX: -4.5, maxX: 4.5 });
    expect(built).not.toBeNull();
    if (built === null) { return; }
    const result = estimateCrownAxis(built.crown.getAttribute("position").array, 9);
    expect(result).not.toBeNull();
    if (result !== null) {
      expect(result.sections).toBeGreaterThanOrEqual(4);
      expect(result.center.every((value) => Number.isFinite(value))).toBe(true);
      expect(Math.hypot(...result.axis)).toBeCloseTo(1, 6);
    }
    built.crown.dispose(); built.root?.dispose(); built.canal?.dispose(); scan.dispose();
  }, 30_000);
});
```

## `src/test/implant-crown-boolean.test.ts`

```ts
import Module from "manifold-3d";
import { describe, expect, it } from "vitest";
import { buildImplantCrown, buildImplantCrownStl } from "@/lib/implant-crown-boolean";
import type { ImplantCrownInput } from "@/lib/implant-crown-boolean";
import type { SolidMesh } from "@/lib/tooth-reconstruction";
import { solidFromStl, transformSolid } from "@/lib/stl-solid";
import { buildCrownInArch } from "@/lib/implant-crown-frame";
import { Matrix4 } from "three";
import type { AnatomicalImplantSeat } from "@/lib/implant-placement";

async function fixtures(): Promise<ImplantCrownInput> {
  const api = await Module();
  api.setup();
  const base = api.Manifold.cube([8, 6, 10], true);
  const crown = base.translate([0, 0, 5]);
  const raw = api.Manifold.cylinder(4, 1.2, 1.2, 48);
  const cavity = raw.translate([0, 0, -1]);
  const outer = crown.getMesh();
  const inner = cavity.getMesh();
  const result: ImplantCrownInput = {
    crown: { positions: Float32Array.from(outer.vertProperties), index: Uint32Array.from(outer.triVerts) },
    interfaceVoid: { positions: Float32Array.from(inner.vertProperties), index: Uint32Array.from(inner.triVerts) },
    channel: { start: [0, 0, -2], axis: [0, 0, 1], lengthMm: 14, diameterMm: 1.6 },
  };
  cavity.delete(); raw.delete(); crown.delete(); base.delete();
  return result;
}

async function probe(mesh: SolidMesh, points: Array<[number, number, number]>): Promise<Array<number>> {
  const api = await Module(); api.setup();
  const solid = new api.Manifold(new api.Mesh({ numProp: 3, vertProperties: mesh.positions, triVerts: mesh.index }));
  const winding = solid.windingNumber(points);
  solid.delete();
  return winding;
}

describe("coroa com encaixe e canal booleano", () => {
  it("remove material de verdade e devolve uma malha sólida que pode ser salva em STL", async () => {
    const input = await fixtures();
    const original = Float32Array.from(input.crown.positions);
    const output = await buildImplantCrown(input);
    expect(await probe(output, [[0, 0, 1], [0, 0, 5], [2, 0, 5]])).toEqual([0, 0, 1]);
    expect(Array.from(input.crown.positions)).toEqual(Array.from(original));
    const stl = await buildImplantCrownStl(input);
    expect(new DataView(stl.buffer).getUint32(80, true)).toBe(output.index.length / 3);
    expect(stl.byteLength).toBe(84 + output.index.length / 3 * 50);
    const reopened = solidFromStl(stl.buffer);
    expect(await probe(reopened, [[0, 0, 1], [0, 0, 5], [2, 0, 5]])).toEqual([0, 0, 1]);
  });
  it("recusa um canal que não encontra a cavidade do componente", async () => {
    const input = await fixtures();
    input.channel = { ...input.channel, start: [3, 0, -2] };
    await expect(buildImplantCrown(input)).rejects.toThrow("se encontrar");
  });
  it("recusa malha aberta para a coroa", async () => {
    const input = await fixtures();
    input.crown = { positions: input.crown.positions, index: input.crown.index.slice(3) };
    await expect(buildImplantCrown(input)).rejects.toThrow();
  });
  it("acompanha um eixo inclinado sem reduzir a coroa a um círculo visual", async () => {
    const input = await fixtures();
    input.channel = { ...input.channel, axis: [0.1, 0, 1] };
    const output = await buildImplantCrown(input);
    expect(await probe(output, [[0.7, 0, 5], [2, 0, 5]])).toEqual([0, 1]);
  });
  it("mantém canal e encaixe alinhados após rotação e translação para a arcada", async () => {
    const input = await fixtures();
    const toArch = new Matrix4().makeRotationY(Math.PI / 2).setPosition(12, 5, -8);
    const crownArch = transformSolid(input.crown, toArch);
    const toolAtPlatform = transformSolid(input.interfaceVoid, new Matrix4().makeTranslation(0, 0, 2));
    const result = await buildCrownInArch(crownArch, toolAtPlatform, { platform: [0, 0, -2], axis: [0, 0, 1], emergenceRadiusMm: 3, emergenceRadiiMm: [3, 2] }, toArch, 1.6, 0);
    const local = transformSolid(result, toArch.clone().invert());
    expect(await probe(local, [[0, 0, 1], [0, 0, 5], [2, 0, 5]])).toEqual([0, 0, 1]);
  });
  it("mantém o eixo e gira só o encaixe indexado ao redor da plataforma", async () => {
    const input = await fixtures();
    const asymmetric = transformSolid(input.interfaceVoid, new Matrix4().makeScale(1.7, 1, 1));
    const seat: AnatomicalImplantSeat = { platform: [0, 0, 0], axis: [0, 0, 1], emergenceRadiusMm: 3, emergenceRadiiMm: [3, 2] };
    const unturned = await buildCrownInArch(input.crown, asymmetric, seat, new Matrix4(), 1.6, 0);
    const turned = await buildCrownInArch(input.crown, asymmetric, seat, new Matrix4(), 1.6, 90);
    const points: Array<[number, number, number]> = [[1.5, 0, 1], [0, 1.5, 1], [0, 0, 5]];
    expect(await probe(unturned, points)).toEqual([0, 1, 0]);
    expect(await probe(turned, points)).toEqual([1, 0, 0]);
  });
  it("recusa uma matriz que altera a escala em milímetros", async () => {
    const input = await fixtures();
    const seat: AnatomicalImplantSeat = { platform: [0, 0, -2], axis: [0, 0, 1], emergenceRadiusMm: 3, emergenceRadiiMm: [3, 2] };
    await expect(buildCrownInArch(input.crown, input.interfaceVoid, seat, new Matrix4().makeScale(2, 2, 2), 1.6, 0)).rejects.toThrow("preservar milímetros");
  });
});
```

## `src/test/implant-exit.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { BoxGeometry } from "three";
import { implantAxisExit } from "@/lib/implant-exit";
import { implantSeatFromCervical } from "@/lib/implant-placement";

describe("ponto de saída do eixo", () => {
  it("encontra a última interseção com a superfície da coroa", () => {
    const crown = new BoxGeometry(8, 6, 10);
    crown.translate(0, 0, 5);
    const seat = implantSeatFromCervical([0, 0, 0], [0, 0, 1], 3);
    expect(seat).not.toBeNull();
    if (seat === null) { return; }
    const exit = implantAxisExit(crown, seat);
    expect(exit?.[0]).toBeCloseTo(0);
    expect(exit?.[1]).toBeCloseTo(0);
    expect(exit?.[2]).toBeCloseTo(10);
    crown.dispose();
  });
  it("não inventa saída quando o eixo não encontra a coroa", () => {
    const crown = new BoxGeometry(8, 6, 10);
    crown.translate(0, 0, 5);
    const seat = implantSeatFromCervical([10, 0, 0], [0, 0, 1], 3);
    expect(seat).not.toBeNull();
    if (seat === null) { return; }
    expect(implantAxisExit(crown, seat)).toBeNull();
    crown.dispose();
  });
});
```

## `src/test/implant-fit.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { adjustedImplantSeat, estimateCrownAxis } from "@/lib/implant-fit";
import { implantSeatFromCervical, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import { toothViewPlanKey } from "@/lib/tooth-render";

function inclinedSections(): Array<number> {
  const points: Array<number> = [];
  for (let level = 0; level < 8; level += 1) {
    const z = 10 * (0.085 + level * 0.09);
    for (let i = 0; i < 120; i += 1) {
      const angle = 2 * Math.PI * i / 120;
      points.push(1 + 0.2 * z + 3 * Math.cos(angle), -0.7 - 0.1 * z + 2 * Math.sin(angle), z);
    }
  }
  // A palatal outlier at one level must not drive the fitted centreline.
  for (let i = 0; i < 50; i += 1) { points.push(1, -15, 0.85); }
  return points;
}

describe("eixo protético no referencial do dente", () => {
  it("recupera o centro e a inclinação de seções inclinadas apesar de um fragmento isolado", () => {
    const fit = estimateCrownAxis(inclinedSections(), 10);
    expect(fit).not.toBeNull();
    if (fit === null) { return; }
    expect(fit.sections).toBe(8);
    expect(fit.center[0]).toBeCloseTo(1, 1);
    expect(fit.center[1]).toBeCloseTo(-0.7, 1);
    expect(fit.axis[0] / fit.axis[2]).toBeCloseTo(0.2, 2);
    expect(fit.axis[1] / fit.axis[2]).toBeCloseTo(-0.1, 2);
  });
  it("não afirma um eixo quando não há seções suficientes", () => {
    expect(estimateCrownAxis([0, 0, 0, 1, 1, 1], 10)).toBeNull();
    expect(estimateCrownAxis(inclinedSections(), 0)).toBeNull();
  });
  it("gira pelo pivô cervical e desloca o implante exatamente 0,1 mm", () => {
    const seat = implantSeatFromCervical([1, 2, 0], [0, 0, 1], 3);
    expect(seat).not.toBeNull();
    if (seat === null) { return; }
    const adjusted = adjustedImplantSeat(seat, { xMm: 0.1, yMm: -0.2, zMm: 0.3, tiltXDeg: 8, tiltYDeg: -5 });
    const pivot = new Vector3(...adjusted.platform).addScaledVector(new Vector3(...adjusted.axis), PLATFORM_BELOW_CEJ_MM);
    expect(pivot.x).toBeCloseTo(1.1, 8);
    expect(pivot.y).toBeCloseTo(1.8, 8);
    expect(pivot.z).toBeCloseTo(0.3, 8);
    expect(Math.hypot(...adjusted.axis)).toBeCloseTo(1, 8);
  });
  it("não reutiliza imagem renderizada depois de mudar o diâmetro ou a posição do canal", () => {
    const implant = { type: "conico", material: "ti4", crown: true };
    const original = toothViewPlanKey(11, false, true, implant);
    const diameter = toothViewPlanKey(11, false, true, { ...implant, channelDiameterMm: 1.6 });
    const moved = toothViewPlanKey(11, false, true, { ...implant, adjustment: { xMm: 0.1, yMm: 0, zMm: 0, tiltXDeg: 0, tiltYDeg: 0 } });
    expect(diameter).not.toBe(original);
    expect(moved).not.toBe(original);
  });
});
```

## `src/test/odontogram-views.test.tsx`

```tsx
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { ToothFaceButtons } from "@/components/odontogram/ToothFaceButtons";
import { regionAt, toothFromId } from "@/lib/odontogram";
import type { Face } from "@/lib/odontogram";
import { toothFaceAngles } from "@/lib/tooth-view-presets";

function Views(): ReactNode {
  const tooth = toothFromId(11);
  const [face, setFace] = useState<Face>("vestibular");
  if (tooth === null) { return null; }
  const options: Array<Face> = ["vestibular", "mesial", "distal", "palatina", "incisal", "apical"];
  const angles = toothFaceAngles(tooth, face);
  return <>
    <ToothFaceButtons faces={options} selected={face} disabled={false} onSelect={setFace} viewer />
    <ToothFaceButtons faces={options} selected={face} disabled={false} onSelect={setFace} />
    <output>{regionAt(tooth, angles.yaw, angles.pitch).label} · {angles.yaw}° · {angles.pitch}°</output>
  </>;
}

describe("controles de face do odontograma", () => {
  it("sincroniza os dois controles e os ângulos da vista selecionada", () => {
    render(<Views />);
    const panel = screen.getByRole("group", { name: "Vistas rápidas do dente" });
    const ficha = screen.getByRole("group", { name: "Faces do dente" });
    fireEvent.click(within(panel).getByRole("button", { name: "Apical / implante" }));
    expect(within(ficha).getByRole("button", { name: "apical" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Ápice radicular · 0° · -80°")).toBeInTheDocument();
    fireEvent.click(within(ficha).getByRole("button", { name: "mesial" }));
    expect(within(panel).getByRole("button", { name: "mesial" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Face mesial · 90° · 0°")).toBeInTheDocument();
  });
});
```

## `src/test/tooth-view-presets.test.ts`

```ts
import { describe, expect, it } from "vitest";
import { regionAt, teeth } from "@/lib/odontogram";
import type { Face } from "@/lib/odontogram";
import { toothFaceAngles } from "@/lib/tooth-view-presets";

describe("vistas rápidas sincronizadas", () => {
  it("cada face abre a orientação correta nos 32 dentes e nos quatro quadrantes", () => {
    for (const tooth of teeth) {
      const faces: Array<Face> = ["vestibular", "mesial", "distal", tooth.upper ? "palatina" : "lingual", tooth.position <= 3 ? "incisal" : "oclusal", "apical"];
      for (const face of faces) {
        const angles = toothFaceAngles(tooth, face);
        expect(regionAt(tooth, angles.yaw, angles.pitch).face).toBe(face);
      }
    }
  });
});
```

## Manifesto de dependências

`package.json` completo da revisão de trabalho.

```json
{
  "name": "tanstack_start_ts",
  "private": true,
  "sideEffects": false,
  "type": "module",
  "scripts": {
    "dev": "vite dev",
    "build": "vite build",
    "build:dev": "vite build --mode development",
    "preview": "vite preview",
    "lint": "eslint . --quiet && oxlint",
    "format": "prettier --write .",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "overrides": {
    "rolldown": "1.2.1",
    "shell-quote": ">=1.11.0",
    "cross-spawn": "7.1.2"
  },
  "dependencies": {
    "@hookform/resolvers": "^5.2.2",
    "@lovable.dev/ai-gateway": "^0.2.1",
    "@radix-ui/react-accordion": "^1.2.12",
    "@radix-ui/react-alert-dialog": "^1.1.15",
    "@radix-ui/react-aspect-ratio": "^1.1.8",
    "@radix-ui/react-avatar": "^1.1.11",
    "@radix-ui/react-checkbox": "^1.3.3",
    "@radix-ui/react-collapsible": "^1.1.12",
    "@radix-ui/react-context-menu": "^2.2.16",
    "@radix-ui/react-dialog": "^1.1.15",
    "@radix-ui/react-dropdown-menu": "^2.1.16",
    "@radix-ui/react-hover-card": "^1.1.15",
    "@radix-ui/react-label": "^2.1.8",
    "@radix-ui/react-menubar": "^1.1.16",
    "@radix-ui/react-navigation-menu": "^1.2.14",
    "@radix-ui/react-popover": "^1.1.15",
    "@radix-ui/react-progress": "^1.1.8",
    "@radix-ui/react-radio-group": "^1.3.8",
    "@radix-ui/react-scroll-area": "^1.2.10",
    "@radix-ui/react-select": "^2.2.6",
    "@radix-ui/react-separator": "^1.1.8",
    "@radix-ui/react-slider": "^1.3.6",
    "@radix-ui/react-slot": "^1.2.4",
    "@radix-ui/react-switch": "^1.2.6",
    "@radix-ui/react-tabs": "^1.1.13",
    "@radix-ui/react-toggle": "^1.1.10",
    "@radix-ui/react-toggle-group": "^1.1.11",
    "@radix-ui/react-tooltip": "^1.2.8",
    "@react-three/drei": "^10",
    "@react-three/fiber": "^9",
    "@react-three/postprocessing": "^3.2.2",
    "@supabase/supabase-js": "^2.120.0",
    "@tailwindcss/vite": "^4.3.5",
    "@tanstack/react-query": "^5.101.1",
    "@tanstack/react-router": "1.170.42",
    "@tanstack/react-start": "1.168.61",
    "@tanstack/router-plugin": "1.168.43",
    "class-variance-authority": "^0.7.1",
    "clsx": "^2.1.1",
    "cmdk": "^1.1.1",
    "date-fns": "^4.1.0",
    "dicom-parser": "^1.8.21",
    "embla-carousel-react": "^8.6.0",
    "fflate": "^0.8.4",
    "input-otp": "^1.4.2",
    "lucide-react": "^0.575.0",
    "manifold-3d": "4.0.0",
    "react": "^19.2.0",
    "react-day-picker": "^9.14.0",
    "react-dom": "^19.2.0",
    "react-hook-form": "^7.71.2",
    "react-resizable-panels": "^4.6.5",
    "recharts": "^2.15.4",
    "simple-icons": "^16.39.0",
    "sonner": "^2.0.7",
    "tailwind-merge": "^3.5.0",
    "tailwindcss": "^4.3.5",
    "three": "^0.187.0",
    "tw-animate-css": "^1.3.4",
    "vaul": "^1.1.2",
    "vite-tsconfig-paths": "^6.0.2",
    "zod": "^4.6.7"
  },
  "devDependencies": {
    "@cloudflare/oxlint-config": "0.2.0",
    "@eslint/js": "^9.32.0",
    "@lovable.dev/vite-tanstack-config": "2.28.0",
    "@oxlint/plugins": "1.94.0",
    "@testing-library/jest-dom": "^6.6.0",
    "@testing-library/react": "^16.0.0",
    "@types/node": "^22.16.5",
    "@types/react": "^19.2.0",
    "@types/react-dom": "^19.2.0",
    "@types/three": "^0.187.0",
    "@vitejs/plugin-react": "^5.2.0",
    "drizzle-kit": "0.x",
    "drizzle-orm": "0.x",
    "eslint": "^9.32.0",
    "eslint-config-prettier": "^10.1.1",
    "eslint-plugin-prettier": "^5.2.6",
    "eslint-plugin-react-hooks": "^5.2.0",
    "eslint-plugin-react-refresh": "^0.4.20",
    "globals": "^15.15.0",
    "jsdom": "^20.0.3",
    "nitro": "3.0.260603-beta",
    "oxlint": "1.94.0",
    "oxlint-tsgolint": "7.0.2009",
    "postgres": "^4.3.0",
    "prettier": "^3.7.3",
    "typescript": "^5.8.3",
    "typescript-eslint": "^8.73.0",
    "vite": "8.1.7",
    "vitest": "^4.1.12"
  }
}
```

### Alteração exata de bun.lock

```diff
diff --git a/bun.lock b/bun.lock
index 9a34c82..95e8aae 100644
--- a/bun.lock
+++ b/bun.lock
@@ -51,6 +51,7 @@
         "fflate": "^0.8.4",
         "input-otp": "^1.4.2",
         "lucide-react": "^0.575.0",
+        "manifold-3d": "4.0.0",
         "react": "^19.2.0",
         "react-day-picker": "^9.14.0",
         "react-dom": "^19.2.0",
@@ -1148,6 +1149,8 @@
 
     "magic-string": ["magic-string@0.30.21", "", { "dependencies": { "@jridgewell/sourcemap-codec": "^1.5.5" } }, "sha512-vd2F4YUyEXKGcLHoq+TEyCjxueSeHnFxyyjNp80yg0XV4vUhnDer/lvvlqM/arB5bXQN5K2/3oinyCRyx8T2CQ=="],
 
+    "manifold-3d": ["manifold-3d@4.0.0", "", {}, "sha512-6N7Deai6HFLLBGp/wUiXgnj3FqWyRi0+H3iLKXM2IjnDjzQmSZnr2UgpR0iKNskxdWAj3R0Uh1sstOKi5rwv0w=="],
+
     "math-intrinsics": ["math-intrinsics@1.1.0", "", {}, "sha512-/IXtbwEk5HTPyEwyKX6hGkYXxM9nbj64B+ilVJnC/R6B0pH5G4V3b0pVbL7DBj4tkhBAppbQUlf6F6Xl9LHu1g=="],
 
     "meshline": ["meshline@3.3.1", "", { "peerDependencies": { "three": ">=0.137" } }, "sha512-/TQj+JdZkeSUOl5Mk2J7eLcYTLiQm2IDzmlSvYm7ov15anEcDJ92GHqqazxTSreeNgfnYu24kiEvvv0WlbCdFQ=="],
```

### Histórico do projeto

Acrescentar a `docs/DOCUMENTO-MESTRE.md` após integração.

- 12/12/2026 · Proposta PaxMind para o commit `7f8edd7`: vistas rápidas do painel 2 e seleção da ficha compartilham orientação; eixo sugerido por seções da coroa, ajustes locais de 0,1 mm e 1° compartilhados entre arcada e dente, guia e ponto de saída em coroa vazada. A exportação booleana usa `manifold-3d` e requer dois STL fechados: coroa no referencial original da arcada e volume do encaixe no referencial da plataforma, mais diâmetro do canal. O teste reabre o STL e confirma o canal, inclusive após rotação da arcada. O ajuste em incrementos de 0,1 mm não é medida de erro; o escaneamento privado e a interface do componente real não foram acessados nesta execução. O motor recebe a geometria do encaixe; não fornece biblioteca de componentes nem impressão conectada.

## Anexo | Contrato de API solicitado para o Replit

# PaxMed Odonto — contrato proposto para o Replit

**Finalidade:** guardar casos, arquivos de arcada, lentes com histórico e séries DICOM. Este documento especifica uma API a implementar; não afirma que essas rotas já estão disponíveis.

**Código conferido:** `caio-padua/Protocolo-Manager`, branch `homologacao/paxmed-modelo-2b`, commit `eb0f8ec771d260a2df35daa09e330daca25037d7`.

O servidor existente usa Express, Zod e PostgreSQL/Drizzle. `artifacts/api-server/src/lib/objectStorageS3.ts` oferece armazenamento no Replit ou S3 compatível; seu método atual de upload recebe o arquivo em memória. Criar suporte a streaming e partes no adaptador antes de usá-lo para arquivos grandes. `exam-file-store.ts` limita a cópia interna a 25 MiB. A rota existente `/storage/uploads/request-url` aceita somente vídeo e não é o endpoint deste contrato. Reaproveitar o padrão existente de `requireCollaborator` e `resolveClinicalEmitter`, de acordo com o contexto real da sessão.

## 1. Convenções

- Prefixo proposto: `/api/paxmed/odonto/v1`.
- JSON: UTF-8, `Content-Type: application/json`. Arquivos: bytes, não Base64 no JSON.
- IDs de caso, arquivo, upload, série e versão: UUIDs. `clientId`, `empresaId`, `locationId` e `professionalId` seguem os tipos internos existentes; no exemplo `clientId` é numérico. O servidor determina empresa, local e profissional pelo contexto de sessão e vínculo; o cliente não escolhe esses valores no corpo.
- Datas: ISO 8601 UTC. Distâncias: milímetros. Números dentários: FDI. SHA-256: 64 caracteres hexadecimais minúsculos. JSONs abaixo são exemplos de formato; IDs e hashes são ilustrativos.
- Operações de criação usam `Idempotency-Key: <UUID>`; repetir a mesma chave e o mesmo corpo no mesmo escopo devolve o resultado original; chave reutilizada com outro corpo retorna `409`. Guardar o resultado e a chave de forma durável.
- `GET /cases/{caseId}` devolve `ETag: "case-<revisao>"`. Alterações no caso e criação de versões enviam `If-Match`; revisão divergente resulta em `412` sem escrita.
- Erros: `400` parâmetros, `401` sessão, `403` permissão, `404` recurso, `409` conflito, `412` revisão, `413` tamanho, `415` tipo, `422` integridade ou estrutura e `503` armazenamento temporariamente indisponível.

```json
{"error":{"code":"CHECKSUM_MISMATCH","message":"O arquivo recebido não corresponde ao hash informado.","requestId":"5c2f7d6f-b3ad-4838-9f8f-3ea9271dd12b"}}
```

## 2. Criar e consultar caso

`POST /cases` com `Idempotency-Key`:

```json
{
  "clientId": 123,
  "title": "Planejamento de arcada",
  "description": "Lentes e estudo de implante",
  "status": "draft"
}
```

Resposta `201`, `ETag: "case-1"`:

```json
{
  "id": "09a0170c-f516-451f-a8fa-2a3415729631",
  "clientId": 123,
  "empresaId": 4,
  "locationId": 7,
  "professionalId": 12,
  "title": "Planejamento de arcada",
  "description": "Lentes e estudo de implante",
  "status": "draft",
  "revision": 1,
  "createdAt": "2026-12-13T01:00:00Z",
  "updatedAt": "2026-12-13T01:00:00Z"
}
```

`GET /cases?clientId=123&cursor=<cursor>&limit=25` lista casos do cliente; `GET /cases/{caseId}` recupera o caso e sua revisão; `PATCH /cases/{caseId}` com `If-Match` altera título, descrição ou estado (`draft`, `active`, `archived`). Não excluir arquivos ao arquivar.

## 3. Envio retomável de arquivos

Papéis de arquivo: `scan_upper_stl`, `scan_lower_stl`, `veneer_stl`, `dicom_zip`, `other`. Arquivos STL e ZIP ficam associados ao caso. Caso exista mais de uma arcada ou tomografia, cada envio produz um arquivo novo com ID próprio.

### 3.1 Iniciar

`POST /cases/{caseId}/uploads` com `Idempotency-Key`:

```json
{
  "role": "dicom_zip",
  "filename": "tomografia.zip",
  "contentType": "application/zip",
  "sizeBytes": 202458907,
  "sha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
}
```

Resposta `201`:

```json
{
  "uploadId": "358122ab-a04c-46bd-ad59-bd72cce320bc",
  "partSizeBytes": 8388608,
  "partCount": 25,
  "expiresAt": "2026-12-14T01:00:00Z",
  "status": "uploading"
}
```

Os valores de tamanho são em bytes. Nesse exemplo as partes 1–24 têm 8.388.608 bytes e a parte 25 tem 1.132.315 bytes. O limite do serviço deve ser configurável e apresentado no início do upload; não truncar silenciosamente.

### 3.2 Enviar ou retomar partes

`PUT /uploads/{uploadId}/parts/{partNumber}` com corpo binário e cabeçalhos:

```http
Content-Type: application/octet-stream
Content-Range: bytes 0-8388607/202458907
X-Part-SHA256: bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
```

Resposta `204`. A numeração começa em 1. Servidor verifica intervalo, tamanho e hash da parte. Repetir uma parte idêntica é idempotente; número já recebido com conteúdo ou intervalo diferente responde `409`. `GET /uploads/{uploadId}` retorna `status`, `partSizeBytes`, `partCount`, `expiresAt` e `receivedParts` como números das partes já confirmadas. Cliente reenvia apenas as ausentes. Partes podem chegar fora de ordem.

### 3.3 Finalizar

`POST /uploads/{uploadId}/complete` com `Idempotency-Key`:

```json
{"sha256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}
```

Após conferir todas as partes, tamanho e SHA-256 do arquivo completo, responder `201`:

```json
{
  "assetId": "5a169916-0822-47cf-9e36-4b09b4bfdc64",
  "caseId": "09a0170c-f516-451f-a8fa-2a3415729631",
  "role": "dicom_zip",
  "filename": "tomografia.zip",
  "sizeBytes": 202458907,
  "sha256": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "status": "ready"
}
```

O servidor grava um objeto novo, fixa o registro e só então responde sucesso. Se faltar parte, retorna `409` e mantém o upload retomável. Hash divergente retorna `422`; não criar o arquivo definitivo. `DELETE /uploads/{uploadId}` cancela um upload não concluído; limpeza de partes expiradas roda em segundo plano.

`GET /cases/{caseId}/assets` lista metadados, e `GET /assets/{assetId}/content` transmite os bytes originais com `Content-Type`, `Content-Length`, `ETag` e suporte a `Range`; não substituir o STL original pelo resultado de processamento.

## 4. Versões de lentes

Primeiro carregar o STL pelo fluxo acima usando `role: "veneer_stl"`. Depois registrar uma versão imutável com `POST /cases/{caseId}/veneer-versions`, `Idempotency-Key` e `If-Match: "case-1"`:

```json
{
  "toothFdi": 11,
  "parentVersionId": null,
  "sourceScanAssetId": "8112e364-dffa-4c52-8a8c-3b1b4383b43e",
  "veneerAssetId": "17362e3f-dc41-43e4-ad4d-6135e79f25fe",
  "profile": "porcelana",
  "thicknessMm": 0.4,
  "geometry": {
    "units": "mm",
    "stlCoordinateFrame": "original_scan",
    "toothLocalBaseZMm": 2.75,
    "matrixLayout": "column-major",
    "localNormalizedToScan": [1,0,0,0, 0,1,0,0, 0,0,1,0, 12,5,2.75,1]
  },
  "generator": {"name":"paxmind-veneer","version":"737a84d-paxmind-1"},
  "parameters": {"marginMinMm":0.05},
  "notes": "Primeira versão"
}
```

Resposta `201`, `ETag: "case-2"`:

```json
{
  "id": "ff10e6c4-1b9a-4d79-8d12-a079a9e85264",
  "caseId": "09a0170c-f516-451f-a8fa-2a3415729631",
  "versionNumber": 1,
  "toothFdi": 11,
  "veneerAssetId": "17362e3f-dc41-43e4-ad4d-6135e79f25fe",
  "sourceScanAssetId": "8112e364-dffa-4c52-8a8c-3b1b4383b43e",
  "parentVersionId": null,
  "createdAt": "2026-12-13T01:10:00Z"
}
```

`localNormalizedToScan = toothMatrix × translation(0,0,baseZ)` e multiplica vetores coluna, como `THREE.Matrix4.elements`. A matriz registra a transformação da geometria local exibida; o arquivo exportado já está em `original_scan`, portanto não deve receber a transformação uma segunda vez. A matriz acima é apenas um exemplo numérico; usar os dados realmente calculados para cada dente.

`GET /cases/{caseId}/veneer-versions?toothFdi=11` lista o histórico; `GET /veneer-versions/{versionId}` lê parâmetros e referências; `GET /assets/{veneerAssetId}/content` baixa aquela versão. Cada edição gera novo STL e nova versão, com `parentVersionId` apontando para a versão anterior. Não atualizar o arquivo de uma versão existente. Em transação, validar se os dois arquivos pertencem ao mesmo caso e se o arquivo de origem é uma arcada; incrementar revisão do caso.

## 5. Importar série DICOM

Após concluir o ZIP DICOM, chamar `POST /cases/{caseId}/dicom-imports`, com `Idempotency-Key`:

```json
{"sourceAssetId":"5a169916-0822-47cf-9e36-4b09b4bfdc64"}
```

Resposta `202`:

```json
{
  "importId": "4cb9c456-320d-46b8-825d-748d675b2b2b",
  "status": "queued",
  "statusUrl": "/api/paxmed/odonto/v1/dicom-imports/4cb9c456-320d-46b8-825d-748d675b2b2b"
}
```

`GET /dicom-imports/{importId}` retorna `queued`, `processing`, `ready` ou `failed`. Quando pronto, devolve IDs de todas as séries encontradas; quando falhar, `error.code` e `error.message`. Um ZIP pode conter mais de uma série; não misturá-las.

`GET /cases/{caseId}/dicom-series` responde:

```json
{
  "items": [{
    "id":"9aeab112-b386-4103-863f-77c82da26b92",
    "sourceAssetId":"5a169916-0822-47cf-9e36-4b09b4bfdc64",
    "studyInstanceUid":"1.2.826.0.1.3680043.10.1000.1",
    "seriesInstanceUid":"1.2.826.0.1.3680043.10.1000.1.1",
    "frameOfReferenceUid":"1.2.826.0.1.3680043.10.1000.1.2",
    "modality":"CT",
    "instanceCount":500,
    "geometryStatus":"indexed"
  }],
  "nextCursor":null
}
```

UIDs e modalidade são extraídos dos arquivos, não definidos pelo exemplo. `GET /dicom-series/{seriesId}/instances?cursor=...&limit=100` lista identificador, SOP Instance UID, tamanho, número de quadros, posição e orientação de cada instância quando disponíveis. `GET /dicom-series/{seriesId}/instances/{instanceId}/content` transmite o DICOM original. A indexação mantém o ZIP original, separa `StudyInstanceUID`/`SeriesInstanceUID`, confere instâncias repetidas e ordena cortes pela geometria de posição e orientação; `InstanceNumber` sozinho não é garantia de ordem espacial. Guardar `PixelSpacing`, posição, orientação, número de quadros, sintaxe de transferência e distâncias quando existirem. O visualizador decide como tratar arquivos multiquadro, sintaxes comprimidas e séries com metadados ausentes; o backend não inventa dados faltantes.

Para alinhamento entre tomografia e STL, salvar uma transformação explícita em uma revisão de planejamento: ID da série, ID da arcada, direção `scan_original_mm → dicom_patient_mm`, matriz 4×4 column-major e método usado. `POST /cases/{caseId}/registrations` com `If-Match` e `Idempotency-Key`; `GET /cases/{caseId}/registrations` lista revisões. Sem alinhamento salvo, as duas fontes continuam em seus próprios referenciais.

## 6. Organização e aceite técnico

- Navegador: seleciona arquivos, calcula/enfileira partes, retoma upload, mostra status e renderiza a arcada; toda transformação exportada usa coordenadas em mm.
- Replit: sessão e contexto da clínica, validação Zod, tabelas de casos/revisões/arquivos/séries, hash, indexação DICOM e streaming para object storage. Usar fila e processamento fora da requisição para o ZIP grande.
- Armazenamento: chave interna gerada pelo servidor; upload original, lentes e DICOM não compartilham arquivo mutável. `objectStorageS3.ts` requer extensão para streaming/multipart; o helper atual não oferece esse contrato pronto.
- Aceite: upload interrompido retoma sem duplicar; checksum errado não finaliza; 2 versões mantêm os respectivos arquivos; reenvio idempotente não duplica; conflito de revisão não sobrescreve; ZIP com 2 séries lista as 2 separadamente; downloads têm os mesmos bytes recebidos; matriz de teste com rotação e translação não é aplicada duas vezes.
