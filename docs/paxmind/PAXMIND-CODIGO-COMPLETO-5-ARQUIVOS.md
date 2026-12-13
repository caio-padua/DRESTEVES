## src/lib/implant-placement.ts

```typescript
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

export type Point3 = readonly [number, number, number];

export type CervicalSeat = {
  /** Centre of the curved cemento-enamel junction (CEJ), in model units. */
  center: Point3;
  /** Unit long axis through the crown, pointing from the CEJ to the occlusal/incisal surface. */
  axis: Point3;
  /** Median CEJ radius around the axis, in model units. */
  radius: number;
};

/** Bone-level platform depth below the CEJ: biologic width keeps the crown margin at the gingiva. */
export const PLATFORM_BELOW_CEJ_MM = 2;

export type AnatomicalImplantSeat = {
  /** Bone-level platform in the crown's coordinate system. */
  platform: Point3;
  /** Unit axis from the CEJ towards the crown. */
  axis: Point3;
  /** Emergence radius in millimetres, matched to the crown's cervical outline. */
  emergenceRadiusMm: number;
};

/**
 * Seats an implant from a reviewed cervical frame. Used directly when a surface scan has been
 * reconstructed, because an open STL shell does not contain a complete enamel CEJ to sample.
 * @param center - Cervical centre in the destination coordinate system.
 * @param direction - Unit or non-unit axis from the gingiva towards the crown.
 * @param cervicalRadius - Reviewed cervical radius in the same units as the centre.
 * @param unitsPerMm - Coordinate units per millimetre; STL scans normally use 1.
 * @returns Platform, axis and emergence size, or null for invalid dimensions.
 */
export function implantSeatFromCervical(center: Point3, direction: Point3, cervicalRadius: number, unitsPerMm = 1): AnatomicalImplantSeat | null {
  const valid = [...center, ...direction, cervicalRadius, unitsPerMm].every((value) => Number.isFinite(value));
  if (!valid || cervicalRadius <= 0 || unitsPerMm <= 0 || Math.hypot(...direction) < 1e-9) { return null; }
  const axis = unit(direction);
  return {
    platform: [
      center[0] - axis[0] * PLATFORM_BELOW_CEJ_MM * unitsPerMm,
      center[1] - axis[1] * PLATFORM_BELOW_CEJ_MM * unitsPerMm,
      center[2] - axis[2] * PLATFORM_BELOW_CEJ_MM * unitsPerMm,
    ],
    axis,
    emergenceRadiusMm: (cervicalRadius / unitsPerMm) * 0.94,
  };
}

/**
 * Seats a complete atlas crown by its own cervical rim, in the same coordinate system as the input.
 * @param positions - Crown xyz triples; original coordinates remain unchanged.
 * @param guess - Approximate axis from the gingiva towards the biting surface.
 * @param unitsPerMm - Coordinate units per millimetre; STL scans normally use 1.
 * @returns Platform, axis and emergence size, or null for an insufficient crown.
 */
export function implantSeatFromCrown(positions: ArrayLike<number>, guess: Point3, unitsPerMm = 1): AnatomicalImplantSeat | null {
  if (positions.length < 36 || positions.length % 3 !== 0 || !Number.isFinite(unitsPerMm) || unitsPerMm <= 0) { return null; }
  const points: Array<Point3> = [];
  const vertexCount = positions.length / 3;
  const step = Math.max(1, Math.floor(vertexCount / 4000));
  for (let vertex = 0; vertex < vertexCount; vertex += step) {
    const offset = vertex * 3;
    const point: Point3 = [positions[offset] ?? 0, positions[offset + 1] ?? 0, positions[offset + 2] ?? 0];
    if (point.every((value) => Number.isFinite(value))) { points.push(point); }
  }
  const seat = cervicalSeat(points, guess);
  return seat === null ? null : implantSeatFromCervical(seat.center, seat.axis, seat.radius, unitsPerMm);
}

const dot = (a: Point3, b: Point3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function unit(v: Point3): Point3 {
  const length = Math.hypot(v[0], v[1], v[2]);
  return length === 0 ? [0, 1, 0] : [v[0] / length, v[1] / length, v[2] / length];
}

function mean(points: ReadonlyArray<Point3>): Point3 {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const p of points) { x += p[0]; y += p[1]; z += p[2]; }
  const n = Math.max(points.length, 1);
  return [x / n, y / n, z / n];
}

/**
 * Finds where the real crown meets the gingiva, from the tooth's own enamel vertices: the CEJ rim is the
 * enamel band nearest the root, and the crown axis runs from the rim centre to the enamel centroid. The
 * implant is then seated from the tooth's anatomy instead of a fixed root length, which misplaced molars.
 * @param enamel - Enamel vertices of one tooth.
 * @param guess - Approximate long axis pointing to the crown.
 * @returns CEJ centre, refined crown axis and CEJ radius, or null without enough vertices.
 */
export function cervicalSeat(enamel: ReadonlyArray<Point3>, guess: Point3): CervicalSeat | null {
  if (enamel.length < 12) { return null; }
  const centroid = mean(enamel);
  let axis = unit(guess);
  let center: Point3 = centroid;
  for (let pass = 0; pass < 4; pass += 1) {
    center = mean(cervicalRim(enamel, centroid, axis));
    const toCrown = unit([centroid[0] - center[0], centroid[1] - center[1], centroid[2] - center[2]]);
    // Blend with the anatomical guess so an asymmetric molar crown cannot tip the axis sideways.
    const g = unit(guess);
    axis = unit([toCrown[0] * 2 + g[0], toCrown[1] * 2 + g[1], toCrown[2] * 2 + g[2]]);
  }
  const rim = cervicalRim(enamel, centroid, axis);
  center = mean(rim);
  const radii = rim.map((p) => {
    const d: Point3 = [p[0] - center[0], p[1] - center[1], p[2] - center[2]];
    const along = dot(d, axis);
    return Math.hypot(d[0] - axis[0] * along, d[1] - axis[1] * along, d[2] - axis[2] * along);
  }).toSorted((a, b) => a - b);
  return { center, axis, radius: radii[Math.floor(radii.length / 2)] ?? 0 };
}

const SECTORS = 24;

// The curved CEJ: the most apical enamel vertex in each angular sector around the axis.
function cervicalRim(enamel: ReadonlyArray<Point3>, centroid: Point3, axis: Point3): Array<Point3> {
  const helper: Point3 = Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1];
  const along = dot(helper, axis);
  const u = unit([helper[0] - axis[0] * along, helper[1] - axis[1] * along, helper[2] - axis[2] * along]);
  const v: Point3 = [axis[1] * u[2] - axis[2] * u[1], axis[2] * u[0] - axis[0] * u[2], axis[0] * u[1] - axis[1] * u[0]];
  const lowest: Array<{ h: number; p: Point3 } | null> = Array.from({ length: SECTORS }, () => null);
  for (const p of enamel) {
    const d: Point3 = [p[0] - centroid[0], p[1] - centroid[1], p[2] - centroid[2]];
    const sector = Math.floor(((Math.atan2(dot(d, v), dot(d, u)) + Math.PI) / (Math.PI * 2)) * SECTORS) % SECTORS;
    const h = dot(d, axis);
    const best = lowest[sector];
    if (best === null || best === undefined || h < best.h) { lowest[sector] = { h, p }; }
  }
  return lowest.flatMap((entry) => (entry === null ? [] : [entry.p]));
}
```

