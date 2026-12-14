type Scheduler = {
  now: () => number;
  request: (callback: (time: number) => void) => number;
  cancel: (id: number) => void;
};
export type ViewerInertia = {
  move: (dx: number, dy: number) => void;
  release: () => void;
  stop: () => void;
};

/**
 * Short, bounded coast in pointer pixels; never schedules frames while idle.
 * @param rotate - Applies a movement without recording another velocity sample.
 * @param scheduler - Frame scheduler and monotonic clock.
 * @returns Independent movement, release and immediate stop controls.
 */
export function createViewerInertia(rotate: (dx: number, dy: number) => void, scheduler: Scheduler): ViewerInertia {
  let frame: number | null = null;
  let sampleTime = scheduler.now();
  let vx = 0;
  let vy = 0;
  function stop(): void {
    if (frame !== null) { scheduler.cancel(frame); }
    frame = null;
    vx = 0;
    vy = 0;
    sampleTime = scheduler.now();
  }
  function move(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) { return; }
    const now = scheduler.now();
    const dt = Math.max(8, Math.min(50, now - sampleTime));
    vx = Math.max(-0.3, Math.min(0.3, dx / dt));
    vy = Math.max(-0.3, Math.min(0.3, dy / dt));
    sampleTime = now;
    rotate(dx, dy);
  }
  function release(): void {
    if (frame !== null || Math.hypot(vx, vy) < 0.015) { return; }
    const start = scheduler.now();
    let previous = 0;
    const x = vx;
    const y = vy;
    function tick(time: number): void {
      const elapsed = Math.min(180, Math.max(0, time - start));
      const distance = 50 * (Math.exp(-previous / 50) - Math.exp(-elapsed / 50));
      rotate(x * distance, y * distance);
      previous = elapsed;
      if (elapsed >= 180) { stop(); return; }
      frame = scheduler.request(tick);
    }
    frame = scheduler.request(tick);
  }
  return { move, release, stop };
}