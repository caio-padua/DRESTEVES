import { useContext, useEffect, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { ProcessingContext } from "./processing-activity";
import type { DisplayProgress, TaskGroup } from "./processing-activity";

// Decorative pseudocode only. These strings never execute or enter the case record.
export const terminalArt: Readonly<Record<TaskGroup, ReadonlyArray<string>>> = {
  split: [
    "ts_vox::planarSlice(Z_FIXED, 0.45)",
    "octree::boxScale(0.96)",
    "grid.walk(axis.z, stride=8)",
    "slice::bind(layer[0x0A])",
    "mesh.scanRows(16, 32)",
    "edge::partition(bin[4])",
    "solid.mapCells(x | z)",
    "bvh::fold(nodes, depth=6)",
    "voxel.index(4 << 2)",
    "buffer::pack(tile[0x1F])",
  ],
  paint: [
    "shader.uniform(lambert,3)",
    "rgb.lerpByHeight(0,1,0.35)",
    "mat.flatSpecular(0.4)",
    "gl::bindPalette(0x18)",
    "rgba.mix(dst, src, 0.2)",
    "uv::sample(tile,2)",
    "shader.trace(pass[03])",
    "mat::shade(v, n, l)",
    "pixel.blend(0xA0,0xD1)",
    "raster::flush(frame[7])",
  ],
  mold: [
    "laplacian::relaxUniform({freeMargin:true})",
    "box.scaleToBounds(0.96,1)",
    "ray.projectAxis(0,0,1)",
    "spline::sample(curve,12)",
    "node.transform(mat4x4)",
    "vector::rebase(X,Y,Z)",
    "grid.fill(mask[0xF0])",
    "matrix::rotate(axis.y,pi)",
    "mesh.stitch(loop[8])",
    "field::sample(u,v,w)",
  ],
  lens: [
    "offset::linearNormal(0.52)",
    "grid.evalPlanarDelta(1.0)",
    "mesh::evalEuler(V-E+F)",
    "layer::pack(tex[0x12])",
    "buffer.trace(index,32)",
    "path::resample(uv,16)",
    "mask.fold(boundary[4])",
    "vector::dot(p,n)",
    "curve.mapRange(0,1)",
    "shell::link(edge[0xA])",
  ],
};

// No timing or operation ID controls the choice of decorative line.
const lines = Object.values(terminalArt).flat();

function TerminalFrame({
  progress,
  reduced,
}: {
  progress: DisplayProgress;
  reduced: boolean;
}): ReactNode {
  const [row, setRow] = useState(0);
  const [paused, setPaused] = useState<boolean | null>(null);
  const stopped = paused ?? reduced;
  useEffect((): (() => void) | undefined => {
    setRow(Math.floor(Math.random() * lines.length));
    if (stopped) {
      return undefined;
    }
    const timer = window.setInterval((): void => {
      const step = 1 + Math.floor(Math.random() * (lines.length - 1));
      setRow((i): number => (i + step) % lines.length);
    }, 680);
    return (): void => {
      window.clearInterval(timer);
    };
  }, [stopped]);
  const { percent } = progress;
  return (
    <div className="pointer-events-none mx-auto w-full max-w-[21rem] rounded-md border border-[#244531] bg-[#090d0b] px-3 py-2 font-mono text-[11px] leading-4 text-[#22c55e] shadow-md">
      <div aria-hidden="true" className="truncate">
        <span className="opacity-70">FX &gt; </span>
        {lines[row]}
      </div>
      <button type="button" className="pointer-events-auto mt-1 text-[10px] underline" onClick={(): void => { setPaused(!stopped); }}>
        {stopped ? "Retomar texto" : "Pausar texto"}
      </button>
      <div
        className="mt-1 flex items-center gap-2"
        role="progressbar"
        aria-label="Processamento em andamento"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="h-1 flex-1 overflow-hidden rounded bg-[#173320]">
          <div className="h-full bg-[#22c55e]" style={{ width: percent + "%" }} />
        </div>
        <span className="tabular-nums">{percent}%</span>
      </div>
    </div>
  );
}

function empty(): null {
  return null;
}
export function DecoyTerminal({
  reduced,
  inline = false,
}: {
  reduced: boolean;
  inline?: boolean;
}): ReactNode {
  const activity = useContext(ProcessingContext);
  if (activity === null) {
    return null;
  }
  return <LiveTerminal reduced={reduced} inline={inline} activity={activity} />;
}
function LiveTerminal({
  reduced,
  inline,
  activity,
}: {
  reduced: boolean;
  inline: boolean;
  activity: NonNullable<React.ContextType<typeof ProcessingContext>>;
}): ReactNode {
  const progress = useSyncExternalStore(activity.subscribe, activity.read, empty);
  return progress === null ? null : (
    <div className={inline ? "my-2" : "pointer-events-none absolute inset-x-2 bottom-16 z-30"}>
      <TerminalFrame progress={progress} reduced={reduced} />
    </div>
  );
}
