// Silhouette sampled from the original photographic incisive, including its root.
const outline: ReadonlyArray<ReadonlyArray<number>> = [[0.46, 0.5967], [0.11, 0.9], [0.07, 0.9367], [0.06, 0.95], [0.0567, 0.9533], [0.0567, 0.9567], [0.06, 0.95], [0.0667, 0.9433], [0.0733, 0.9367], [0.08, 0.9267], [0.09, 0.9167], [0.1, 0.9033], [0.1133, 0.89], [0.13, 0.8733], [0.15, 0.8567], [0.1667, 0.84], [0.1833, 0.8233], [0.19, 0.8167], [0.1933, 0.8167], [0.1933, 0.8167], [0.1967, 0.8167], [0.2, 0.81], [0.2067, 0.8], [0.2167, 0.7933], [0.2267, 0.7867], [0.2333, 0.7767], [0.2433, 0.77], [0.2533, 0.76], [0.27, 0.75], [0.2867, 0.7367], [0.2933, 0.7267], [0.3067, 0.7167], [0.3167, 0.7033], [0.33, 0.6933], [0.34, 0.6833], [0.3533, 0.67], [0.3667, 0.66], [0.3833, 0.6467], [0.4033, 0.63], [0.4267, 0.6067], [0.4533, 0.5833]];

type ToothSection = { left: number; right: number; depth: number };

export function toothSection(t: number): ToothSection {
  const position = Math.min(outline.length - 1, Math.max(0, t * (outline.length - 1)));
  const row = Math.floor(position);
  const blend = position - row;
  const sample = outline[row];
  const next = outline[Math.min(row + 1, outline.length - 1)];
  const left = (sample?.[0] ?? 0.49) * (1 - blend) + (next?.[0] ?? 0.49) * blend;
  const right = (sample?.[1] ?? 0.51) * (1 - blend) + (next?.[1] ?? 0.51) * blend;
  const cap = Math.min(1, Math.sin(Math.PI * t) * 18);
  return { left, right, depth: (t < 0.45 ? 0.19 : 0.14) * cap };
}
