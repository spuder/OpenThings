export type RGB = [number, number, number];

/** Theme colors a backdrop may use, as #rrggbb, plus 0..1 components for shaders. */
export interface Palette {
  accent: string;
  evening: string;
  star: string;
  green: string;
  orange: string;
  text: string;
  text2: string;
  rgb: { accent: RGB; evening: RGB; star: RGB; orange: RGB };
  dark: boolean;
}

export interface Point {
  x: number;
  y: number;
}

/** A pointer position far outside the window: nothing reacts to it. */
export const AWAY: Point = { x: -1e4, y: -1e4 };

/**
 * One animated backdrop, sized for a window. `t` is seconds of animation time and `dt` seconds since
 * the last drawn frame. Motion must depend on `dt`, never on the number of frames: the frame rate
 * varies. `dt` is 0 for a still frame (reduced motion, theme change).
 */
export interface Backdrop {
  draw(t: number, dt: number, pointer: Point, colors: Palette): void;
  /** A to-do was completed at (x, y). */
  pulse(x: number, y: number, t: number): void;
}

export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));

export function smoothstep(a: number, b: number, x: number): number {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
}
