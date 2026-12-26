import { describe, expect, it } from 'vitest';
import { Pacer } from './pacer';

/** Run a display at `hz` for `seconds`, each draw taking `ms`. Returns frames drawn in the last second. */
function run(p: Pacer, hz: number, seconds: number, ms: number, from = 1000) {
  let drawn = 0;
  const total = Math.round(hz * seconds);
  for (let i = 0; i < total; i++) {
    const now = from + (i * 1000) / hz;
    if (p.frame(now) === null) continue;
    if (i >= total - hz) drawn++;
    p.done(now, ms);
  }
  return drawn;
}

describe('Pacer', () => {
  it('draws every frame the display offers when drawing is cheap', () => {
    expect(run(new Pacer(), 60, 5, 1)).toBe(60);
    expect(run(new Pacer(), 120, 5, 1)).toBe(120);
  });

  it('slows down when drawing is expensive, but not below 30 fps', () => {
    expect(run(new Pacer(), 60, 5, 15)).toBe(30);
    expect(run(new Pacer(), 120, 10, 200)).toBe(30);
  });

  it('keeps to 30 fps on battery', () => {
    const p = new Pacer();
    p.onBattery = true;
    expect(run(p, 120, 5, 1)).toBe(30);
  });

  it('speeds up again once drawing is cheap', () => {
    const p = new Pacer();
    run(p, 60, 3, 20);
    expect(p.divider).toBe(2);
    expect(run(p, 60, 30, 1, 10_000)).toBe(60);
  });

  it('reports elapsed time, never more than 50 ms, and ignores a pause', () => {
    const p = new Pacer();
    p.resume(1000);
    expect(p.frame(1016)).toBeCloseTo(0.016);
    expect(p.frame(9000)).toBe(0.05);
    p.resume(20_000);
    expect(p.frame(20_010)).toBeCloseTo(0.01);
  });
});
