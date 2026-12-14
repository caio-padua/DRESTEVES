import { useEffect, useRef } from "react";
import { createViewerInertia } from "@/lib/viewer-inertia";
import type { ViewerInertia } from "@/lib/viewer-inertia";

export function useViewerInertia(rotate: (dx: number, dy: number) => void, reduced: boolean): ViewerInertia {
  const callback = useRef(rotate);
  const controller = useRef<ViewerInertia | null>(null);
  useEffect((): void => { callback.current = rotate; });
  function getController(): ViewerInertia {
    controller.current ??= createViewerInertia((dx, dy): void => { callback.current(dx, dy); }, {
      now: (): number => performance.now(),
      request: (tick): number => requestAnimationFrame(tick),
      cancel: (id): void => { cancelAnimationFrame(id); },
    });
    return controller.current;
  }
  useEffect((): (() => void) => {
    if (reduced) { controller.current?.stop(); }
    return (): void => { controller.current?.stop(); };
  }, [reduced]);
  return {
    move: (dx, dy): void => { getController().move(dx, dy); },
    release: (): void => { if (!reduced) { getController().release(); } },
    stop: (): void => { controller.current?.stop(); },
  };
}