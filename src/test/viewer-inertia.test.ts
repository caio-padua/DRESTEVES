import { describe, expect, it } from "vitest";
import { createViewerInertia } from "@/lib/viewer-inertia";

type TestViewer = { controller: ReturnType<typeof createViewerInertia>; advance: (ms: number) => void; moves: Array<[number, number]>; pending: () => number };
function setup(): TestViewer {
  let time = 0;
  let id = 0;
  const frames = new Map<number, (time: number) => void>();
  const moves: Array<[number, number]> = [];
  const controller = createViewerInertia((dx, dy): void => { moves.push([dx, dy]); }, {
    now: (): number => time,
    request: (callback): number => { id += 1; frames.set(id, callback); return id; },
    cancel: (key): void => { frames.delete(key); },
  });
  return { controller, moves, pending: (): number => frames.size, advance: (ms): void => {
    time += ms;
    const callbacks = [...frames.values()]; frames.clear();
    for (const callback of callbacks) { callback(time); }
  } };
}

describe("inércia leve compartilhada pelos painéis", () => {
  it("segue o arraste imediatamente nos dois eixos", () => {
    const view = setup(); view.controller.move(40, -20);
    expect(view.moves).toEqual([[40, -20]]);
    expect(view.pending()).toBe(0);
  });
  it("desacelera e termina em 180 ms com pouco deslocamento adicional", () => {
    const view = setup(); view.controller.move(40, -20); view.controller.release();
    view.advance(30); const first = view.moves[1]?.[0] ?? 0;
    view.advance(30); const second = view.moves[2]?.[0] ?? 0;
    expect(first).toBeGreaterThan(second); expect(second).toBeGreaterThan(0);
    view.advance(120);
    expect(view.pending()).toBe(0);
    const extra = view.moves.slice(1).reduce((total, [dx]): number => total + dx, 0);
    expect(extra).toBeGreaterThan(0); expect(extra).toBeLessThan(15);
  });
  it("para imediatamente ao tocar novamente e não reaproveita a velocidade antiga", () => {
    const view = setup(); view.controller.move(20, 10); view.controller.release(); view.advance(16);
    view.controller.stop(); const count = view.moves.length;
    view.advance(200); view.controller.release();
    expect(view.moves).toHaveLength(count); expect(view.pending()).toBe(0);
  });
  it("não inicia giro quando houve apenas um toque, sem arraste", () => {
    const view = setup(); view.controller.stop(); view.controller.release();
    expect(view.pending()).toBe(0);
  });
  it("preserva a pequena inércia após um quadro demorado", () => {
    const view = setup(); view.advance(3000); view.controller.move(10, 0); view.controller.release();
    view.advance(16); expect(view.moves[1]?.[0]).toBeGreaterThan(0);
  });
  it("mantém os dois painéis independentes", () => {
    const arch = setup(); const tooth = setup(); arch.controller.move(30, 0); arch.controller.release();
    tooth.controller.move(-20, 0); tooth.controller.release(); arch.controller.stop();
    arch.advance(16); tooth.advance(16);
    expect(arch.moves).toHaveLength(1); expect(tooth.moves).toHaveLength(2);
  });
});