## src/components/odontogram/Implant3D.tsx

```tsx
import { useMemo } from "react";
import type { ReactNode } from "react";
import { LatheGeometry, MathUtils, Vector2 } from "three";
import { implantConnection } from "@/lib/implant-placement";
import { implantMaterials, implantTypes } from "@/lib/implants";
import type { PlacedImplant } from "@/lib/implants";

const PITCH = 0.6;

export type Emergence = { heightMm: number; radiusMm: number };

type ImplantProps = { implant: PlacedImplant; tooth: number; side: number; emergence?: Emergence | null };

// Transmucosal emergence: concave flare from the implant platform to the CEJ outline, so the crown
// margin meets the gingiva instead of a narrow post standing under a wide crown.
function emergenceProfile(platform: number, emergence: Emergence): Array<Vector2> {
  const points: Array<Vector2> = [new Vector2(0, 0)];
  const steps = 16;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const flare = t * t * (3 - 2 * t) * 0.35 + t * t * 0.65;
    points.push(new Vector2(platform + (emergence.radiusMm - platform) * flare, t * emergence.heightMm));
  }
  points.push(new Vector2(0, emergence.heightMm));
  return points;
}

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
  const emergence = props.emergence ?? null;
  const type = implantTypes.find((candidate) => candidate.id === implant.type);
  const material = implantMaterials.find((candidate) => candidate.id === implant.material);
  const connection = implantConnection(tooth, implant.type);
  const fixture = useMemo(
    () => type === undefined ? null : new LatheGeometry(fixtureProfile(type.form, type.diameter, type.length), 128),
    [type],
  );
  const collar = useMemo(
    () => (type === undefined || emergence === null ? null : new LatheGeometry(emergenceProfile(type.diameter * 0.46, { heightMm: emergence.heightMm, radiusMm: emergence.radiusMm }), 96)),
    [type, emergence?.heightMm, emergence?.radiusMm],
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
  const base = emergence?.heightMm ?? 0;
  const abutmentHeight = connection.abutmentTop + base;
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
      {collar === null ? null : <mesh name="implant-emergence" geometry={collar}><meshPhysicalMaterial color="#efe9dc" roughness={0.3} clearcoat={1} clearcoatRoughness={0.2} /></mesh>}
      {implant.crown ? <group name="implant-retention-screw">
        <mesh position={[0, abutmentHeight - 0.2, 0]}><cylinderGeometry args={[0.42, 0.42, 1.25, 48]} /><meshPhysicalMaterial {...surface} /></mesh>
        <mesh position={[0, abutmentHeight + 0.45, 0]}><cylinderGeometry args={[0.62, 0.62, 0.34, 6]} /><meshPhysicalMaterial {...surface} roughness={0.16} /></mesh>
        {[-0.62, -0.38, -0.14].map((y) => <mesh key={y} position={[0, abutmentHeight + y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.45, 0.08, 12, 48]} /><meshPhysicalMaterial {...surface} /></mesh>)}
      </group> : null}
    </group>
  );
}
```

## src/lib/tooth-fill.ts

