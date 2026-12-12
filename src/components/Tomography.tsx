import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ClientOnly, Link } from "@tanstack/react-router";
import { ArrowLeft, Scan, Upload } from "lucide-react";
import { assembleVolume, windowValue } from "@/lib/tomography";
import type { DicomSlice, TomographyVolume } from "@/lib/tomography";
import { importTomography } from "@/lib/tomography-import";

const Scene = lazy(() => import("./TomographyScene"));
const Premium = lazy(() => import("./TomographyPremium"));

type Plane = "Axial" | "Coronal" | "Sagital";
function SliceView({ volume, plane, fraction, center, width }: { volume: TomographyVolume; plane: Plane; fraction: number; center: number; width: number }): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current; const first = volume.slices[0];
    if (canvas === null || first === undefined) { return; }
    const context = canvas.getContext("2d");
    if (context === null) { return; }
    const w = plane === "Sagital" ? first.rows : first.columns;
    const h = plane === "Axial" ? first.rows : volume.slices.length;
    canvas.width = w; canvas.height = h;
    const image = context.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const z = plane === "Axial" ? Math.round(fraction * (volume.slices.length-1)) : h-1-y;
        const row = plane === "Axial" ? y : plane === "Coronal" ? Math.round(fraction * (first.rows-1)) : x;
        const column = plane === "Sagital" ? Math.round(fraction * (first.columns-1)) : x;
        const value = windowValue(volume.slices[z]?.pixels[row*first.columns+column] ?? -10_000, center, width);
        const index = (y*w+x)*4;
        image.data[index] = value; image.data[index+1] = value; image.data[index+2] = value; image.data[index+3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }, [volume, plane, fraction, center, width]);
  const first = volume.slices[0];
  const ratio = first === undefined ? 1 : plane === "Axial" ? first.columns*volume.spacing[0]/(first.rows*volume.spacing[1]) : (plane === "Coronal" ? first.columns*volume.spacing[0] : first.rows*volume.spacing[1])/(volume.slices.length*volume.spacing[2]);
  return <canvas ref={ref} aria-label={`Corte ${plane.toLowerCase()} do DICOM`} className="max-h-64 max-w-full object-contain" style={{ aspectRatio: ratio, width: "100%" }} />;
}

