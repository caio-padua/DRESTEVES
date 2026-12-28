import type { ReactNode } from "react";

type Props = {
  /** Teeth with work in the plan. */
  teeth: number;
  /** Quote value already formatted, or what is missing to have one. */
  value: string;
  valueNote?: string;
  /** Files ready to download or send. */
  files: number;
  filesNote?: string;
  /** The one next step of the screen: a button or a link. */
  next: ReactNode;
};

/** Fixed footer every clinical screen ends on: what is in the plan, what it is worth, what is ready and the next step.
 * @param props Four results of the screen.
 * @returns Sticky result bar.
 */
export function ResultBar(props: Props): ReactNode {
  const { teeth, value, valueNote, files, filesNote, next } = props;
  return (
    <footer aria-label="Resultado desta tela" className="sticky bottom-0 z-20 -mx-4 border-t border-primary/40 bg-(--pax-navy-deep) px-4 py-3 sm:-mx-6 sm:px-6">
      <dl className="mx-auto grid max-w-[1500px] grid-cols-2 items-center gap-x-4 gap-y-2 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
        <div className="min-w-0"><dt className="pax-label">Dentes no plano</dt><dd className="pax-num text-xl" data-testid="result-teeth">{teeth}</dd></div>
        <div className="min-w-0"><dt className="pax-label">Orçamento</dt><dd className="pax-num truncate text-xl" data-testid="result-value">{value}</dd>{valueNote === undefined ? null : <dd className="pax-hint">{valueNote}</dd>}</div>
        <div className="min-w-0"><dt className="pax-label">Arquivos prontos</dt><dd className="pax-num text-xl" data-testid="result-files">{files}</dd>{filesNote === undefined ? null : <dd className="pax-hint">{filesNote}</dd>}</div>
        <div className="min-w-0 justify-self-end"><dt className="sr-only">Próximo passo</dt><dd>{next}</dd></div>
      </dl>
    </footer>
  );
}