```typescript
/**
 * Pure geometry for the isolated real tooth: the same-FDI atlas tooth is molded onto the
 * patient's scanned crown, and the cervical band is shaded where the tooth narrows near the gum.
 * Tooth frame: z up (crown), cervical margin near z = baseZ, buccal towards +y.
 */

export type Vec3 = [number, number, number];

/** Mesiodistal window of scan points allowed to pull the crown (excludes the neighbour's shell). */
export type MoldWindow = { minX: number; maxX: number };

export type MoldOptions = {
  /** Distance in mm up to which an atlas vertex is drawn fully onto the scan. */
  full: number;
  /** Distance in mm beyond which the scan has no influence. */
  reach: number;
  /** Height in mm above the margin over which the pull fades in, so the root meets the crown without a step. */
  neckFade: number;
  /** Cervical margin height in the tooth frame. */
  baseZ: number;
  /** Point inside the crown used to tell which side of the tooth a scan point belongs to. */
  centre: Vec3;
  window: MoldWindow;
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * @param edge0 - Lower edge.
 * @param edge1 - Upper edge.
 * @param x - Value.
 * @returns Hermite step between 0 and 1.
 */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(edge1 - edge0, 1e-9));
  return t * t * (3 - 2 * t);
}

type Grid = { cell: number; buckets: Map<string, Array<number>>; points: ArrayLike<number> };

function cellKey(x: number, y: number, z: number): string {
  return `${String(x)}:${String(y)}:${String(z)}`;
}

function buildGrid(points: ArrayLike<number>, cell: number, window: MoldWindow): Grid {
  const buckets = new Map<string, Array<number>>();
  for (let i = 0; i < points.length; i += 3) {
    const x = points[i] ?? 0;
    if (x < window.minX || x > window.maxX) { continue; }
    const key = cellKey(Math.floor(x / cell), Math.floor((points[i + 1] ?? 0) / cell), Math.floor((points[i + 2] ?? 0) / cell));
    const list = buckets.get(key);
    if (list === undefined) { buckets.set(key, [i]); } else { list.push(i); }
  }
  return { cell, buckets, points };
}

const OFFSETS: ReadonlyArray<Vec3> = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dz): Vec3 => [dx, dy, dz])));

/**
 * Nearest scan point on the same side of the tooth as the vertex normal.
 * @param grid - Spatial grid of scan points.
 * @param p - Vertex position.
 * @param n - Vertex normal.
 * @param centre - Point inside the crown.
 * @param limitSq - Squared search radius.
 * @returns Index into the scan positions and squared distance, or null.
 */
function nearestSameSide(grid: Grid, p: Vec3, n: Vec3, centre: Vec3, limitSq: number): { index: number; distanceSq: number } | null {
  const gx = Math.floor(p[0] / grid.cell);
  const gy = Math.floor(p[1] / grid.cell);
  const gz = Math.floor(p[2] / grid.cell);
  let best = limitSq;
  let found = -1;
  const candidates = OFFSETS.flatMap(([dx, dy, dz]) => grid.buckets.get(cellKey(gx + dx, gy + dy, gz + dz)) ?? []);
  for (const i of candidates) {
    const sx = grid.points[i] ?? 0;
    const sy = grid.points[i + 1] ?? 0;
    const sz = grid.points[i + 2] ?? 0;
    // Mesmo lado do dente: um vértice lingual nunca puxa a face vestibular de um incisivo fino.
    const sameSide = n[0] * (sx - centre[0]) + n[1] * (sy - centre[1]) + n[2] * (sz - centre[2]) > 0;
    const d = (sx - p[0]) ** 2 + (sy - p[1]) ** 2 + (sz - p[2]) ** 2;
    if (sameSide && d < best) { best = d; found = i; }
  }
  return found < 0 ? null : { index: found, distanceSq: best };
}

/**
 * Pulls atlas crown vertices onto the nearest scanned point on the same side of the tooth,
 * then relaxes the vertices the scanner never saw so they continue the real surface smoothly.
 * Mutates `positions`.
 * @param positions - Atlas vertex positions (indexed, welded) in the tooth frame.
 * @param normals - Outward vertex normals of the atlas surface.
 * @param neighbours - Vertex adjacency of the atlas surface.
 * @param moldable - 1 for vertices that may follow the scan (crown enamel).
 * @param scan - Scanned crown vertex positions in the same frame.
 * @param options - Snapping distances, margin and mesiodistal window.
 * @returns Per-vertex weight (0..1) of how much the scan moved each vertex.
 */
export function moldToScan(
  positions: Float32Array,
  normals: ArrayLike<number>,
  neighbours: ReadonlyArray<ReadonlySet<number>>,
  moldable: Uint8Array,
  scan: ArrayLike<number>,
  options: MoldOptions,
): Float32Array {
  const count = positions.length / 3;
  const weights = new Float32Array(count);
  const grid = buildGrid(scan, options.reach, options.window);
  const reachSq = options.reach * options.reach;
  const target = new Float32Array(positions.length);
  for (let v = 0; v < count; v += 1) {
    if (moldable[v] !== 1) { continue; }
    const px = positions[v * 3] ?? 0;
    const py = positions[v * 3 + 1] ?? 0;
    const pz = positions[v * 3 + 2] ?? 0;
    const nx = normals[v * 3] ?? 0;
    const ny = normals[v * 3 + 1] ?? 0;
    const nz = normals[v * 3 + 2] ?? 0;
    const hit = nearestSameSide(grid, [px, py, pz], [nx, ny, nz], options.centre, reachSq);
    if (hit === null) { continue; }
    const best = hit.distanceSq;
    const found = hit.index;
    const distance = Math.sqrt(best);
    const pull = distance <= options.full ? 1 : 1 - smoothstep(options.full, options.reach, distance);
    const weight = pull * smoothstep(0, options.neckFade, pz - options.baseZ);
    if (weight <= 0) { continue; }
    weights[v] = weight;
    target[v * 3] = grid.points[found] ?? px;
    target[v * 3 + 1] = grid.points[found + 1] ?? py;
    target[v * 3 + 2] = grid.points[found + 2] ?? pz;
  }
  let shift: Float32Array = new Float32Array(positions.length);
  for (let v = 0; v < count; v += 1) {
    const w = weights[v] ?? 0;
    if (w <= 0) { continue; }
    for (let k = 0; k < 3; k += 1) {
      const p = positions[v * 3 + k] ?? 0;
      shift[v * 3 + k] = ((target[v * 3 + k] ?? p) - p) * w;
    }
  }
  // O deslocamento é suavizado entre vizinhos: um fragmento solto do scan não cria aletas na coroa.
  for (let pass = 0; pass < SHIFT_SMOOTH_PASSES; pass += 1) { shift = smoothField(shift, neighbours); }
  for (let i = 0; i < positions.length; i += 1) { positions[i] = (positions[i] ?? 0) + (shift[i] ?? 0); }
  relax(positions, neighbours, moldable, weights, 4);
  return weights;
}

const SHIFT_SMOOTH_PASSES = 3;

function smoothField(field: Float32Array, neighbours: ReadonlyArray<ReadonlySet<number>>): Float32Array {
  const out = Float32Array.from(field);
  neighbours.forEach((adj, v) => {
    if (adj.size === 0) { return; }
    for (let k = 0; k < 3; k += 1) {
      let sum = 0;
      for (const n of adj) { sum += field[n * 3 + k] ?? 0; }
      out[v * 3 + k] = 0.5 * (field[v * 3 + k] ?? 0) + 0.5 * (sum / adj.size);
    }
  });
  return out;
}

/**
 * Laplacian relaxation of moldable vertices, strongest where the scan did not hold them.
 * @param positions - Vertex positions, mutated.
 * @param neighbours - Vertex adjacency.
 * @param moldable - Vertices allowed to move.
 * @param weights - Scan hold per vertex.
 * @param passes - Number of passes.
 */
function relax(positions: Float32Array, neighbours: ReadonlyArray<ReadonlySet<number>>, moldable: Uint8Array, weights: Float32Array, passes: number): void {
  const count = positions.length / 3;
  for (let pass = 0; pass < passes; pass += 1) {
    const next = Float32Array.from(positions);
    for (let v = 0; v < count; v += 1) {
      const adj = neighbours[v];
      if (moldable[v] !== 1 || adj === undefined || adj.size === 0) { continue; }
      // Pontos vistos pelo scanner recebem só um polimento leve; o resto segue a superfície vizinha.
      const lambda = 0.15 + 0.45 * (1 - (weights[v] ?? 0));
      for (let k = 0; k < 3; k += 1) {
        let sum = 0;
        for (const n of adj) { sum += positions[n * 3 + k] ?? 0; }
        const p = positions[v * 3 + k] ?? 0;
        next[v * 3 + k] = p + (sum / adj.size - p) * lambda;
      }
    }
    positions.set(next);
  }
}

/**
 * Mean angular deviation between a vertex normal and its neighbours' normals: high on rough,
 * heterogeneous surface (the scanner's sign of exposed cervical), near 0 on smooth enamel.
 * @param normals - Vertex normals.
 * @param neighbours - Vertex adjacency.
 * @returns Roughness per vertex, 0 (smooth) upwards.
 */
export function surfaceRoughness(normals: ArrayLike<number>, neighbours: ReadonlyArray<ReadonlySet<number>>): Float32Array {
  const out = new Float32Array(neighbours.length);
  neighbours.forEach((adj, v) => {
    if (adj.size === 0) { return; }
    let sum = 0;
    for (const n of adj) {
      const dot = (normals[v * 3] ?? 0) * (normals[n * 3] ?? 0) + (normals[v * 3 + 1] ?? 0) * (normals[n * 3 + 1] ?? 0) + (normals[v * 3 + 2] ?? 0) * (normals[n * 3 + 2] ?? 0);
      sum += Math.max(0, 1 - dot);
    }
    out[v] = sum / adj.size;
  });
  return out;
}

/**
 * Cervical shade weight (0 = pearl enamel, 1 = full cervical tone) for a crown or root vertex.
 * The band rises from the margin; rough surface inside the band deepens the tone.
 * @param heightAboveMargin - Vertex height above the cervical margin in mm (negative on the root).
 * @param crownHeight - Scanned crown height in mm.
 * @param roughness - Surface roughness from surfaceRoughness.
 * @returns Blend weight towards the cervical tone.
 */
export function cervicalWeight(heightAboveMargin: number, crownHeight: number, roughness: number): number {
  const band = Math.max(1.2, crownHeight * 0.24);
  if (heightAboveMargin < 0) { return 1 - smoothstep(0.3, 1.8, -heightAboveMargin); }
  const fade = 1 - smoothstep(band * 0.4, band, heightAboveMargin);
  return fade * (0.6 + 0.4 * clamp01(roughness / 0.08));
}

/**
 * Robust mesiodistal extent of the scanned crown: percentiles ignore stray neighbour fragments.
 * @param scan - Scanned crown positions.
 * @param axis - Coordinate index (0 x, 1 y, 2 z).
 * @param low - Lower percentile.
 * @param high - Upper percentile.
 * @returns Lower and upper value in mm.
 */
export function robustExtent(scan: ArrayLike<number>, axis: 0 | 1 | 2, low = 0.03, high = 0.97): [number, number] {
  const values: Array<number> = [];
  for (let i = axis; i < scan.length; i += 3) { values.push(scan[i] ?? 0); }
  if (values.length === 0) { return [0, 0]; }
  values.sort((a, b) => a - b);
  return [values[Math.floor((values.length - 1) * low)] ?? 0, values[Math.floor((values.length - 1) * high)] ?? 0];
}

/**
 * Window of scan points that may shape the crown: tight on a side touching a neighbour
 * (its shell must not stick to this tooth), relaxed on a free side (terminal tooth or gap).
 * @param extent - Robust mesiodistal extent of the scan crown.
 * @param mesialSign - +1 when the mesial neighbour lies towards +x, -1 otherwise.
 * @param mesialTouching - Mesial neighbour present.
 * @param distalTouching - Distal neighbour present.
 * @returns Allowed x range.
 */
export function moldWindow(extent: [number, number], mesialSign: 1 | -1, mesialTouching: boolean, distalTouching: boolean): MoldWindow {
  const tight = 0.1;
  const free = 0.8;
  const plusTouching = mesialSign === 1 ? mesialTouching : distalTouching;
  const minusTouching = mesialSign === 1 ? distalTouching : mesialTouching;
  return { minX: extent[0] - (minusTouching ? tight : free), maxX: extent[1] + (plusTouching ? tight : free) };
}

/**
 * Distance from each vertex to the nearest open edge of a surface (the crown's cervical rim).
 * @param positions - Vertex positions.
 * @param index - Triangle indices.
 * @param maxZ - Open edges above this height (thin incisal edges, cusp tips) are not the cervical rim.
 * @returns Euclidean distance in mm to the closest rim vertex (Infinity when the surface is closed).
 */
export function rimDistances(positions: ArrayLike<number>, index: ArrayLike<number>, maxZ = Number.POSITIVE_INFINITY): Float32Array {
  const uses = new Map<string, number>();
  for (let i = 0; i < index.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = index[i + k] ?? 0;
      const b = index[i + ((k + 1) % 3)] ?? 0;
      const key = a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`;
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  }
  const rim = new Set<number>();
  for (const [key, count] of uses) {
    if (count !== 1) { continue; }
    for (const part of key.split(":")) {
      const v = Number(part);
      if ((positions[v * 3 + 2] ?? 0) <= maxZ) { rim.add(v); }
    }
  }
  const rimList = [...rim];
  const out = new Float32Array(positions.length / 3).fill(Number.POSITIVE_INFINITY);
  for (let v = 0; v < out.length; v += 1) {
    let best = Number.POSITIVE_INFINITY;
    for (const r of rimList) {
      const d = ((positions[v * 3] ?? 0) - (positions[r * 3] ?? 0)) ** 2 + ((positions[v * 3 + 1] ?? 0) - (positions[r * 3 + 1] ?? 0)) ** 2 + ((positions[v * 3 + 2] ?? 0) - (positions[r * 3 + 2] ?? 0)) ** 2;
      if (d < best) { best = d; }
    }
    out[v] = Math.sqrt(best);
  }
  return out;
}

