import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { pieces, available } from "./piece-state";
import type { Piece } from "./piece-state";

export function PiecePicker({
  value,
  present,
  onChange,
}: {
  value: Piece;
  present: boolean;
  onChange: (piece: Piece) => void;
}): ReactNode {
  const rail = useRef<HTMLDivElement>(null);
  useEffect((): void => {
    const strip = rail.current;
    const button = strip?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if (strip && button) {
      strip.scrollLeft = button.offsetLeft - (strip.clientWidth - button.clientWidth) / 2;
    }
  }, [value]);
  const move = (step: number): void => {
    const valid = pieces.filter(([piece]): boolean => available(piece, present));
    const at = valid.findIndex(([piece]): boolean => piece === value);
    const next = valid[(at + step + valid.length) % valid.length];
    if (next) {
      onChange(next[0]);
    }
  };
  return (
    <div className="my-2 flex min-w-0 items-center gap-1" role="group" aria-label="Peça em vista">
      <button
        type="button"
        aria-label="Peça anterior"
        className="pax-key pax-mini"
        onClick={(): void => {
          move(-1);
        }}
      >
        <ChevronLeft size={15} />
      </button>
      <div ref={rail} className="relative flex min-w-0 flex-1 snap-x gap-1 overflow-x-auto py-1">
        {pieces.map(([piece, label]): ReactNode => (
          <button
            key={piece}
            type="button"
            disabled={!available(piece, present)}
            aria-pressed={value === piece}
            className={
              (value === piece ? "pax-well" : "pax-key") +
              " pax-mini shrink-0 snap-center whitespace-nowrap"
            }
            onClick={(): void => {
              onChange(piece);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-label="Próxima peça"
        className="pax-key pax-mini"
        onClick={(): void => {
          move(1);
        }}
      >
        <ChevronRight size={15} />
      </button>
    </div>
  );
}
