import { lazy, Suspense } from "react";
import type { ReactNode } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { shadeImage } from "@/lib/shade-images";

const ToothScene = lazy(() => import("@/components/ToothScene"));
type Props = { variant: "feminino" | "masculino"; shade: string; condition?: string };

export function SmileModel({ variant, shade, condition }: Props): ReactNode {
  const kind = variant === "feminino" ? "smile-f" : "smile-m";
  const src = shadeImage(kind, condition === undefined ? `natural-${shade}` : `natural-before-${condition}`);
  return (
    <div className="smile-frame overflow-hidden rounded-lg">
      <img src={src} alt={condition === undefined ? `Sorriso ${variant} · resultado ilustrativo na cor ${shade}` : `Sorriso ${variant} · antes ilustrativo: ${condition}`} className="aspect-[8/5] w-full object-cover" />
    </div>
  );
}

export function ToothModel({ shade }: { shade: string }): ReactNode {
  return (
    <div className="tooth-stage" role="img" aria-label={`Incisivo tridimensional sólido na cor ${shade}, girando lentamente para mostrar frente, laterais e verso`}>
      <ClientOnly fallback={<span className="text-xs text-muted-foreground">Preparando dente…</span>}><Suspense fallback={<span className="text-xs text-muted-foreground">Preparando dente…</span>}><ToothScene shade={shade} /></Suspense></ClientOnly>
    </div>
  );
}