/** Rim sits this far outside the root surface and this far below its own height, in mm. */
export const SEAM_OVERLAP = 0.04;
export const SEAM_DROP = 0.25;

/**
 * Closes the cemento-enamel junction: crown vertices near the cervical rim are drawn onto the root's
 * own surface, fully at the rim and fading out over `band`, so crown and root read as one piece.
 * The rim follows the curved junction, higher on the proximal faces of anterior teeth.
 * Mutates `positions`.
 * @param positions - Crown vertex positions in the tooth frame.
 * @param normals - Crown vertex normals.
 * @param root - Root vertex positions near the junction.
 * @param centre - Point inside the tooth at the junction height.
 * @param band - Distance in mm from the rim over which the blend fades.
 * @param rim - Distance of each crown vertex to the cervical rim (rimDistances).
 * @returns Number of crown vertices moved.
 */
export function seamToRoot(positions: Float32Array, normals: ArrayLike<number>, root: ArrayLike<number>, centre: Vec3, band: number, rim: ArrayLike<number>): number {
  const reach = Math.max(band * 1.5, 1.2);
  const grid = buildGrid(root, reach, { minX: Number.NEGATIVE_INFINITY, maxX: Number.POSITIVE_INFINITY });
  let moved = 0;
  for (let v = 0; v < positions.length / 3; v += 1) {
    const p: Vec3 = [positions[v * 3] ?? 0, positions[v * 3 + 1] ?? 0, positions[v * 3 + 2] ?? 0];
    const weight = 1 - smoothstep(0, band, rim[v] ?? Number.POSITIVE_INFINITY);
    if (weight <= 0) { continue; }
    const n: Vec3 = [normals[v * 3] ?? 0, normals[v * 3 + 1] ?? 0, 0];
    const hit = nearestSameSide(grid, p, n, centre, reach * reach);
    if (hit === null) { continue; }
    // O contorno encosta na raiz e a borda desce um pouco por fora dela: a junção fica coberta, sem fresta.
    const rx = (grid.points[hit.index] ?? p[0]) - centre[0];
    const ry = (grid.points[hit.index + 1] ?? p[1]) - centre[1];
    const radial = Math.max(Math.hypot(rx, ry), 1e-6);
    const tx = centre[0] + rx * (1 + SEAM_OVERLAP / radial);
    const ty = centre[1] + ry * (1 + SEAM_OVERLAP / radial);
    positions[v * 3] = p[0] + (tx - p[0]) * weight;
    positions[v * 3 + 1] = p[1] + (ty - p[1]) * weight;
    positions[v * 3 + 2] = p[2] - SEAM_DROP * weight * weight;
    moved += 1;
  }
  return moved;
}