function Workspace(): ReactNode {
  const [slices, setSlices] = useState<Array<DicomSlice>>([]);
  const [series, setSeries] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [threshold, setThreshold] = useState(500);
  const [detail, setDetail] = useState(64);
  const [center, setCenter] = useState(500);
  const [width, setWidth] = useState(2000);
  const [fractions, setFractions] = useState<Record<Plane, number>>({ Axial: 0.5, Coronal: 0.5, Sagital: 0.5 });
  const [reconstruct, setReconstruct] = useState(false);
  const [reset, setReset] = useState(0);
  const [premiumFile, setPremiumFile] = useState<File | null>(null);
  const groups = [...new Set(slices.map((s) => s.series))];
  const result = useMemo(() => {
    if (series === "") { return { volume: null, error: "" }; }
    try { return { volume: assembleVolume(slices.filter((s) => s.series === series)), error: "" }; }
    catch (error_) { return { volume: null, error: error_ instanceof Error ? error_.message : "Não foi possível organizar esta série." }; }
  }, [slices, series]);
  const volume = result.volume;
  const importFiles = async (files: Array<File>): Promise<void> => {
    setBusy(true); setError(""); setReconstruct(false); setSlices([]); setSeries("");
    try {
      const imported = await importTomography(files);
      setSlices(imported); setSeries(imported[0]?.series ?? "");
    } catch (error_) { setError(error_ instanceof Error ? error_.message : "Não foi possível ler o DICOM."); }
    finally { setBusy(false); }
  };
  return <div className="grid gap-4">
    <section className="pax-panel grid gap-4">
      <div className="flex items-center gap-2"><Scan size={20} /><h2 className="pax-plate">Importar tomografia do paciente</h2></div>
      <p className="text-sm">Cortes DICOM ou ZIP da série · leitura nesta sessão, sem envio de arquivos</p>
      <label className="pax-well min-w-0" style={{ display: "grid", gap: "0.75rem", padding: "1rem" }}><span className="pax-label flex items-center gap-2"><Upload size={16} />Selecionar DICOM ou ZIP</span><input aria-label="Selecionar DICOM ou ZIP" className="w-full min-w-0" type="file" multiple accept=".dcm,.dicom,.zip,application/dicom" disabled={busy} onChange={(event) => { const files = Array.from(event.target.files ?? []); if (files.length > 0) { void importFiles(files); } event.target.value = ""; }} /><span className="text-xs">CT sem compressão · cortes individuais de 16 bits · até 600 cortes / 256 MB</span></label>
      {busy ? <p role="status">Lendo os cortes DICOM…</p> : null}
      {error === "" ? null : <p role="alert">{error}</p>}
      {groups.length === 0 ? null : <label className="grid min-w-0 gap-1"><span className="pax-label">Série tomográfica</span><select aria-label="Série tomográfica" className="pax-field" value={series} onChange={(event) => { setSeries(event.target.value); setReconstruct(false); }}>{groups.map((id, i) => <option key={id} value={id}>{i+1} · {slices.find((s) => s.series === id)?.description} · {slices.filter((s) => s.series === id).length} cortes</option>)}</select></label>}
      {result.error === "" ? null : <p role="alert">{result.error}</p>}
      {volume === null ? null : <p role="status" className="pax-well p-3 text-sm">{volume.slices.length} cortes organizados · {volume.slices[0]?.columns} × {volume.slices[0]?.rows} pixels · espaçamento {volume.spacing.map((n) => n.toFixed(2)).join(" × ")} mm</p>}
    </section>
    {volume === null ? null : <section className="pax-panel grid gap-4">
      <h2 className="pax-plate">Cortes do exame original</h2>
      <div className="grid gap-3 sm:grid-cols-2"><label className="grid min-w-0 gap-1"><span className="pax-label">Centro da janela</span><input aria-label="Centro da janela" type="range" min={-1000} max={3000} step={50} value={center} onChange={(event) => { setCenter(Number(event.target.value)); }} /><output>{center}</output></label><label className="grid min-w-0 gap-1"><span className="pax-label">Largura da janela</span><input aria-label="Largura da janela" type="range" min={100} max={5000} step={100} value={width} onChange={(event) => { setWidth(Number(event.target.value)); }} /><output>{width}</output></label></div>
      <div className="grid gap-3 md:grid-cols-3">{["Axial", "Coronal", "Sagital"].map((name) => {
        const plane: Plane = name === "Axial" ? "Axial" : name === "Coronal" ? "Coronal" : "Sagital";
        return <article key={plane} className="pax-well min-w-0" style={{ display: "grid", alignItems: "start", gap: "0.5rem", padding: "0.75rem" }}><h3 className="pax-label">{plane}</h3><SliceView volume={volume} plane={plane} fraction={fractions[plane]} center={center} width={width} /><label className="grid min-w-0 gap-1"><span className="text-xs">Posição do corte {plane.toLowerCase()}</span><input aria-label={`Posição do corte ${plane.toLowerCase()}`} type="range" min={0} max={100} value={Math.round(fractions[plane]*100)} onChange={(event) => { setFractions((current) => ({ ...current, [plane]: Number(event.target.value)/100 })); }} /></label></article>;
      })}</div>
    </section>}
    <section className="pax-panel grid gap-4">
      <h2 className="pax-plate">Reconstrução e comparação 3D</h2>
      <div className="grid gap-3 sm:grid-cols-3"><label className="grid min-w-0 gap-1"><span className="pax-label">Limiar de densidade{volume?.calibrated === true ? " · HU" : ""}</span><input aria-label="Limiar de densidade" type="range" min={0} max={2000} step={50} value={threshold} onChange={(event) => { setThreshold(Number(event.target.value)); }} /><output>{threshold}</output></label><label className="grid min-w-0 gap-1"><span className="pax-label">Detalhe da superfície</span><select aria-label="Detalhe da superfície" className="pax-field" value={detail} onChange={(event) => { setDetail(Number(event.target.value)); }}><option value={48}>Rápido · 48</option><option value={64}>Equilibrado · 64</option><option value={96}>Detalhado · 96</option></select></label><button type="button" className="pax-key pax-primary self-end" disabled={volume === null} onClick={() => { setReconstruct(true); }}>Reconstruir em 3D</button></div>
      <div className="grid gap-4 lg:grid-cols-2">
        <article className="pax-well min-w-0" style={{ display: "block", padding: "0.75rem" }}><h3 className="pax-label mb-2">Paciente · superfície do DICOM</h3><div className="grid h-[420px] place-items-center overflow-hidden rounded" role="region" aria-label="Reconstrução 3D do paciente">{volume !== null && reconstruct ? <Suspense fallback={<p role="status">Preparando superfície 3D…</p>}><Scene volume={volume} threshold={threshold} detail={detail} reset={reset} /></Suspense> : <p className="px-6 text-center text-sm">{volume === null ? "Importe uma série DICOM para visualizar o paciente." : "Confira os cortes e selecione Reconstruir em 3D."}</p>}</div></article>
        <article className="pax-well min-w-0" style={{ display: "block", padding: "0.75rem" }}><h3 className="pax-label mb-2">Arcada premium · referência anatômica</h3><div className="grid h-[420px] place-items-center overflow-hidden rounded" role="region" aria-label="Referência premium">{premiumFile === null ? <div className="grid gap-3 px-6 text-center"><p className="text-sm">Modelo premium ainda não importado.</p><p className="text-xs">Adicione o GLB licenciado para comparar lado a lado.</p></div> : <Suspense fallback={<p role="status">Abrindo arcada premium…</p>}><Premium file={premiumFile} reset={reset} /></Suspense>}</div><label className="mt-3 grid gap-2"><span className="pax-label">Importar arcada premium GLB</span><input aria-label="Importar arcada premium GLB" className="w-full min-w-0" type="file" accept=".glb" onChange={(event) => { const file = event.target.files?.[0]; if (file !== undefined) { setPremiumFile(file); } event.target.value = ""; }} /></label></article>
      </div>
      <div className="flex flex-wrap items-center gap-3"><button type="button" className="pax-key" onClick={() => { setReset((key) => key+1); }}>Centralizar vistas</button><button type="button" className="pax-key" disabled={slices.length === 0 && premiumFile === null} onClick={() => { setSlices([]); setSeries(""); setPremiumFile(null); setError(""); setReconstruct(false); }}>Limpar sessão</button><p className="text-xs">Arraste para girar · rodinha ou pinça para aproximar</p></div>
      <p className="text-xs">Comparação visual, sem registro anatômico automático. O detalhe depende da resolução do exame; dentes, vasos e nervos não são separados automaticamente. Revisão clínica necessária.</p>
    </section>
  </div>;
}

export function Tomography(): ReactNode {
  return <main className="pax-console pax-light min-h-screen px-3 py-5 sm:px-6"><div className="mx-auto max-w-[1500px]"><header className="mb-5 flex flex-wrap items-center gap-3"><Link to="/clinica/exames" className="pax-key" aria-label="Voltar à central de exames"><ArrowLeft size={15} /></Link><h1 className="pax-title min-w-0 text-2xl sm:text-3xl">Simulação de tomografia</h1><Link to="/clinica/odontograma" className="pax-key sm:ml-auto">Odontograma 3D</Link></header><ClientOnly fallback={<p role="status">Preparando leitura DICOM…</p>}><Workspace /></ClientOnly></div></main>;
}
