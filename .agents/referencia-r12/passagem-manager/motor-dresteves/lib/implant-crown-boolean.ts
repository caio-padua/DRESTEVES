import { Matrix4, Quaternion, Vector3 } from "three";
import type { Manifold, ManifoldToplevel, Mat4 } from "manifold-3d";
import type { Point3 } from "@/motor-dresteves/lib/implant-placement";
import type { SolidMesh } from "@/motor-dresteves/lib/tooth-reconstruction";
import { binaryStl } from "@/motor-dresteves/lib/scan-restorations";

export type ScrewChannel = { start: Point3; axis: Point3; lengthMm: number; diameterMm: number };
export type ImplantCrownInput = { crown: SolidMesh; interfaceVoid: SolidMesh; channel: ScrewChannel; cementMm?: number };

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

// Circumscribed faceted sphere: minimum radial clearance is the requested value.
// Facet discretization can produce a slightly larger gap; this is a planning tool.
function clearanceKernel(api: ManifoldToplevel, gap: number, keep: (solid: Manifold) => Manifold): Manifold {
  const sphere = keep(api.Manifold.sphere(gap, 16));
  const mesh = sphere.getMesh();
  let minimum = Infinity;
  for (let i = 0; i < mesh.triVerts.length; i += 3) {
    const a = (mesh.triVerts[i] ?? 0) * 3, b = (mesh.triVerts[i + 1] ?? 0) * 3, c = (mesh.triVerts[i + 2] ?? 0) * 3;
    const ax = mesh.vertProperties[a] ?? 0, ay = mesh.vertProperties[a + 1] ?? 0, az = mesh.vertProperties[a + 2] ?? 0;
    const ux = (mesh.vertProperties[b] ?? 0) - ax, uy = (mesh.vertProperties[b + 1] ?? 0) - ay, uz = (mesh.vertProperties[b + 2] ?? 0) - az;
    const vx = (mesh.vertProperties[c] ?? 0) - ax, vy = (mesh.vertProperties[c + 1] ?? 0) - ay, vz = (mesh.vertProperties[c + 2] ?? 0) - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz);
    if (length > 0) { minimum = Math.min(minimum, Math.abs(nx * ax + ny * ay + nz * az) / length); }
  }
  if (!Number.isFinite(minimum) || minimum <= 0) { throw new Error("Não foi possível formar o afastamento planejado."); }
  return keep(sphere.scale(gap / minimum));
}

/** Removes interference with adjacent reconstructed crowns using the planned minimum spacing.
 * @param mesh Piece in the same millimetre frame as its neighbours.
 * @param neighbours Adjacent reconstructed closed crowns; their convex envelopes conservatively protect contact space.
 * @param gap Planned spacing in millimetres.
 * @returns New solid and whether contact trimming changed its topology.
 */
export async function clearPieceContacts(mesh: SolidMesh, neighbours: ReadonlyArray<SolidMesh>, gap: number): Promise<{ mesh: SolidMesh; trimmed: boolean }> {
  if (!Number.isFinite(gap) || gap < 0 || gap > 0.5 || !validMesh(mesh)) { throw new Error("Confira a peça e a separação proximal planejada."); }
  if (neighbours.length === 0) { return { mesh, trimmed: false }; }
  const api = await engine();
  const allocated: Array<Manifold> = [];
  const keep = (solid: Manifold): Manifold => { allocated.push(solid); return solid; };
  try {
    let body = keep(new api.Manifold(new api.Mesh({ numProp: 3, vertProperties: mesh.positions, triVerts: mesh.index })));
    if (body.status() !== "NoError") { throw new Error("A peça precisa de um sólido fechado para ajustar contatos."); }
    const kernel = gap > 0 ? clearanceKernel(api, gap, keep) : null;
    let trimmed = false;
    for (const neighbour of neighbours) {
      if (!validMesh(neighbour)) { throw new Error("O vizinho precisa de uma superfície reconstruída fechada."); }
      const source = keep(new api.Manifold(new api.Mesh({ numProp: 3, vertProperties: neighbour.positions, triVerts: neighbour.index })));
      if (source.status() !== "NoError") { throw new Error("O vizinho precisa de uma superfície reconstruída fechada."); }
      const envelope = keep(source.hull());
      const tool = kernel === null ? envelope : keep(envelope.minkowskiSum(kernel));
      const overlap = keep(body.intersect(tool));
      if (overlap.volume() <= 1e-8) { continue; }
      body = keep(body.subtract(tool)); trimmed = true;
      if (body.status() !== "NoError" || body.volume() <= 1e-6) { throw new Error("O contato planejado remove a peça. Revise o espaço e o padrão."); }
    }
    if (!trimmed) { return { mesh, trimmed: false }; }
    const components = body.decompose();
    const count = components.length;
    for (const component of components) { component.delete(); }
    if (count !== 1) { throw new Error("O ajuste proximal dividiu a peça; revise o espaço."); }
    const result = body.getMesh();
    return { mesh: { positions: Float32Array.from(result.vertProperties), index: Uint32Array.from(result.triVerts) }, trimmed };
  } finally { for (const solid of allocated.toReversed()) { solid.delete(); } }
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
  const cementMm = input.cementMm ?? 0;
  if (!Number.isFinite(cementMm) || cementMm < 0 || cementMm > 0.5) { throw new Error("Folga planejada da coroa fora de 0 a 0,5 mm."); }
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
    const rawPocket = keep(new api.Manifold(new api.Mesh({ numProp: 3, vertProperties: interfaceVoid.positions, triVerts: interfaceVoid.index })));
    if (body.status() !== "NoError" || rawPocket.status() !== "NoError") { throw new Error("A coroa e o volume do encaixe precisam ser sólidos fechados, sem bordas abertas."); }
    const pocket = cementMm > 0 ? keep(rawPocket.minkowskiSum(clearanceKernel(api, cementMm, keep))) : rawPocket;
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
  } catch (error_) {
    if (error_ instanceof Error && error_.message === "Not manifold") { throw new Error("A coroa e o volume do encaixe precisam ser sólidos fechados, sem bordas abertas.", { cause: error_ }); }
    throw error_;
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