/**
 * Spatial index answering "how far is the nearest point", within `cell` (farther returns Infinity).
 * @param points - xyz triples.
 * @param cell - Search radius and grid cell size.
 * @returns Distance query.
 */
export function distanceIndex(points: ArrayLike<number>, cell: number): (p: Vec3) => number {
  const grid = buildGrid(points, cell, { minX: Number.NEGATIVE_INFINITY, maxX: Number.POSITIVE_INFINITY });
  return (p: Vec3): number => {
    const gx = Math.floor(p[0] / cell);
    const gy = Math.floor(p[1] / cell);
    const gz = Math.floor(p[2] / cell);
    let best = Number.POSITIVE_INFINITY;
    for (const [dx, dy, dz] of OFFSETS) {
      for (const i of grid.buckets.get(cellKey(gx + dx, gy + dy, gz + dz)) ?? []) {
        best = Math.min(best, ((grid.points[i] ?? 0) - p[0]) ** 2 + ((grid.points[i + 1] ?? 0) - p[1]) ** 2 + ((grid.points[i + 2] ?? 0) - p[2]) ** 2);
      }
    }
    return Math.sqrt(best);
  };
}
```

## src/components/odontogram/AtlasCrownFill.tsx

```tsx
import { useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { BufferAttribute, BufferGeometry, Color, DoubleSide, MeshPhysicalMaterial, Vector3 } from "three";
import type { Object3D } from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { PEARL } from "@/lib/tooth-render";
import { cervicalWeight, distanceIndex, robustExtent, moldToScan, rimDistances, seamToRoot, surfaceRoughness } from "@/lib/tooth-fill";
import { smoothAtlasSurface } from "@/lib/scan-surface-finish";
import type { MoldWindow } from "@/lib/tooth-fill";
import { createVeneerMesh, meshGeometry } from "@/lib/scan-restorations";
import type { JawScan } from "./real-tooth";
import { toothModelUrl, toothPose } from "./anatomy-assets";
import { isMesh } from "./anatomy-materials";

/** Cervical tone: exposed root shows slightly brown, enamel and veneer stay pearl. */
export const CERVICAL_TONE = "#c9a273";

type Built = { crown: BufferGeometry; root: BufferGeometry | null; canal: BufferGeometry | null };

type Props = {
  scan: JawScan;
  tooth: number;
  /** Finished scan crown surface in the tooth frame. */
  scanGeometry: BufferGeometry;
  crownHeight: number;
  window: MoldWindow;
  canal: boolean;
  showRoot: boolean;
  veneerMm?: number | undefined;
};

/** One molded tooth per finished scan surface: later clicks reuse it at once. */
const builtCache = new WeakMap<BufferGeometry, Built | null>();

type Soup = { positions: Array<number>; index: Array<number> };

function append(node: Object3D, soup: Soup, keep: (a: Vector3, b: Vector3, c: Vector3) => boolean): void {
  if (!isMesh(node)) { return; }
  const pos = node.geometry.getAttribute("position");
  const idx = node.geometry.getIndex();
  const tri = idx === null ? pos.count / 3 : idx.count / 3;
  const corners = [new Vector3(), new Vector3(), new Vector3()];
  for (let t = 0; t < tri; t += 1) {
    corners.forEach((corner, k) => {
      const vertex = idx === null ? t * 3 + k : idx.getX(t * 3 + k);
      corner.fromBufferAttribute(pos, vertex).applyMatrix4(node.matrixWorld);
    });
    const [a, b, c] = corners;
    if (a === undefined || b === undefined || c === undefined || !keep(a, b, c)) { continue; }
    for (const corner of corners) {
      soup.index.push(soup.positions.length / 3);
      soup.positions.push(corner.x, corner.y, corner.z);
    }
  }
}

function nameOf(node: Object3D): string {
  return node.name === "" ? node.parent?.name ?? "" : node.name;
}

function adjacency(geometry: BufferGeometry): Array<Set<number>> {
  const count = geometry.getAttribute("position").count;
  const out = Array.from({ length: count }, () => new Set<number>());
  const index = geometry.getIndex();
  if (index === null) { return out; }
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    out[a]?.add(b); out[a]?.add(c); out[b]?.add(a); out[b]?.add(c); out[c]?.add(a); out[c]?.add(b);
  }
  return out;
}

