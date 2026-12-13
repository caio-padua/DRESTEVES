import { describe, expect, it } from "vitest";
import { createActivity } from "@/components/odontogram/processing-activity";
import { terminalArt } from "@/components/odontogram/DecoyTerminal";
import { compileScan } from "@/lib/arch-compiler";

describe("Progresso dos três painéis", (): void => {
  it("tem 40 linhas de arte independentes do trabalho", (): void => {
    const banks = Object.values(terminalArt);
    expect(banks.map((bank): number => bank.length)).toEqual([10, 10, 10, 10]);
    expect(new Set(banks.flat()).size).toBe(40);
    expect(banks.flat().join(" ")).not.toMatch(/\b(?:ia|ai|fdi|gemini|gengiva|camadas)\b/iu);
  });
  it("agrega trabalho simultâneo, ignora mensagens tardias e desaparece ao terminar", (): void => {
    const queue = createActivity();
    let events = 0;
    const unsubscribe = queue.subscribe((): void => {
      events += 1;
    });
    const a = queue.begin("split", 6);
    const b = queue.begin("lens", 2);
    a(4);
    expect(queue.read()?.percent).toBe(50);
    b(1);
    expect(queue.read()).toEqual({ group: "lens", percent: 62 });
    b();
    expect(queue.read()?.percent).toBe(75);
    b(2);
    b();
    a(1);
    expect(queue.read()?.percent).toBe(75);
    a();
    expect(queue.read()).toBeNull();
    unsubscribe();
    const previous = events;
    const next = queue.begin("paint", 4);
    expect(queue.read()?.percent).toBe(0);
    next(4);
    expect(queue.read()).toBeNull();
    next();
    expect(events).toBe(previous);
  });
  it("mede fases concluídas pelo compilador mesmo em uma entrada sem coroas", (): void => {
    const completed: Array<number> = [];
    compileScan(
      { positions: new Float32Array(0), normals: new Float32Array(0), jaw: "upper", gumLine: 0 },
      (n): void => {
        completed.push(n);
      },
    );
    expect(completed).toEqual([1, 2, 3, 4, 5]);
  });
});
