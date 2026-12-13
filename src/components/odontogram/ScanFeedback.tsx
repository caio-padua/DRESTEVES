import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";

export type SeatFeedback = { tooth: number; at: number };
// Visual offset in local millimetres; never applied to geometry used by export.
export function SeatPulse({
  feedback,
  direction,
  children,
}: {
  feedback?: SeatFeedback | undefined;
  direction: number;
  children: ReactNode;
}): ReactNode {
  const ref = useRef<Group>(null);
  const invalidate = useThree((s): ((frames?: number) => void) => s.invalidate);
  const started = useRef<{ event: SeatFeedback; time: number } | null>(null);
  useEffect((): void => {
    invalidate();
  }, [feedback, invalidate]);
  useFrame((): void => {
    if (ref.current === null) {
      return;
    }
    const now = performance.now();
    if (feedback !== undefined && started.current?.event !== feedback && now - feedback.at < 1500) {
      started.current = { event: feedback, time: now };
    }
    const t =
      feedback === undefined || started.current?.event !== feedback
        ? 1
        : Math.min(1, (now - started.current.time) / 180);
    ref.current.position.z =
      t >= 1 ? 0 : direction * 0.42 * Math.cos(t * 2 * Math.PI) * (1 - t) ** 2;
    if (t < 1) {
      invalidate();
    }
  });
  return <group ref={ref}>{children}</group>;
}
