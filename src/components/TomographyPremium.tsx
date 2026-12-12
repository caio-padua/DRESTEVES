import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Box3, Vector3 } from "three";
import type { Mesh, Object3D } from "three";
import { z } from "zod";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

function isModelMesh(node: Object3D): node is Mesh {
  return node.type === "Mesh";
}

function release(object: Object3D): void {
  object.traverse((child) => {
    if (isModelMesh(child)) {
      child.geometry.dispose();
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) { material.dispose(); }
    }
  });
}

export default function TomographyPremium({ file, reset }: { file: File; reset: number }): ReactNode {
  const [model, setModel] = useState<Object3D | null>(null);
  const [error, setError] = useState("");
  const [rendered, setRendered] = useState(false);
  const active = useRef<Object3D | null>(null);
  useEffect(() => {
    let disposed = false;
    setModel(null); setError(""); setRendered(false);
    const load = async (): Promise<void> => {
      try {
        if (file.size > 100*1024*1024) { throw new Error("O GLB deve ter até 100 MB."); }
        const bytes = await file.arrayBuffer();
        const view = new DataView(bytes);
        if (bytes.byteLength < 20 || view.getUint32(0, true) !== 0x46_54_6c_67 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== bytes.byteLength || view.getUint32(16, true) !== 0x4e_4f_53_4a) { throw new Error("Selecione um arquivo GLB válido."); }
        const jsonLength = view.getUint32(12, true);
        if (jsonLength + 20 > bytes.byteLength) { throw new Error("GLB incompleto."); }
        const json = new TextDecoder().decode(new Uint8Array(bytes, 20, jsonLength));
        const resource = z.object({ uri: z.string().startsWith("data:").optional() });
        const resources = z.object({ buffers: z.array(resource).optional(), images: z.array(resource).optional() }).safeParse(JSON.parse(json));
        if (!resources.success) { throw new Error("Use GLB com texturas e peças incorporadas, sem arquivos externos."); }
        const gltf = await new GLTFLoader().parseAsync(bytes, "");
        if (disposed) { release(gltf.scene); return; }
        const box = new Box3().setFromObject(gltf.scene);
        const size = box.getSize(new Vector3());
        const extent = Math.max(size.x, size.y, size.z);
        if (extent <= 0 || !Number.isFinite(extent)) { release(gltf.scene); throw new Error("Modelo sem geometria visível."); }
        gltf.scene.position.sub(box.getCenter(new Vector3()));
        const group = gltf.scene;
        group.scale.multiplyScalar(7/extent); group.position.multiplyScalar(7/extent);
        let signaled = false;
        group.traverse((child) => {
          if (isModelMesh(child)) {
            child.onAfterRender = (): void => { if (!signaled && !disposed) { signaled = true; setRendered(true); } };
          }
        });
        active.current = group; setModel(group);
      } catch (error_) { if (!disposed) { setError(error_ instanceof Error ? error_.message : "Não foi possível abrir este GLB."); } }
    };
    void load();
    return () => { disposed = true; const previous = active.current; if (previous !== null) { release(previous); active.current = null; } };
  }, [file]);
  if (error !== "") { return <p role="alert" className="px-4 text-sm">{error}</p>; }
  if (model === null) { return <p role="status">Lendo modelo premium…</p>; }
  return <div className="h-full w-full" data-testid={rendered ? "premium-rendered" : "premium-loading"}><Canvas frameloop="demand" camera={{ position: [0, 0, 13], fov: 42 }} dpr={[1, 1.5]} onContextMenu={(event) => { event.preventDefault(); }}><ambientLight intensity={1} /><directionalLight position={[4, 6, 8]} intensity={2} /><primitive object={model} /><OrbitControls key={reset} enableDamping={false} zoomSpeed={0.6} minDistance={5} maxDistance={30} /></Canvas></div>;
}