function welded(soup: Soup, map: (p: Vector3) => void): BufferGeometry | null {
  if (soup.positions.length < 9) { return null; }
  const raw = new BufferGeometry();
  const p = new Vector3();
  const out = new Float32Array(soup.positions.length);
  for (let i = 0; i < soup.positions.length; i += 3) {
    p.set(soup.positions[i] ?? 0, soup.positions[i + 1] ?? 0, soup.positions[i + 2] ?? 0);
    map(p);
    out[i] = p.x; out[i + 1] = p.y; out[i + 2] = p.z;
  }
  raw.setAttribute("position", new BufferAttribute(out, 3));
  raw.setIndex(soup.index);
  const geometry = mergeVertices(raw, 1e-4);
  raw.dispose();
  geometry.computeVertexNormals();
  return geometry;
}

function paint(geometry: BufferGeometry, crownHeight: number, roughness: Float32Array | null, heights: Float32Array | null): void {
  const pos = geometry.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const enamel = new Color(PEARL);
  const cervical = new Color(CERVICAL_TONE);
  const mixed = new Color();
  for (let i = 0; i < pos.count; i += 1) {
    const w = cervicalWeight(heights?.[i] ?? pos.getZ(i), crownHeight, roughness?.[i] ?? 0);
    mixed.copy(enamel).lerp(cervical, w * 0.85);
    colors[i * 3] = mixed.r; colors[i * 3 + 1] = mixed.g; colors[i * 3 + 2] = mixed.b;
  }
  geometry.setAttribute("color", new BufferAttribute(colors, 3));
}

/**
 * Builds the whole tooth from the same-FDI atlas: crown outer enamel molded onto the patient's
 * scanned crown, root and canals continuing from the same cemento-enamel junction (no seam).
 * Tooth frame: x mesiodistal, y buccal, z towards the biting surface, margin at z = 0.
 * @param scene - Atlas tooth scene.
 * @param tooth - FDI number.
 * @param scanGeometry - Finished scan crown surface.
 * @param crownHeight - Scanned crown height in mm.
 * @param window - Mesiodistal window of scan points that may shape the crown.
 * @returns Crown, root and canal geometries, or null when the atlas has no enamel.
 */
