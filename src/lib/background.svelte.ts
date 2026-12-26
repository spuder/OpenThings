import type { CanvasStyle } from './backdrops/canvas';
import type { ShaderStyle } from './backdrops/shaders';

/** Animated background style, per device (not synced). 'none' is the plain background. */
export type BackgroundStyle = 'none' | 'aurora' | CanvasStyle | ShaderStyle;

export const BACKGROUNDS: [BackgroundStyle, string][] = [
  ['none', 'None'],
  ['aurora', 'Aurora'],
  ['particles', 'Particles'],
  ['waves', 'Waves'],
  ['silk', 'Silk'],
  ['contours', 'Contours'],
  ['caustics', 'Caustics'],
  ['pond', 'Pond'],
  ['fireflies', 'Fireflies'],
  ['constellations', 'Constellations'],
  ['starlings', 'Starlings'],
  ['wind', 'Wind'],
  ['meadow', 'Meadow'],
];

const KEY = 'openthings.background';

function load(): BackgroundStyle {
  try {
    const v = localStorage.getItem(KEY);
    if (BACKGROUNDS.some(([id]) => id === v)) return v as BackgroundStyle;
  } catch {
    /* ignore */
  }
  return 'waves';
}

class Background {
  style = $state<BackgroundStyle>(load());

  /** Set by the backdrop on screen, so it can react when a to-do is completed. */
  onComplete: ((id: string) => void) | null = null;

  set(style: BackgroundStyle) {
    this.style = style;
    try {
      localStorage.setItem(KEY, style);
    } catch {
      /* ignore */
    }
  }
}

export const background = new Background();
