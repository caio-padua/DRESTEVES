import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import type { ToothKind } from "@/lib/odontogram";

export type ToothSize = { width: number; depth: number; crown: number; root: number };

export function toothSize(kind: ToothKind, upper: boolean): ToothSize {
  if (kind === "incisivo-central") { return upper ? { width: 0.86, depth: 0.7, crown: 1.05, root: 1.3 } : { width: 0.52, depth: 0.6, crown: 0.9, root: 1.25 }; }
  if (kind === "incisivo-lateral") { return upper ? { width: 0.66, depth: 0.62, crown: 0.92, root: 1.3 } : { width: 0.58, depth: 0.62, crown: 0.92, root: 1.35 }; }
  if (kind === "canino") { return { width: upper ? 0.76 : 0.68, depth: 0.8, crown: 1.0, root: 1.7 }; }
  if (kind === "pre-molar") { return { width: 0.7, depth: upper ? 0.9 : 0.8, crown: 0.82, root: 1.4 }; }
  return { width: upper ? 1.0 : 1.08, depth: upper ? 1.08 : 1.0, crown: 0.74, root: 1.3 };
}

const enamel = new Color("#f6f1e4");
const cervical = new Color("#eadcbc");
const cementum = new Color("#d9c08e");

// Dente paramétrico: colo em y=0, coroa para +y, raiz para −y.
export function buildToothGeometry(kind: ToothKind, upper: boolean): BufferGeometry {
  const size = toothSize(kind, upper);
  const rows = 72;
  const sides = 48;
  const total = size.root + size.crown;
  const posterior = kind === "pre-molar" || kind === "molar";
  const roots = kind === "molar" ? (upper ? 3 : 2) : 1;
  const vertices: Array<number> = [];
  const colors: Array<number> = [];
  const indices: Array<number> = [];
  const color = new Color();
  for (let row = 0; row <= rows; row += 1) {
    const s = row / rows;
    const y = -size.root + s * total;
    const inCrown = y >= 0;
    const c = inCrown ? y / size.crown : 0;
    const r = inCrown ? 0 : -y / size.root;
    let wx: number;
    let wz: number;
    if (inCrown) {
      const bulge = Math.sin(Math.min(1, c * 1.6) * Math.PI / 2);
      wx = size.width / 2 * (0.72 + 0.28 * bulge);
      wz = size.depth / 2 * (0.8 + 0.2 * Math.sin(Math.min(1, c * 2.2) * Math.PI / 2));
      if (!posterior) {
        wz *= 1 - 0.78 * Math.pow(c, 1.6);
        if (kind === "canino") { wx *= 1 - 0.55 * Math.pow(c, 2.4); }
      }
      const close = posterior ? Math.max(0, (c - 0.86) / 0.14) : Math.max(0, (c - 0.95) / 0.05);
      const shrink = Math.sqrt(Math.max(0, 1 - close * close));
      wx *= Math.max(0.02, shrink);
      wz *= Math.max(0.02, shrink);
    } else {
      const taper = Math.pow(1 - r, 0.55);
      wx = size.width / 2 * 0.72 * Math.max(0.06, taper);
      wz = size.depth / 2 * 0.8 * Math.max(0.06, taper * (1 - 0.15 * r));
    }
    for (let side = 0; side <= sides; side += 1) {
      const a = side / sides * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const exponent = posterior ? 0.7 : 0.9;
      const px = Math.sign(cos) * Math.pow(Math.abs(cos), exponent) * wx;
      let pz = Math.sign(sin) * Math.pow(Math.abs(sin), exponent) * wz;
      let py = y;
      let px2 = px;
      if (!inCrown && roots > 1 && r > 0.25) {
        const split = (r - 0.25) / 0.75;
        px2 = px * (1 - 0.55 * split * Math.pow(Math.abs(sin), 2)) + Math.sign(cos) * split * size.width * 0.18;
        if (roots === 3) { pz -= split * size.depth * 0.08 * (1 - Math.abs(cos)); }
      }
      if (inCrown && posterior && c > 0.8) {
        const cusps = kind === "molar" ? 2 : 1;
        py += 0.07 * Math.cos(a * 2 * cusps) * (c - 0.8) / 0.2;
        py -= 0.1 * Math.max(0, (c - 0.9) / 0.1);
      }
      if (inCrown && kind === "incisivo-central" && c > 0.9) { py += 0.015 * Math.cos(px * 22); }
      // labial convexity
      if (inCrown && sin > 0) { pz += 0.04 * sin * Math.sin(c * Math.PI); }
      vertices.push(px2, py, pz);
      if (inCrown) { color.copy(cervical).lerp(enamel, Math.min(1, c * 3)); } else { color.copy(cervical).lerp(cementum, Math.min(1, r * 2)); }
      colors.push(color.r, color.g, color.b);
      if (row < rows && side < sides) {
        const i = row * (sides + 1) + side;
        const j = i + sides + 1;
        indices.push(i, j, i + 1, i + 1, j, j + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
