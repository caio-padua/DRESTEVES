import { z } from "zod";

/** Version tag every Oral Scan capture file must carry. */
export const CAPTURE_CONTRACT = "pax-oralscan/1";

export const sensorSchema = z.enum(["white-light", "green-laser", "red-laser", "ultrasound"]);
export const originSchema = z.enum(["measured", "estimated", "unmeasured"]);
export type Sensor = z.infer<typeof sensorSchema>;
export type Origin = z.infer<typeof originSchema>;

/** Screen name, purpose and marker colour of one device sensor. */
export type SensorInfo = { id: Sensor; label: string; detail: string; color: string };

/** The four sensors listed in the device's parts list, in capture order. */
export const sensors: ReadonlyArray<SensorInfo> = [
  { id: "white-light", label: "Luz branca", detail: "3 câmeras · contorno da superfície", color: "#e7e5e4" },
  { id: "green-laser", label: "Laser verde", detail: "520 nm · textura da cervical", color: "#16a34a" },
  { id: "red-laser", label: "Laser vermelho", detail: "650 nm · superfície lisa da coroa", color: "#dc2626" },
  { id: "ultrasound", label: "Ultrassom", detail: "20 MHz · espessura e profundidade", color: "#2563eb" },
];

/** Screen wording of each origin. */
export const originLabels: Readonly<Record<Origin, string>> = { measured: "Medida", estimated: "Estimada", unmeasured: "Não medida" };

/** True for a permanent tooth number in FDI notation.
 * @param tooth Candidate number.
 * @returns Whether quadrant is 1 to 4 and position 1 to 8.
 */
export function isFdiTooth(tooth: number): boolean {
  const quadrant = Math.floor(tooth / 10);
  const position = tooth % 10;
  return Number.isInteger(tooth) && quadrant >= 1 && quadrant <= 4 && position >= 1 && position <= 8;
}

const vector = z.tuple([z.number(), z.number(), z.number()]);

const readingSchema = z.object({
  id: z.string().min(1).max(80),
  sensor: sensorSchema,
  origin: originSchema,
  tooth: z.number().refine(isFdiTooth, "Dente fora da notação FDI").nullable(),
  face: z.enum(["vestibular", "lingual", "oclusal", "cervical"]).nullable(),
  quantity: z.enum(["contour", "roughness", "reflectance", "thickness", "depth"]),
  value: z.number().nullable(),
  unit: z.string().max(12),
  uncertainty: z.number().nonnegative().nullable(),
  position: vector.nullable(),
  direction: vector.nullable(),
  at: z.number().nonnegative(),
});

export const packetSchema = z.object({
  contract: z.literal(CAPTURE_CONTRACT),
  device: z.object({ model: z.string().min(1).max(80), serial: z.string().max(80).nullable() }),
  capturedAt: z.string().min(10).max(40),
  simulated: z.boolean(),
  calibration: z.object({ id: z.string().min(1).max(80), date: z.string().min(10).max(40) }).nullable(),
  frame: z.enum(["arch", "device"]),
  readings: z.array(readingSchema).max(20_000),
});

export type Reading = z.infer<typeof readingSchema>;
export type CapturePacket = z.infer<typeof packetSchema>;
export type ParsedPacket = { packet: CapturePacket; errors: [] } | { packet: null; errors: Array<string> };

/** Reads a capture file and refuses anything outside the contract.
 * @param text File content.
 * @returns The packet, or the list of problems in plain words.
 */
export function parsePacket(text: string): ParsedPacket {
  try {
    const parsed = packetSchema.safeParse(JSON.parse(text));
    if (parsed.success) { return { packet: parsed.data, errors: [] }; }
    return { packet: null, errors: parsed.error.issues.slice(0, 8).map((issue): string => (issue.path.length === 0 ? "arquivo" : issue.path.join(".")) + " · " + issue.message) };
  } catch { return { packet: null, errors: ["O arquivo não é um JSON válido."] }; }
}

/** Origin the engine accepts for a reading, with the reason when it differs from the declared one. */
export type Resolved = { origin: Origin; reason: string | null };

/** Decides whether a reading may count as measured. A declared measurement needs a value, a calibration,
 * a position with direction and an uncertainty; without them it is kept only as an estimate.
 * @param reading One sensor reading.
 * @param packet The capture it came in.
 * @returns The accepted origin and why it was lowered, if it was.
 */
