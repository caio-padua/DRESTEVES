import { useMemo } from "react";
import type { ReactNode } from "react";
import { originLabels, resolveReading, sensors } from "@/lib/oral-scan-capture";
import type { CapturePacket, Origin, Reading, Sensor } from "@/lib/oral-scan-capture";

type Point = [number, number, number];
type Props = { tooth: number; packet: CapturePacket; positions: Float32Array; onHover: ((label: string | null) => void) | undefined };
type Dot = { sensor: Sensor; origin: Origin; point: Point; placed: boolean; color: string; label: string };

function centre(positions: Float32Array): Point {
  const sum: Point = [0, 0, 0];
  const count = Math.max(1, positions.length / 3);
  for (let i = 0; i + 2 < positions.length; i += 3) { sum[0] += positions[i] ?? 0; sum[1] += positions[i + 1] ?? 0; sum[2] += positions[i + 2] ?? 0; }
  return [sum[0] / count, sum[1] / count, sum[2] / count];
}

/** Shows the device readings of one scanned tooth: one dot per sensor, at the reading's own position when the capture
 * is already in the arch frame, otherwise side by side at the crown centre. Solid = measured, faint = estimated.
 * @param props Tooth, capture, crown surface and hover callback.
 * @returns The 3D dots, or nothing when the tooth has no accepted reading.
 */
export function CaptureMark(props: Props): ReactNode {
  const dots = useMemo((): Array<Dot> => {
    const middle = centre(props.positions);
    const best = new Map<Sensor, { reading: Reading; origin: Origin }>();
    for (const reading of props.packet.readings) {
      if (reading.tooth !== props.tooth) { continue; }
      const origin = resolveReading(reading, props.packet).origin;
      if (origin === "unmeasured") { continue; }
      const current = best.get(reading.sensor);
      if (current === undefined || (origin === "measured" && current.origin !== "measured")) { best.set(reading.sensor, { reading, origin }); }
    }
    return sensors.flatMap((info, i): Array<Dot> => {
      const found = best.get(info.id);
      if (found === undefined) { return []; }
      const placed = props.packet.frame === "arch" && found.reading.position !== null;
      const point: Point = placed && found.reading.position !== null ? found.reading.position : [middle[0] + (i - 1.5) * 1.1, middle[1], middle[2]];
      const value = found.reading.value === null ? "" : ` · ${String(found.reading.value)} ${found.reading.unit}`.trimEnd();
      return [{ sensor: info.id, origin: found.origin, point, placed, color: info.color, label: `${String(props.tooth)} · ${info.label} · ${originLabels[found.origin]}${value}${placed ? "" : " · posição pelo dente"}` }];
    });
  }, [props.packet, props.positions, props.tooth]);
  return <group name={`leituras-${String(props.tooth)}`}>
    {dots.map((dot): ReactNode => {
      const over = (e: { stopPropagation: () => void }): void => { e.stopPropagation(); props.onHover?.(dot.label); };
      return <mesh key={dot.sensor} name={dot.label} position={dot.point} renderOrder={5} onPointerOver={over} onPointerOut={(): void => props.onHover?.(null)} onClick={over}>
        <sphereGeometry args={[dot.origin === "measured" ? 0.5 : 0.42, 12, 10]} />
        <meshBasicMaterial color={dot.color} depthTest={false} transparent opacity={dot.origin === "measured" ? 1 : 0.55} />
      </mesh>;
    })}
  </group>;
}