export function buildAtlasTooth(scene: Object3D, tooth: number, scanGeometry: BufferGeometry, crownHeight: number, window: MoldWindow): Built | null {
  const object = scene.clone(true);
  object.applyMatrix4(toothPose(tooth));
  object.updateMatrixWorld(true);
  let hasRadicular = false;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  const v = new Vector3();
  object.traverse((node) => {
    if (!isMesh(node)) { return; }
    const name = nameOf(node);
    if (name.startsWith("dentin-radicular")) { hasRadicular = true; }
    if (!name.startsWith("enamel")) { return; }
    const pos = node.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minZ = Math.min(minZ, v.z); maxZ = Math.max(maxZ, v.z);
    }
  });
  if (!Number.isFinite(minY) || maxY - minY < 1e-6) { return null; }
  const cej = minY;
  const atlasHeight = maxY - minY;
  const acx = (minX + maxX) / 2;
  const acz = (minZ + maxZ) / 2;
  // Ponto interno da coroa: separa a superfície externa do esmalte da interna (lado da dentina).
  const inner = new Vector3(acx, cej + atlasHeight * 0.3, acz);

  const scanPos = scanGeometry.getAttribute("position").array;
  const [x0, x1] = robustExtent(scanPos, 0);
  // Vestíbulo-lingual pelo terço médio da coroa: restos de gengiva no colo não deslocam o dente.
  const middle: Array<number> = [];
  for (let i = 0; i < scanPos.length; i += 3) {
    const z = scanPos[i + 2] ?? 0;
    if (z > crownHeight * 0.25 && z < crownHeight * 0.75) { middle.push(scanPos[i] ?? 0, scanPos[i + 1] ?? 0, z); }
  }
  const [y0, y1] = robustExtent(middle.length >= 30 ? middle : Array.from(scanPos), 1, 0.04, 0.96);
  const sx = (Math.min(x1, window.maxX) - Math.max(x0, window.minX)) / Math.max(maxX - minX, 1e-6);
  const sy = (y1 - y0) / Math.max(maxZ - minZ, 1e-6);
  const sz = crownHeight / atlasHeight;
  const cx = (Math.min(x1, window.maxX) + Math.max(x0, window.minX)) / 2;
  const cy = (y0 + y1) / 2;
  // Atlas: coroa em +Y, vestibular em +Z, x = coroa × vestibular; referencial do dente: x = vestibular × coroa.
  const toFrame = (p: Vector3): void => { p.set(cx - (p.x - acx) * sx, cy + (p.z - acz) * sy, (p.y - cej) * sz); };

  const crownSoup: Soup = { positions: [], index: [] };
  const rootSoup: Soup = { positions: [], index: [] };
  const canalSoup: Soup = { positions: [], index: [] };
  const edgeA = new Vector3();
  const edgeB = new Vector3();
  // A raiz sobe por dentro da coroa: nos anteriores a junção é curva e mais alta nas faces proximais.
  const rootTop = cej + atlasHeight * 0.45;
  // Face interna do esmalte assenta sobre a dentina coronária; a externa fica afastada dela.
  const dentin: Array<number> = [];
  object.traverse((node) => {
    if (!isMesh(node) || !nameOf(node).startsWith("dentin-coronal")) { return; }
    const pos = node.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i += 1) { v.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld); dentin.push(v.x, v.y, v.z); }
  });
  const nearDentin = distanceIndex(dentin, atlasHeight * 0.1);
  const outerThreshold = atlasHeight * 0.05;
  object.traverse((node) => {
    const name = nameOf(node);
    if (name.startsWith("enamel")) {
      append(node, crownSoup, (a, b, c) => {
        const normal = edgeA.subVectors(b, a).cross(edgeB.subVectors(c, a));
        const mid = new Vector3().add(a).add(b).add(c).divideScalar(3);
        if (dentin.length > 0 && nearDentin([mid.x, mid.y, mid.z]) > outerThreshold) { return true; }
        return normal.dot(mid.sub(inner)) > 0;
      });
    } else if (hasRadicular ? name.startsWith("dentin-radicular") : name.startsWith("cementum")) {
      append(node, rootSoup, (a, b, c) => Math.min(a.y, b.y, c.y) < rootTop);
    } else if (name.startsWith("pulp") || name.startsWith("canal")) {
      append(node, canalSoup, () => true);
    }
  });

  const crown = welded(crownSoup, toFrame);
  if (crown === null) { return null; }
  const normals = crown.getAttribute("normal").array;
  const neighbours = adjacency(crown);
  const positions = Float32Array.from(crown.getAttribute("position").array);
  const count = positions.length / 3;
  moldToScan(positions, normals, neighbours, new Uint8Array(count).fill(1), scanPos, {
    full: 0.35,
    reach: 1.6,
    neckFade: 0.6,
    baseZ: 0,
    centre: [cx, cy, crownHeight * 0.35],
    window,
  });
  let rootTopZ = Number.NEGATIVE_INFINITY;
  for (let i = 1; i < rootSoup.positions.length; i += 3) { rootTopZ = Math.max(rootTopZ, ((rootSoup.positions[i] ?? 0) - cej) * sz); }
  // A raiz entra um pouco na coroa: o colo nunca mostra um vão entre as duas.
  const lift = Number.isFinite(rootTopZ) ? Math.max(0, 0.45 - rootTopZ) : 0;
  const weldedRoot = welded(rootSoup, (p) => { toFrame(p); p.z += lift; });
  const root = weldedRoot === null ? null : smoothAtlasSurface(weldedRoot);
  weldedRoot?.dispose();
  let rimHeights: Float32Array | null = null;
  if (root !== null) {
    // Colo fechado: a borda da coroa encosta na superfície da própria raiz, sem degrau nem faixa aberta.
    const rootPos = root.getAttribute("position").array;
    const index = crown.getIndex();
    const rim = rimDistances(positions, index === null ? [] : index.array, crownHeight * 0.55);
    let rimTop = 0;
    rim.forEach((distance, vertex) => { if (distance === 0) { rimTop = Math.max(rimTop, positions[vertex * 3 + 2] ?? 0); } });
    const neck: Array<number> = [];
    for (let i = 0; i < rootPos.length; i += 3) {
      const z = rootPos[i + 2] ?? 0;
      if (z > -0.5 && z < rimTop + 0.5) { neck.push(rootPos[i] ?? 0, rootPos[i + 1] ?? 0, z); }
    }
    seamToRoot(positions, normals, neck, [cx, cy, 0], 0.9, rim);
    // A faixa cervical acompanha a junção curva, não um plano reto.
    rimHeights = rim.map((distance) => (Number.isFinite(distance) ? distance : crownHeight));
    paint(root, crownHeight, null, null);
  }
  crown.setAttribute("position", new BufferAttribute(positions, 3));
  crown.computeVertexNormals();
  paint(crown, crownHeight, surfaceRoughness(crown.getAttribute("normal").array, neighbours), rimHeights);
  crown.computeBoundingSphere();
  const canal = welded(canalSoup, toFrame);
  return { crown, root, canal };
}

/**
 * Builds the molded tooth once per finished scan surface; later calls (panel or STL export) reuse it.
 * @param scene - Atlas tooth scene.
 * @param tooth - FDI number.
 * @param scanGeometry - Finished scan crown surface.
 * @param crownHeight - Scanned crown height in mm.
 * @param window - Mesiodistal window of scan points that may shape the crown.
 * @returns Crown, root and canal geometries, or null.
 */
export function cachedAtlasTooth(scene: Object3D, tooth: number, scanGeometry: BufferGeometry, crownHeight: number, window: MoldWindow): Built | null {
  const cached = builtCache.get(scanGeometry);
  if (cached !== undefined) { return cached; }
  const result = buildAtlasTooth(scene, tooth, scanGeometry, crownHeight, window);
  builtCache.set(scanGeometry, result);
  return result;
}

