type Pointer = { url: string };

const files: Record<string, Pointer> = import.meta.glob<Pointer>("@/assets/shades/*.asset.json", { eager: true, import: "default" });

export function shadeImage(kind: "smile-f" | "smile-m" | "tooth-front" | "tooth-back" | "shade-crown", code: string): string {
  const key = Object.keys(files).find((path) => path.endsWith(`/${kind}-${code.toLowerCase()}.webp.asset.json`));
  return key === undefined ? "" : (files[key]?.url ?? "");
}
