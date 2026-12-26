/** Never aim below this, and don't go above it on battery. */
export const SLOW_FPS = 30;
const WINDOW_MS = 700;

/**
 * Picks which animation frames to draw: every one the display offers, or every 2nd, 3rd… when a
 * backdrop can't keep up or the device runs on battery. After a slowdown it tries the faster rate
 * again, waiting longer each time so it doesn't flip back and forth.
 */
export class Pacer {
  /** Draw every nth display frame. */
  divider = 1;
  onBattery = false;

  private count = 0;
  private last = 0;
  private start = 0;
  private frames = 0;
  private drawn = 0;
  private work = 0;
  /** Shortest display interval seen, in ms. */
  private native = Infinity;
  private good = 0;
  private wait = 3;

  /** Forget timing after a pause, so the gap isn't mistaken for a slow frame. */
  resume(now: number) {
    this.last = now;
    this.start = 0;
  }

  /** Call on every animation frame. Seconds to advance, or null to skip this one. */
  frame(now: number): number | null {
    if (!this.start) {
      this.start = now;
      this.frames = this.drawn = this.work = 0;
    }
    this.frames++;
    if (++this.count % this.divider) return null;
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    return dt;
  }

  /** Call after drawing, with the time it took in ms. */
  done(now: number, ms: number) {
    this.work += ms;
    this.drawn++;
    if (now - this.start < WINDOW_MS || this.frames < 2) return;
    const gap = (now - this.start) / (this.frames - 1);
    this.native = Math.min(this.native, gap);
    const most = Math.max(1, Math.floor((1000 / SLOW_FPS + 0.5) / this.native));
    const slow = this.work / this.drawn > this.native * this.divider * 0.6 || gap > this.native * 1.4;
    if (this.onBattery) {
      this.divider = most;
      this.good = 0;
    } else if (slow) {
      if (this.divider < most) {
        this.divider++;
        this.wait = Math.min(40, this.wait * 2);
      }
      this.good = 0;
    } else if (this.divider > 1 && ++this.good >= this.wait) {
      this.divider--;
      this.good = 0;
    }
    this.start = 0;
  }
}