export function resolveReading(reading: Reading, packet: CapturePacket): Resolved {
  if (reading.origin === "unmeasured" || reading.value === null) { return { origin: "unmeasured", reason: reading.origin === "unmeasured" ? null : "Sem valor" }; }
  if (reading.origin === "estimated") { return { origin: "estimated", reason: null }; }
  if (packet.simulated) { return { origin: "estimated", reason: "Leitura simulada" }; }
  if (packet.calibration === null) { return { origin: "estimated", reason: "Sem calibração do aparelho" }; }
  if (reading.position === null || reading.direction === null) { return { origin: "estimated", reason: "Sem posição e direção" }; }
  if (reading.uncertainty === null) { return { origin: "estimated", reason: "Sem incerteza" }; }
  return { origin: "measured", reason: null };
}

const rank: Readonly<Record<Origin, number>> = { measured: 2, estimated: 1, unmeasured: 0 };

/** Best accepted origin per tooth and sensor, the readings of each tooth and the readings no tooth owns. */
export type Coverage = { byTooth: Map<number, Map<Sensor, Origin>>; readings: Map<number, Array<Reading>>; unplaced: Array<Reading>; totals: Record<Origin, number> };

/** Groups a capture by tooth. A tooth and sensor pair with no reading stays out of the map and reads as not measured.
 * @param packet Validated capture.
 * @returns Coverage by tooth and sensor.
 */
export function coverage(packet: CapturePacket): Coverage {
  const byTooth = new Map<number, Map<Sensor, Origin>>();
  const readings = new Map<number, Array<Reading>>();
  const unplaced: Array<Reading> = [];
  const totals: Record<Origin, number> = { measured: 0, estimated: 0, unmeasured: 0 };
  for (const reading of packet.readings) {
    const origin = resolveReading(reading, packet).origin;
    totals[origin] += 1;
    if (reading.tooth === null) { unplaced.push(reading); continue; }
    const row = byTooth.get(reading.tooth) ?? new Map<Sensor, Origin>();
    const current = row.get(reading.sensor);
    if (current === undefined || rank[origin] > rank[current]) { row.set(reading.sensor, origin); }
    byTooth.set(reading.tooth, row);
    readings.set(reading.tooth, [...(readings.get(reading.tooth) ?? []), reading]);
  }
  return { byTooth, readings, unplaced, totals };
}

/** Accepted origin of one sensor on one tooth.
 * @param cover Coverage of the capture.
 * @param tooth FDI number.
 * @param sensor Sensor id.
 * @returns The origin, not measured when nothing arrived.
 */
export function originOf(cover: Coverage, tooth: number, sensor: Sensor): Origin {
  return cover.byTooth.get(tooth)?.get(sensor) ?? "unmeasured";
}

/** Invented capture for trying the screen before the device exists. It is flagged as simulated, so nothing in it counts as measured.
 * @returns A capture inside the contract with ten teeth.
 */
export function simulatedPacket(): CapturePacket {
  const teeth = [16, 13, 12, 11, 21, 22, 23, 26, 36, 46];
  const readings: Array<Reading> = [];
  teeth.forEach((tooth, i): void => {
    const base = { tooth, position: null, direction: null, uncertainty: null };
    readings.push(
      { ...base, id: `luz-${String(tooth)}`, sensor: "white-light", origin: "measured", face: "vestibular", quantity: "contour", value: 1, unit: "", at: i * 400 },
      { ...base, id: `verde-${String(tooth)}`, sensor: "green-laser", origin: "measured", face: "cervical", quantity: "roughness", value: 0.8 + (i % 4) * 0.35, unit: "µm", at: i * 400 + 120 },
      { ...base, id: `vermelho-${String(tooth)}`, sensor: "red-laser", origin: "measured", face: "vestibular", quantity: "reflectance", value: 62 + (i % 5) * 4, unit: "%", at: i * 400 + 240 },
    );
    if (i % 2 === 0) { readings.push({ ...base, id: `us-${String(tooth)}`, sensor: "ultrasound", origin: "estimated", face: "vestibular", quantity: "thickness", value: 0.9 + (i % 3) * 0.3, unit: "mm", at: 6000 + i * 300 }); }
    else if (i % 3 === 0) { readings.push({ ...base, id: `us-${String(tooth)}`, sensor: "ultrasound", origin: "unmeasured", face: "vestibular", quantity: "thickness", value: null, unit: "mm", at: 6000 + i * 300 }); }
  });
  return { contract: CAPTURE_CONTRACT, device: { model: "PAX Oral Scan · simulado", serial: null }, capturedAt: "2026-12-26T00:00:00Z", simulated: true, calibration: null, frame: "device", readings };
}
