import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

export function HomeLayers({ children }: { children: ReactNode }): ReactNode {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = container.current;
    const panels = element?.querySelectorAll<HTMLElement>(".home-panel") ?? [];
    const updateBackdrop = (): void => {
      let scene = "consultorio";
      for (const panel of panels) {
        if (panel.getBoundingClientRect().top < window.innerHeight * 0.55) {
          scene = panel.id === "tecnica" || panel.id === "tecnologia" ? "digital" : "consultorio";
        }
      }
      const parent = element?.closest<HTMLElement>(".home-stage");
      if (parent !== null && parent !== undefined) {
        parent.dataset["scene"] = scene;
      }
    };
    const sizePanels = (): void => {
      for (const panel of panels) {
        const top = Math.min(84, window.innerHeight - panel.offsetHeight - 24);
        panel.style.setProperty("--panel-stick-top", `${top}px`);
      }
    };
    const resize = new ResizeObserver(sizePanels);
    for (const panel of panels) { resize.observe(panel); }
    window.addEventListener("resize", sizePanels);
    window.addEventListener("scroll", updateBackdrop, { passive: true });
    sizePanels();
    updateBackdrop();
    return () => {
      resize.disconnect();
      window.removeEventListener("resize", sizePanels);
      window.removeEventListener("scroll", updateBackdrop);
    };
  }, []);

  return <div ref={container} className="relative z-10 home-layers">{children}</div>;
}