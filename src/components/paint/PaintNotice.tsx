import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { NOT_PAINTED } from "@/lib/painted-arch";
import { NO_VOTE, UNCERTAIN } from "./painted-mouth";
import type { PaintState } from "./painted-mouth";
import type { PaintNumbers } from "@/lib/paint-separation";

/** The painting's vote count per arch; null for an arch the exam does not have or that has no painting. */
export type NoticeMouth = { upper: { numbers: PaintNumbers | null } | null; lower: { numbers: PaintNumbers | null } | null };

const names = { upper: "Em cima", lower: "Embaixo" } as const;

/** Says where the arch's colour comes from: the saved painting with its vote numbers, or that the exam was never painted and what painting costs.
 * @param props Saved-paint state, the projected numbers, and, where the screen paints the band itself, the uncertain-band switch.
 * @returns The notice.
 */
export function PaintNotice(props: { state: PaintState; mouth: NoticeMouth | null; doubt?: boolean; onDoubt?: (next: boolean) => void }): ReactNode {
  const { state, mouth, doubt, onDoubt } = props;
  if (state.status === "loading") { return <p role="status" className="pax-hint" data-testid="paint-status">Procurando a pintura salva do exame…</p>; }
  if (state.status === "error") { return <p role="alert" className="pax-well pax-stack border-[#ffb454] p-2 text-sm" data-testid="paint-status">Não foi possível ler a pintura salva. Arcada sem cor · reabra o exame.</p>; }
  if (state.status === "none") {
    return (
      <div role="alert" className="pax-well pax-stack grid gap-2 border-[#ffb454] p-2 text-sm" data-testid="paint-status" data-paint="none">
        <p className="m-0 font-semibold">{NOT_PAINTED}</p>
        <p className="m-0">Arcada mostrada sem cor · colorir custa {String(state.perExam)} créditos · saldo {String(state.balance)} · só começa com o seu toque</p>
        <Link to="/clinica/odontograma" className="pax-key pax-primary justify-self-start">Pintar 7 fotos · {String(state.perExam)} créditos</Link>
      </div>
    );
  }
  const set = state.paint.set;
  return (
    <div className="grid gap-1 text-sm" data-testid="paint-status" data-paint="saved">
      <p className="m-0"><span className="pax-well pax-mini">Cor · pintura salva do exame</span> {set.gum} · {set.tooth} · {String(state.paint.views.length)} vistas · sem cobrança nova · saldo {String(state.balance)}</p>
      {mouth === null ? <p role="status" className="pax-hint m-0">Levando a pintura aos triângulos…</p> : (
        <ul className="m-0 grid list-none gap-0.5 p-0 text-xs" data-testid="paint-numbers">
          {(["upper", "lower"] as const).map((jaw) => {
            const n = mouth[jaw]?.numbers ?? null;
            return n === null ? null : <li key={jaw}>{names[jaw]} · {String(n.faces)} triângulos · {String(n.voted)} com voto · {String(n.unvoted)} sem voto · {String(n.filled)} coloridos pela vizinhança · {String(n.blank)} sem cor · ainda em discordância com a separação {String(n.uncertain)} ({n.uncertainMm2.toFixed(0)} mm²) em {String(n.doubtful.length)} dentes</li>;
          })}
        </ul>
      )}
      {onDoubt === undefined ? null : (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <button type="button" aria-pressed={doubt === true} className={doubt === true ? "pax-key pax-mini pax-primary" : "pax-key pax-mini"} onClick={(): void => { onDoubt(doubt !== true); }}>Faixa INCERTO</button>
        <span className="flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: UNCERTAIN }} />INCERTO · nenhuma dupla de fontes concorda na cervical</span>
        <span className="flex items-center gap-1.5"><span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: NO_VOTE }} />sem cor · a pintura não alcançou</span>
      </div>
      )}
    </div>
  );
}
