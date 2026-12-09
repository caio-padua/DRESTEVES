import { lazy, Suspense } from "react";
import type { ReactNode } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { shadeImage } from "@/lib/shade-images";

const ToothScene = lazy(() => import("@/components/ToothScene"));
type Props = { variant: "feminino" | "masculino"; shade: string; condition: string };

export function SmileModel({ variant, shade, condition }: Props): ReactNode {
  const src = shadeImage(variant === "feminino" ? "smile-f" : "smile-m", shade);
  return (
    <div className="grid gap-4">
      <div><p className="mb-2 text-xs font-semibold text-muted-foreground">Antes · sem lentes</p><div className="smile-frame overflow-hidden rounded-lg"><img src={shadeImage(variant === "feminino" ? "smile-f" : "smile-m", `before-${condition}`)} alt={`Sorriso ${variant} antes, com alterações dentais (simulação ilustrativa)`} className="aspect-[16/9] w-full object-cover" /></div></div>
      <div><p className="mb-2 text-xs font-semibold text-primary">Depois · simulação com lentes {shade}</p><div className="smile-frame overflow-hidden rounded-lg"><img src={src} alt={`Sorriso ${variant} com facetas na cor ${shade} (imagem ilustrativa)`} className="aspect-[16/9] w-full object-cover" /></div></div>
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
