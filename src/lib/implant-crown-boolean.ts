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
    if (body.status() !== "NoError" || pocket.status() !== "NoError") { throw new Error("A coroa e o volume do encaixe precisam ser sólidos fechados, sem bordas abertas."); }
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
