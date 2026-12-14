import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useViewerInertia } from "@/components/odontogram/use-viewer-inertia";

afterEach(() => { vi.restoreAllMocks(); });
describe("inércia nos controles React", () => {
  it("mantém a inércia após atualizar o painel e cancela ao tocar", () => {
    let time = 0;
    let tick: FrameRequestCallback | null = null;
    vi.spyOn(performance, "now").mockImplementation(() => time);
    const request = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation((callback) => { tick = callback; return 1; });
    const cancel = vi.spyOn(globalThis, "cancelAnimationFrame").mockImplementation(() => { tick = null; });
    const rotate = vi.fn((_dx: number, _dy: number): void => {});
    const hook = renderHook(() => useViewerInertia(rotate, false));
    act(() => { hook.result.current.stop(); time = 16; hook.result.current.move(20, 0); });
    hook.rerender();
    act(() => { hook.result.current.release(); });
    expect(request).toHaveBeenCalledTimes(1);
    act(() => { time = 32; tick?.(time); });
    expect(rotate).toHaveBeenCalledTimes(2);
    act(() => { hook.result.current.stop(); });
    expect(cancel).toHaveBeenCalled();
    expect(tick).toBeNull();
  });
  it("não inicia inércia com movimento reduzido", () => {
    const request = vi.spyOn(globalThis, "requestAnimationFrame");
    const hook = renderHook(() => useViewerInertia((): void => {}, true));
    act(() => { hook.result.current.move(20, 0); hook.result.current.release(); });
    expect(request).not.toHaveBeenCalled();
  });
});