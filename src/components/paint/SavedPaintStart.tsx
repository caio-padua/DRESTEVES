import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { NOT_PAINTED } from "@/lib/painted-arch";
import { useSavedPaint } from "./painted-mouth";

/** Starts the arch in the colours of the painted set already saved in the exam, so that set is reused instead of painting another; says so when the exam was never painted.
 * @param props Private access and what to do with the saved colours.
 * @returns A one-line notice.
 */
export function SavedPaintStart(props: { token: string; onColors: (gum: string, tooth: string) => void }): ReactNode {
  const { token, onColors } = props;
  const state = useSavedPaint(token);
  const applied = useRef<string | null>(null);
  const set = state.status === "ready" ? state.paint.set : null;
  useEffect((): void => {
    if (set === null || applied.current === token) { return; }
    applied.current = token;
    onColors(set.gumColor, set.toothColor);
  }, [set, token, onColors]);
  if (state.status === "none") {
    return <p role="alert" className="pax-well pax-stack mt-2 border-[#ffb454] p-2 text-sm" data-testid="paint-status" data-paint="none"><strong>{NOT_PAINTED}</strong> Toque em Pintar 7 fotos · {String(state.perExam)} créditos · saldo {String(state.balance)} · só começa com o seu toque</p>;
  }
  if (set === null) { return null; }
  return <p className="mt-2 text-sm" data-testid="paint-status" data-paint="saved"><span className="pax-well pax-mini">Cor · pintura salva do exame</span> {set.gum} · {set.tooth} · sem cobrança nova</p>;
}
