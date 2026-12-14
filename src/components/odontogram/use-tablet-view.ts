import { useRef } from "react";
import type { TouchEvent, MouseEvent } from "react";

type XY = { clientX: number; clientY: number };
type Sample = { x: number; y: number; span: number; count: number };
function sample(touches: ArrayLike<XY>): Sample | null {
  const a = touches[0];
  const b = touches[1];
  if (a === undefined || touches.length > 2) {
    return null;
  }
  return {
    x: a.clientX,
    y: a.clientY,
    span: b === undefined ? 0 : Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    count: touches.length,
  };
}
type TouchProps = {
  onTouchStart: (e: TouchEvent) => void;
  onTouchMove: (e: TouchEvent) => void;
  onTouchEnd: (e: TouchEvent) => void;
  onTouchCancel: () => void;
  onClickCapture: (e: MouseEvent) => void;
};
export function useTabletView(
  rotate: (dx: number, dy: number) => void,
  pinch: (ratio: number) => void,
  release?: () => void,
  cancel?: () => void,
): TouchProps {
  const prev = useRef<Sample | null>(null);
  const distance = useRef(0);
  const blockUntil = useRef(0);
  return {
    onTouchStart(e): void {
      if (!("tagName" in e.target) || e.target.tagName !== "CANVAS") {
        prev.current = null;
        return;
      }
      prev.current = sample(e.touches);
      if (e.touches.length === 1) {
        distance.current = 0;
        blockUntil.current = 0;
      } else {
        distance.current = Infinity;
      }
    },
    onTouchMove(e): void {
      const a = prev.current;
      const b = sample(e.touches);
      if (a === null) {
        return;
      }
      prev.current = b;
      if (b === null || b.count !== a.count) {
        return;
      }
      if (b.count === 2 && a.span > 0 && b.span > 0) {
        pinch(b.span / a.span);
      }
      if (b.count === 1) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        distance.current += Math.hypot(dx, dy);
        rotate(dx, dy);
      }
    },
    onTouchEnd(e): void {
      prev.current = sample(e.touches);
      if (e.touches.length === 0) { release?.(); }
      if (distance.current > 6) {
        blockUntil.current = performance.now() + 400;
      }
    },
    onTouchCancel(): void {
      cancel?.();
      prev.current = null;
      blockUntil.current = performance.now() + 400;
    },
    onClickCapture(e): void {
      if (performance.now() < blockUntil.current) {
        e.stopPropagation();
      }
    },
  };
}