/**
 * Whole tooth of the same FDI number completed from anatomy: the crown follows the patient's scan
 * where it was captured, the rest (proximal walls, cervical, root, canals) continues the same atlas
 * tooth without a seam. Cervical shows a slightly brown tone; enamel and veneer stay pearl.
 * @param props - Scan, tooth, finished scan surface, crown height, mold window and view flags.
 * @param props.scan - Segmented patient jaw.
 * @param props.tooth - FDI tooth number.
 * @param props.scanGeometry - Finished scan crown surface in the tooth frame.
 * @param props.crownHeight - Scanned crown height in mm.
 * @param props.window - Scan points allowed to shape the crown.
 * @param props.canal - Whether the canal view is on.
 * @param props.showRoot - False when an implant replaces the root.
 * @param props.veneerMm - Veneer thickness to show, if any.
 * @returns The molded tooth meshes.
 */
export function AtlasCrownFill({ scan, tooth, scanGeometry, crownHeight, window, canal, showRoot, veneerMm }: Props): ReactNode {
  const gltf = useGLTF(toothModelUrl(tooth) ?? "");
  const built = useMemo(() => cachedAtlasTooth(gltf.scene, tooth, scanGeometry, crownHeight, window), [gltf, tooth, scanGeometry, crownHeight, window]);
  const materials = useMemo(() => {
    const see = { transparent: canal, opacity: canal ? 0.34 : 1, depthWrite: !canal };
    return {
      crown: new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.26, clearcoat: 0.7, clearcoatRoughness: 0.14, sheen: 0.3, ...see }),
      root: new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, ...see }),
      canal: new MeshPhysicalMaterial({ color: new Color("#c23b48"), roughness: 0.35, emissive: new Color("#5a0d14"), emissiveIntensity: 0.4, transparent: true, opacity: 0.9 }),
      veneer: new MeshPhysicalMaterial({ color: PEARL, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, side: DoubleSide }),
    };
  }, [canal]);
  const veneer = useMemo(() => {
    if (veneerMm === undefined || built === null) { return null; }
    const mesh = createVeneerMesh(scan, tooth, veneerMm, built.crown);
    return mesh === null ? null : meshGeometry(mesh);
  }, [scan, tooth, veneerMm, built]);
  useEffect(() => () => { veneer?.dispose(); }, [veneer]);
  useEffect(() => () => { for (const material of Object.values(materials)) { material.dispose(); } }, [materials]);
  if (built === null) { return null; }
  return <group>
    <mesh geometry={built.crown} material={materials.crown} renderOrder={2} />
    {showRoot && built.root !== null ? <mesh geometry={built.root} material={materials.root} renderOrder={1} /> : null}
    {showRoot && canal && built.canal !== null ? <mesh geometry={built.canal} material={materials.canal} renderOrder={3} /> : null}
    {veneer === null ? null : <mesh geometry={veneer} material={materials.veneer} renderOrder={4} />}
  </group>;
}
```

## src/components/odontogram/RealToothViewer.tsx

```tsx
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useServerFn } from "@tanstack/react-start";
import { DoubleSide, MathUtils, Quaternion, Vector3 } from "three";
import type { Group } from "three";
import { implantCrownOpacity, implantSeatFromCervical, implantSide, PLATFORM_BELOW_CEJ_MM } from "@/lib/implant-placement";
import { AtlasRoot } from "./AtlasRoot";
import { AtlasCrownFill } from "./AtlasCrownFill";
import { preparedTooth, windowFor } from "./filled-tooth";
import { Implant3D } from "./Implant3D";
import type { PlacedImplant } from "@/lib/implants";
import type { JawScan } from "./real-tooth";
import { Finish, StudioLights, ZoomCamera } from "./scene-parts";
import { nearestToothView, PEARL, TOOTH_VIEWS } from "@/lib/tooth-render";
import { renderToothView } from "@/lib/tooth-render.functions";
import { createVeneerMesh, meshGeometry, veneerProfile } from "@/lib/scan-restorations";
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
  const seat = useMemo(() => body === undefined || crown === null ? null : implantSeatFromCervical([crown.axis[0], crown.axis[1], 0], [0, 0, 1], body.solid.cervicalRadius), [body, crown]);
  const moldArea = useMemo(() => (body === undefined || finish === null ? null : windowFor(scan, tooth, body.solid.frame, finish.geometry)), [body, finish, scan, tooth]);
  const filled = !crownOpen && moldArea !== null;
  const veneer = useMemo(() => {
    if (veneerId === undefined || filled) { return null; }
    const mesh = createVeneerMesh(scan, tooth, veneerProfile(veneerId).thicknessMm);
    return mesh === null ? null : meshGeometry(mesh);
  }, [scan, tooth, veneerId, filled]);
  useEffect(() => () => { veneer?.dispose(); }, [veneer]);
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
              <AtlasCrownFill scan={scan} tooth={tooth} scanGeometry={finish.geometry} crownHeight={crown.height} window={moldArea} canal={canal} showRoot={implant === undefined} veneerMm={veneerId === undefined ? undefined : veneerProfile(veneerId).thicknessMm} />
            </Suspense>
          ) : (
            <mesh geometry={finish.geometry} renderOrder={2}>
              <meshPhysicalMaterial color={PEARL} roughness={0.3} clearcoat={0.6} clearcoatRoughness={0.18} sheen={0.3} side={DoubleSide} transparent={canal || crownOpen} opacity={canal ? 0.42 : implantCrownOpacity(crownOpen)} depthWrite={!canal && !crownOpen} />
            </mesh>
          )}
          {veneer === null || implant?.crown === false ? null : <mesh geometry={veneer}><meshPhysicalMaterial color={PEARL} roughness={0.18} clearcoat={1} clearcoatRoughness={0.1} side={DoubleSide} /></mesh>}
          {implant === undefined
            ? (filled ? null : <Suspense fallback={null}><AtlasRoot tooth={tooth} neckRadius={cervicalRadius} axis={crown.axis} canal={canal} /></Suspense>)
            : seat === null ? null : <group name={`isolated-scan-implant-${String(tooth)}`} position={seat.platform} quaternion={new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...seat.axis))}><Implant3D implant={implant} tooth={tooth} side={implantSide(tooth)} emergence={implant.crown ? { heightMm: PLATFORM_BELOW_CEJ_MM, radiusMm: seat.emergenceRadiusMm } : null} /></group>}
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
  const canal = props.layers;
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
