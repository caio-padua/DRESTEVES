import { useId } from "react";
import type { ReactNode } from "react";

// Raster-mask light engine copied from PAXMED's PaxterRasterGlow.tsx
// (snapshot 645ee2d1). Its sweep, spark and specular-breath keyframes live
// unchanged in styles.css; only tokens, sizing and the second-brand delay differ.
export function PaxmedRasterGlow({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}): ReactNode {
  const id = `pax-raster-${useId().replaceAll(/[^a-zA-Z0-9_-]/gu, "")}`;

  return (
    <span id={id} className={`pax-raster-glow ${className}`}>
      <style>{`#${id} { --pax-raster-mask: url("${src}"); }`}</style>
      <img src={src} alt={alt} draggable={false} />
      <span className="pax-raster-breath" aria-hidden="true" />
      <span className="pax-raster-spark" aria-hidden="true" />
      <span className="pax-raster-sweep" aria-hidden="true" />
    </span>
  );
}