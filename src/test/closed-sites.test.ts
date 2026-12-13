import Module from "manifold-3d";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { AnatomicalImplantSeat } from "@/lib/implant-placement";
import { crownArchMatrix, proposalInArch } from "@/components/odontogram/anatomical-export";
import { buildCrownInArch } from "@/lib/implant-crown-frame";
import { PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import { transformSolid } from "@/lib/stl-solid";
import { BufferAttribute, BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import {
  availableWidth,
  chooseAnatomy,
  crownSite,
  setCrownAnchor,
} from "@/components/odontogram/anatomical-proposal";
import { catalogCrown, crownExtent, mirrorCrown } from "@/components/odontogram/anatomical-crown";
import { toBodies } from "@/components/odontogram/real-tooth";
import type { JawScan } from "@/components/odontogram/real-tooth";
import { describe, expect, it } from "vitest";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { buccolingual } from "@/lib/arch-teeth";
import { closeMoldedCrown, closedCrown } from "@/lib/basal-cap";
import { crownSize } from "@/lib/implants";
import { jawLabels } from "@/lib/scan-marking";
import { reconstructTooth, toothFrame, signedVolume } from "@/lib/tooth-reconstruction";
import type { SolidMesh } from "@/lib/tooth-reconstruction";

// This deliberately synthetic fixture exercises cap repair independently of
// the anatomy assets. It has no role in either viewport.
function syntheticSample(tooth: number): RoundedBoxGeometry {
  const { width, height } = crownSize(tooth);
  const depth = buccolingual(tooth);
  // At half-height the two equatorial rings coincide on short molars,
  // producing zero-area triangles and six uses of each equatorial edge.
  const radius = Math.min(depth * 0.36, width * 0.36, height * 0.49);
  const g = new RoundedBoxGeometry(width, depth, height, 4, radius);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i += 1) {
    const z = p.getZ(i) + height / 2;
    const t = z / height;
    const neck = 0.68 + 0.32 * Math.sin(t * Math.PI * 0.68);
    const incisal = tooth % 10 <= 3 ? 1 - 0.64 * t * t : 1;
    p.setXYZ(i, p.getX(i) * neck, p.getY(i) * neck * incisal, z);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// Non-indexed triangles carry duplicated corners. Rejoin exactly coincident
// coordinates for the edge audit, without welding a gap by a distance tolerance.
function indexedTemplate(tooth: number): SolidMesh {
  const geometry = syntheticSample(tooth);
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const ids = new Map<string, number>();
  const points: Array<number> = [];
  const faces: Array<number> = [];
  for (let i = 0; i < (index?.count ?? position.count); i++) {
    const id = index?.getX(i) ?? i;
    const x = position.getX(id);
    const y = position.getY(id);
    const z = position.getZ(id);
    const key = [x, y, z].join("/");
    const existing = ids.get(key);
    if (existing === undefined) {
      faces.push(ids.size);
      ids.set(key, ids.size);
      points.push(x, y, z);
    } else {
      faces.push(existing);
    }
  }
  geometry.dispose();
  return { positions: Float32Array.from(points), index: Uint32Array.from(faces) };
}

function unpairedEdges(mesh: SolidMesh): number {
  const uses = new Map<string, number>();
  for (let i = 0; i < mesh.index.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = mesh.index[i + j] ?? -1;
      const b = mesh.index[i + ((j + 1) % 3)] ?? -1;
      const key = Math.min(a, b) + "/" + Math.max(a, b);
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  return [...uses.values()].filter((count): boolean => count !== 2).length;
}

const permanent = [...jawLabels("upper").slice(1), ...jawLabels("lower").slice(1)];

describe("fechamento das coroas sem ativo GLB", (): void => {
  it("preserva uma superfície fechada de volume positivo no conjunto sintético de 32 referências de teste", (): void => {
    expect(new Set(permanent).size).toBe(32);
    for (const id of permanent) {
      const crown = indexedTemplate(id);
      expect(unpairedEdges(crown), String(id)).toBe(0);
      expect(signedVolume(crown), String(id)).toBeGreaterThan(0);
      expect(closedCrown(crown), String(id)).toBe(true);
    }
  });
  it("reconstrói e sela os 32 FDI de uma superfície parcial sem índice", (): void => {
    for (const id of permanent) {
      const { height } = crownSize(id);
      const partial = syntheticSample(id);
      const pos = partial.getAttribute("position");
      const retained: Array<number> = [];
      for (let i = 0; i < pos.count; i++) {
        if (pos.getZ(i) > 0.1 * height) {
          retained.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        }
      }
      partial.setIndex(null);
      partial.setAttribute("position", new Float32BufferAttribute(retained, 3));
      const result = closeMoldedCrown(partial, id, height);
      partial.dispose();
      if (result === null) {
        throw new Error("Falha na reconstrução do dente " + id);
      }
      const crown = {
        positions: Float32Array.from(result.getAttribute("position").array),
        index: Uint32Array.from(result.getIndex()?.array ?? []),
      };
      expect(result.userData["projected"], String(id)).toBe(true);
      const prefix = Number(result.userData["enamelIndexCount"]);
      expect(prefix).toBeGreaterThan(0);
      expect(prefix).toBeLessThan(crown.index.length);
      expect(crown.index.subarray(0, prefix).includes(0)).toBe(false);
      expect(crown.index.subarray(prefix).includes(0)).toBe(true);
      expect(unpairedEdges(crown), String(id)).toBe(0);
      expect(signedVolume(crown), String(id)).toBeGreaterThan(0);
      expect(closedCrown(crown), String(id)).toBe(true);
      result.dispose();
    }
  });
});

function indexedGeometry(tooth: number): BufferGeometry {
  const { positions, index } = indexedTemplate(tooth);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(positions, 3));
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}

function oneTooth(id: number): JawScan {
  const upper = id < 30;
  const frame = toothFrame([0, 8.5, 0], 0, upper);
  const solid = reconstructTooth(indexedTemplate(id).positions, id, frame);
  if (solid === null) {
    throw new Error("Amostra de reconstrução inválida");
  }
  return {
    jaw: upper ? "upper" : "lower",
    geometry: new BufferGeometry(),
    bodies: toBodies(new Map([[id, solid]])),
    seg: {
      labels: new Uint8Array(),
      faceTooth: new Uint8Array(),
      sites: [
        { tooth: id, position: frame.origin, theta: 0, width: crownSize(id).width, volume: 1 },
      ],
      missing: [],
      stages: [],
      audit: { score: 100, approved: true, issues: [] },
    },
  };
}

describe("origem e orientação da proposta de implante", (): void => {
  it("prioriza a coroa do próprio paciente, mesmo com desgaste, e só depois o oposto ou o atlas", async (): Promise<void> => {
    const scan = oneTooth(11);
    const opposite = oneTooth(21);
    const donorBody = opposite.bodies.get(21);
    const donorSite = opposite.seg.sites[0];
    if (donorBody === undefined || donorSite === undefined) {
      throw new Error("Amostra inválida.");
    }
    scan.bodies.set(21, donorBody);
    scan.seg.sites.push({ ...donorSite, position: [0, 0, 0] });
    const loads = {
      filled: (_: JawScan, id: number): Promise<BufferGeometry> =>
        Promise.resolve(indexedGeometry(id)),
      atlas: (id: number): Promise<BufferGeometry> => Promise.resolve(indexedGeometry(id)),
    };
    expect((await chooseAnatomy(scan, 11, loads))?.source).toBe("own");
    const worn = { signals: ["depressão"], markers: [], margin: [], reviewLabel: false };
    scan.inspections = new Map([[11, worn]]);
    expect((await chooseAnatomy(scan, 11, loads))?.source).toBe("own");
    const uncertain = { signals: [], markers: [], margin: [], reviewLabel: true };
    scan.inspections = new Map([[11, uncertain]]);
    const mirrored = await chooseAnatomy(scan, 11, loads);
    expect(mirrored?.source).toBe("mirror");
    expect(mirrored?.sourceTooth).toBe(21);
    scan.inspections = new Map([
      [21, uncertain],
      [11, uncertain],
    ]);
    const proposal = await chooseAnatomy(scan, 11, loads);
    if (proposal === null) {
      throw new Error("Proposta ausente.");
    }
    expect(proposal.source).toBe("atlas");
    expect(crownExtent(proposal.geometry)?.x).toBeCloseTo(crownSize(11).width, 4);
  });

  it("mantém a coroa do próprio FDI no referencial original", async (): Promise<void> => {
    const scan = oneTooth(11);
    const crown = indexedGeometry(11).translate(0.8, 1.1, 0.12);
    const raw = Float32Array.from(crown.getAttribute("position").array);
    const loaded = await chooseAnatomy(scan, 11, {
      filled: (jaw, id): Promise<BufferGeometry | null> =>
        Promise.resolve(jaw === scan && id === 11 ? crown : null),
      atlas: (): Promise<null> => Promise.resolve(null),
    });
    expect(loaded?.source).toBe("own");
    expect(loaded?.geometry).toBe(crown);
    expect(loaded?.geometry.getAttribute("position").array).toEqual(raw);
  });

  it("espelha o contralateral dentro do espaço estimado e corrige a orientação de cada face", async (): Promise<void> => {
    const scan = oneTooth(21);
    scan.seg.missing.push(11);
    scan.planningSites = [{ tooth: 11, origin: [0, 0, 0], theta: 0, source: "gap" }];
    scan.seg.sites.push({ tooth: 12, position: [0, -7, 0], theta: 0, width: 6.5, volume: 1 });
    const donor = indexedGeometry(21).translate(1.2, -0.7, 0.1);
    const previous = Float32Array.from(donor.getAttribute("position").array);
    const previousFaces = Uint32Array.from(donor.getIndex()?.array ?? []);
    expect(availableWidth(scan, 11, 0)).toBe(7.5);
    const loaded = await chooseAnatomy(scan, 11, {
      filled: (_, id): Promise<BufferGeometry | null> => Promise.resolve(id === 21 ? donor : null),
      atlas: (): Promise<null> => Promise.resolve(null),
    });
    if (loaded === null) {
      throw new Error("Sem coroa espelhada");
    }
    expect(loaded.source).toBe("mirror");
    expect(loaded.sourceTooth).toBe(21);
    const mirrored = loaded.geometry;
    expect(crownExtent(mirrored)?.x).toBeCloseTo(7.5, 4);
    const p = mirrored.getAttribute("position");
    const index = mirrored.getIndex()?.array ?? [];
    expect(
      closedCrown({ positions: Float32Array.from(p.array), index: Uint32Array.from(index) }),
    ).toBe(true);
    for (let i = 0; i < index.length; i += 3) {
      expect(index[i]).toBe(previousFaces[i]);
      expect(index[i + 1]).toBe(previousFaces[i + 2]);
      expect(index[i + 2]).toBe(previousFaces[i + 1]);
    }
    const original = donor.getAttribute("position");
    const originalWidth = crownExtent(donor)?.x ?? 0;
    const originalHeight = crownExtent(donor)?.z ?? 0;
    const fittedHeight = crownExtent(mirrored)?.z ?? 0;
    expect(fittedHeight).toBeGreaterThanOrEqual(originalHeight - 0.00001);
    for (let i = 1; i < p.count; i += 1) {
      expect(((p.getX(i) - p.getX(0)) * originalWidth) / 7.5).toBeCloseTo(
        original.getX(0) - original.getX(i),
        4,
      );
      expect(p.getY(i) - p.getY(0)).toBeCloseTo(original.getY(i) - original.getY(0), 4);
      expect(((p.getZ(i) - p.getZ(0)) * originalHeight) / fittedHeight).toBeCloseTo(
        original.getZ(i) - original.getZ(0),
        4,
      );
    }
    expect(original.array).toEqual(previous);
    expect(donor.getIndex()?.array).toEqual(previousFaces);
  });

  it("descarta o doador sinalizado e pede o atlas do destino sem alterar a malha fonte", async (): Promise<void> => {
    const scan = oneTooth(36);
    scan.inspections = new Map([[36, { signals: ["Revisar desgaste"], margin: [], markers: [] }]]);
    const model = indexedGeometry(46);
    const sources: Array<number> = [];
    const result = await chooseAnatomy(scan, 46, {
      filled: (_, id): Promise<null> => {
        sources.push(id);
        return Promise.resolve(null);
      },
      atlas: (id): Promise<BufferGeometry> => {
        sources.push(id);
        return Promise.resolve(model);
      },
    });
    expect(sources).toEqual([46]);
    expect(result?.source).toBe("atlas");
    expect(result?.geometry).not.toBe(model);
  });

  it("rejeita o FDI da outra arcada, espaço inviável, modelo ausente e doador aberto", async (): Promise<void> => {
    const scan = oneTooth(21);
    const absent = {
      filled: (): Promise<null> => Promise.resolve(null),
      atlas: (): Promise<null> => Promise.resolve(null),
    };
    expect(await chooseAnatomy(scan, 41, absent)).toBeNull();
    expect(await chooseAnatomy(scan, 19, absent)).toBeNull();
    expect(await chooseAnatomy(scan, 11, absent)).toBeNull();
    scan.planningSites = [{ tooth: 11, origin: [0, 7, 0], theta: 0, source: "gap" }];
    expect(availableWidth(scan, 11, 0)).toBeNull();
    const damaged = indexedGeometry(21);
    const faces = Uint32Array.from(damaged.getIndex()?.array ?? []);
    damaged.setIndex(new BufferAttribute(faces.slice(3), 1));
    expect(mirrorCrown(damaged, 8, 7, 10)).toBeNull();
    expect(mirrorCrown(indexedGeometry(21), 8, 7, 10, new Vector3(Number.NaN, 0, 0))).toBeNull();
  });
});

describe("proposta e exportação no referencial da arcada", (): void => {
  it("isola a âncora por exame, não desloca dente presente e exige origem válida", (): void => {
    const scan = oneTooth(21);
    const other = oneTooth(21);
    expect(crownArchMatrix(scan, 11)).toBeNull();
    setCrownAnchor(scan, { tooth: 11, source: "gap", origin: [3, 4, 5], theta: 0.5 });
    setCrownAnchor(scan, { tooth: 11, source: "gap", origin: [0, 0, Number.NaN], theta: 0 });
    setCrownAnchor(scan, { tooth: 21, source: "gap", origin: [0, 0, 0], theta: 0 });
    expect(crownSite(scan, 11)?.origin).toEqual([3, 4, 5]);
    expect(crownSite(other, 11)).toBeUndefined();
    expect(crownSite(scan, 21)).toBeUndefined();
    const matrix = crownArchMatrix(scan, 11);
    if (matrix === null) {
      throw new Error("Âncora descartada.");
    }
    expect(matrix.determinant()).toBeCloseTo(1, 9);
    expect(new Vector3().applyMatrix4(matrix).toArray()).toEqual([3, 4, 5]);
    setCrownAnchor(scan, { tooth: 11, source: "gap", origin: [5, 4, 3], theta: 0.25 });
    expect(crownSite(scan, 11)?.origin).toEqual([5, 4, 3]);
  });

  it("restaura a base uma única vez e bloqueia uma proposta aberta", (): void => {
    const scan = oneTooth(11);
    scan.seats = new Map([
      [
        11,
        {
          baseZ: -1.25,
          seat: {
            platform: [0, 0, -2],
            axis: [0, 0, 1],
            emergenceRadiusMm: 2,
            emergenceRadiiMm: [2, 2],
          },
        },
      ],
    ]);
    const m = crownArchMatrix(scan, 11);
    if (m === null) {
      throw new Error("Referencial perdido.");
    }
    expect(new Vector3().applyMatrix4(m).toArray()).toEqual([0, 8.5, 1.25]);
    const g = indexedGeometry(11);
    const original = Float32Array.from(g.getAttribute("position").array);
    const arch = proposalInArch({ source: "own", sourceTooth: 11, geometry: g }, m);
    const restored = transformSolid(arch, m.clone().invert());
    expect(
      restored.positions.every((v, i): boolean => Math.abs(v - (original[i] ?? 0)) < 0.00001),
    ).toBe(true);
    g.setIndex(null);
    expect((): SolidMesh =>
      proposalInArch({ source: "own", sourceTooth: 11, geometry: g }, m),
    ).toThrow("fechadas");
  });

  it("subtrai um encaixe e um canal passante da proposta sem STL de coroa externo", async (): Promise<void> => {
    const scan = oneTooth(21);
    setCrownAnchor(scan, { tooth: 11, source: "gap", origin: [2.5, -8.1, 4.25], theta: 1.28 });
    const m = crownArchMatrix(scan, 11);
    if (m === null) {
      throw new Error("Referencial ausente.");
    }
    const g = indexedGeometry(11);
    const arch = proposalInArch({ source: "atlas", sourceTooth: 11, geometry: g }, m);
    const api = await Module();
    api.setup();
    const tool = api.Manifold.cylinder(5, 1.4, 1.4, 48);
    const mesh = tool.getMesh();
    const pocket = {
      positions: Float32Array.from(mesh.vertProperties),
      index: Uint32Array.from(mesh.triVerts),
    };
    tool.delete();
    const result = await buildCrownInArch(
      arch,
      pocket,
      {
        platform: [0, 0, -PLATFORM_BELOW_CEJ_MM],
        axis: [0, 0, 1],
        emergenceRadiusMm: 2,
        emergenceRadiiMm: [2, 2],
      },
      m,
      1.4,
      0,
    );
    expect(unpairedEdges(result)).toBe(0);
    expect(signedVolume(result)).toBeGreaterThan(0);
    expect(signedVolume(result)).toBeLessThan(signedVolume(arch));
    const local = transformSolid(result, m.clone().invert());
    const solid = new api.Manifold(
      new api.Mesh({ numProp: 3, vertProperties: local.positions, triVerts: local.index }),
    );
    expect(
      solid.windingNumber([
        [0, 0, 1],
        [0, 0, 5],
        [1, 0, 1],
        [1, 0, 5],
      ]),
    ).toEqual([0, 0, 0, 1]);
    solid.delete();
  });
});

// Measured on the public Dental Scope test arch. This integration case
// exercises the same tilted frame that revealed the exposed post on FDI 11.
const atlasPath = process.env["PAXMIND_ATLAS_DIR"];
if (atlasPath !== undefined) {
  it("FDI 11 do atlas no sítio inclinado da bancada · preserva a plataforma e perfura a proposta", async (): Promise<void> => {
    const scan = oneTooth(11);
    const body = scan.bodies.get(11);
    const site = scan.seg.sites[0];
    if (body === undefined || site === undefined) {
      throw new Error("Amostra ausente.");
    }
    const frame = toothFrame([-3.703065, -22.665659, 5.545764], -1.888709, true);
    body.matrix
      .makeBasis(new Vector3(...frame.x), new Vector3(...frame.y), new Vector3(...frame.z))
      .setPosition(...frame.origin);
    body.solid.crownHeight = 8.031681;
    site.position = frame.origin;
    site.width = 6.75;
    site.volume = 0.807907;
    scan.inspections = new Map([
      [11, { signals: ["Depressão proximal"], markers: [], margin: [] }],
    ]);
    const seat: AnatomicalImplantSeat = {
      platform: [-0.021158073, -1.61956956, -0.920665421],
      axis: [-0.0407094815, 0.257359785, 0.965457756],
      emergenceRadiusMm: 2.29544,
      emergenceRadiiMm: [2.825157, 2.425993],
    };
    const oldPlatform = [...seat.platform];
    scan.seats = new Map([[11, { baseZ: -1.01025, seat }]]);
    const bytes = await readFile(join(atlasPath, "tooth-11.glb"));
    const { scene } = await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .parseAsync(Uint8Array.from(bytes).buffer, "");
    const ref = catalogCrown(scene, 11);
    const result = await chooseAnatomy(scan, 11, {
      filled: (): Promise<null> => Promise.resolve(null),
      atlas: (id): Promise<BufferGeometry | null> => Promise.resolve(id === 11 ? ref : null),
    });
    const m = crownArchMatrix(scan, 11);
    if (result === null || m === null) {
      throw new Error("Proposta ausente.");
    }
    expect(result.source).toBe("atlas");
    expect(seat.platform).toEqual(oldPlatform);
    const extent = crownExtent(result.geometry);
    expect(extent?.x).toBeCloseTo(site.width, 1);
    const arch = proposalInArch(result, m);
    const api = await Module();
    api.setup();
    const tool = api.Manifold.cylinder(5, 1.2, 1.2, 48);
    const mesh = tool.getMesh();
    const cavity = {
      positions: Float32Array.from(mesh.vertProperties),
      index: Uint32Array.from(mesh.triVerts),
    };
    tool.delete();
    const cut = await buildCrownInArch(arch, cavity, seat, m, 1.4, 0);
    expect(unpairedEdges(cut)).toBe(0);
    expect(signedVolume(cut)).toBeGreaterThan(0);
    expect(signedVolume(cut)).toBeLessThan(signedVolume(arch));
    const local = transformSolid(cut, m.clone().invert());
    const solid = new api.Manifold(
      new api.Mesh({ numProp: 3, vertProperties: local.positions, triVerts: local.index }),
    );
    const start = new Vector3(...seat.platform);
    const end = start.clone().addScaledVector(new Vector3(...seat.axis), 18);
    expect(solid.rayCast(start.toArray(), end.toArray())).toHaveLength(0);
    solid.delete();
    result.geometry.dispose();
    ref?.dispose();
  }, 15_000);
}
