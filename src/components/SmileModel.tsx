import type { ReactNode } from "react";
import { shadeImage } from "@/lib/shade-images";

type Props = { variant: "feminino" | "masculino"; shade: string };

export function SmileModel({ variant, shade }: Props): ReactNode {
  const src = shadeImage(variant === "feminino" ? "smile-f" : "smile-m", shade);
  return (
    <div className="smile-frame overflow-hidden rounded-lg">
      <img src={src} alt={`Sorriso ${variant} com facetas na cor ${shade} (imagem ilustrativa)`} className="aspect-[16/9] w-full object-cover" />
    </div>
  );
}

export function ToothModel({ shade }: { shade: string }): ReactNode {
  return (
    <div className="tooth-stage" role="img" aria-label={`Incisivo central na cor ${shade}, girando para mostrar a frente e o verso`}>
      <div className="tooth-spinner">
        <img src={shadeImage("tooth-front", shade)} alt="" className="tooth-face" />
        <img src={shadeImage("tooth-back", shade)} alt="" className="tooth-face tooth-face-back" />
      </div>
    </div>
  );
}
