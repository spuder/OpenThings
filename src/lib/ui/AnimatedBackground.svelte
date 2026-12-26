<script lang="ts">
  // Runs the chosen animated backdrop (src/lib/backdrops). Colors come from theme tokens.
  import { background, type BackgroundStyle } from '../background.svelte';
  import { canvasBackdrops, type CanvasStyle } from '../backdrops/canvas';
  import { Pacer } from '../backdrops/pacer';
  import { SHADER_SCALE, shaderBackdrop, type ShaderStyle } from '../backdrops/shaders';
  import { AWAY, type Backdrop, type Palette, type Point, type RGB } from '../backdrops/types';

  let { style }: { style: Exclude<BackgroundStyle, 'none'> } = $props();
  let canvas = $state<HTMLCanvasElement>();
  /** WebGL2 is missing or the shader failed: show Waves in place of a shader backdrop. */
  let noShaders = $state(false);
  /** Bumped when a lost WebGL context comes back, to rebuild on a new canvas. */
  let restored = $state(0);

  const isShader = (s: BackgroundStyle): s is ShaderStyle => s === 'silk' || s === 'contours' || s === 'caustics';
  const shown = $derived(noShaders && isShader(style) ? 'waves' : style);

  // Animate only while the window is visible and focused. Desktop shells (WebKitGTK on Linux) keep
  // document.hidden false and fire rAF at vblank rate when the window is on another workspace or
  // covered, so visibility alone never stops the loop. Unfocused, the backdrop holds still.
  const isLive = () => !document.hidden && document.hasFocus();
  let live = $state(isLive());
  $effect(() => {
    const update = () => (live = isLive());
    addEventListener('focus', update);
    addEventListener('blur', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      removeEventListener('focus', update);
      removeEventListener('blur', update);
      document.removeEventListener('visibilitychange', update);
    };
  });

  const MAX_DPR = 1.5;

  /** Theme tokens can be any CSS color; let a 1 px canvas resolve them. */
  function readPalette(): Palette {
    const probe = document.createElement('canvas');
    probe.width = probe.height = 1;
    const g = probe.getContext('2d', { willReadFrequently: true })!;
    const css = getComputedStyle(document.documentElement);
    const rgb = (token: string): RGB => {
      g.clearRect(0, 0, 1, 1);
      g.fillStyle = '#888888';
      g.fillStyle = css.getPropertyValue(token).trim();
      g.fillRect(0, 0, 1, 1);
      const d = g.getImageData(0, 0, 1, 1).data;
      return [d[0]! / 255, d[1]! / 255, d[2]! / 255];
    };
    const hex = (c: RGB) => '#' + c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
    const accent = rgb('--accent');
    // Omarchy themes use one blue for both tokens; the second color must differ or backdrops look flat.
    const second = rgb('--evening');
    const evening = second.every((v, i) => Math.abs(v - accent[i]!) < 0.03) ? rgb('--matrix') : second;
    const star = rgb('--star');
    const orange = rgb('--habits');
    const bg = rgb('--bg');
    return {
      accent: hex(accent),
      evening: hex(evening),
      star: hex(star),
      orange: hex(orange),
      green: hex(rgb('--logbook')),
      text: hex(rgb('--text')),
      text2: hex(rgb('--text-2')),
      rgb: { accent, evening, star, orange },
      dark: 0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2] < 0.5,
    };
  }

  $effect(() => {
    if (shown === 'aurora' || !canvas) return;
    const kind: CanvasStyle | ShaderStyle = shown;
    const cv = canvas;
    const gl = isShader(kind) ? cv.getContext('webgl2', { antialias: false, powerPreference: 'low-power' }) : null;
    const g = isShader(kind) ? null : cv.getContext('2d');
    if (isShader(kind) && !gl) {
      noShaders = true;
      return;
    }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const pacer = new Pacer();
    const pointer: Point = { ...AWAY };
    let colors = readPalette();
    let backdrop: Backdrop | null = null;
    let w = 0;
    let h = 0;
    let raf = 0;
    /** Seconds of animation shown. It stops while paused, so nothing jumps on return. */
    let t = 20;

    const draw = (dt: number) => {
      if (g) {
        g.globalAlpha = 1;
        g.clearRect(0, 0, w, h);
      }
      backdrop?.draw(t, dt, pointer, colors);
    };
    const resize = () => {
      const scale = gl ? SHADER_SCALE : Math.min(devicePixelRatio || 1, MAX_DPR);
      w = innerWidth;
      h = innerHeight;
      cv.width = Math.max(1, Math.round(w * scale));
      cv.height = Math.max(1, Math.round(h * scale));
      g?.setTransform(scale, 0, 0, scale, 0, 0);
      if (g && !isShader(kind)) backdrop = canvasBackdrops[kind](g, w, h, t);
      draw(0);
    };
    if (gl && isShader(kind)) {
      backdrop = shaderBackdrop(gl, kind);
      if (!backdrop && !gl.isContextLost()) {
        noShaders = true;
        return;
      }
    }

    const loop = (now: number) => {
      raf = 0;
      if (reduce.matches || !isLive()) return;
      raf = requestAnimationFrame(loop);
      const dt = pacer.frame(now);
      if (dt === null) return;
      t += dt;
      const began = performance.now();
      draw(dt);
      pacer.done(now, performance.now() - began);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      pacer.resume(performance.now());
      raf = requestAnimationFrame(loop);
    };
    const recolor = () => {
      colors = readPalette();
      draw(0);
    };
    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    };
    const onLeave = () => Object.assign(pointer, AWAY);

    const onComplete = (id: string) => {
      if (reduce.matches) return;
      const box = document.querySelector(`[data-id="${CSS.escape(id)}"] [role="checkbox"]`)?.getBoundingClientRect();
      if (box) backdrop?.pulse(box.x + box.width / 2, box.y + box.height / 2, t);
      else backdrop?.pulse(w / 2, h / 2, t);
    };
    background.onComplete = onComplete;

    // Chromium only; elsewhere the pacer goes by speed alone.
    interface Battery extends EventTarget {
      charging: boolean;
    }
    let battery: Battery | undefined;
    let ended = false;
    const onPower = () => (pacer.onBattery = !!battery && !battery.charging);
    void (navigator as { getBattery?: () => Promise<Battery> }).getBattery?.().then(
      (b) => {
        if (ended) return;
        battery = b;
        onPower();
        b.addEventListener('chargingchange', onPower);
      },
      () => {},
    );

    const onLost = (e: Event) => {
      e.preventDefault(); // allows a restore
      cancelAnimationFrame(raf);
    };
    const onRestored = () => restored++;

    resize();
    start();
    cv.addEventListener('webglcontextlost', onLost);
    cv.addEventListener('webglcontextrestored', onRestored);
    addEventListener('resize', resize);
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerup', onLeave);
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', start);
    addEventListener('focus', start);
    addEventListener('blur', start);
    reduce.addEventListener('change', start);
    dark.addEventListener('change', recolor);
    const mo = new MutationObserver(recolor);
    mo.observe(document.documentElement, { attributes: true });

    return () => {
      ended = true;
      cancelAnimationFrame(raf);
      if (background.onComplete === onComplete) background.onComplete = null;
      battery?.removeEventListener('chargingchange', onPower);
      cv.removeEventListener('webglcontextlost', onLost);
      cv.removeEventListener('webglcontextrestored', onRestored);
      removeEventListener('resize', resize);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onLeave);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', start);
      removeEventListener('focus', start);
      removeEventListener('blur', start);
      reduce.removeEventListener('change', start);
      dark.removeEventListener('change', recolor);
      mo.disconnect();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    };
  });
</script>

{#if shown === 'aurora'}
  <div class="aurora" class:paused={!live} aria-hidden="true"><i></i><i></i><i></i></div>
{:else}
  <!-- A canvas keeps its first context type for life, so each backdrop gets a new one. -->
  {#key `${shown}:${restored}`}
    <canvas bind:this={canvas} aria-hidden="true"></canvas>
  {/key}
{/if}

<style>
  canvas,
  .aurora {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 0;
  }
  .aurora {
    overflow: hidden;
  }
  .aurora i {
    position: absolute;
    width: 55vmax;
    height: 55vmax;
    border-radius: 50%;
    background: radial-gradient(circle, var(--accent) 0%, transparent 65%);
    opacity: 0.16;
    filter: blur(40px);
    will-change: transform;
    animation: drift 26s ease-in-out infinite alternate;
  }
  .aurora i:nth-child(1) {
    top: -20vmax;
    left: -10vmax;
  }
  .aurora i:nth-child(2) {
    bottom: -25vmax;
    right: -15vmax;
    background: radial-gradient(circle, var(--evening, var(--accent)) 0%, transparent 65%);
    animation-duration: 34s;
    animation-delay: -9s;
  }
  .aurora i:nth-child(3) {
    top: 30%;
    left: 40%;
    background: radial-gradient(circle, var(--habits, var(--accent)) 0%, transparent 65%);
    opacity: 0.1;
    animation-duration: 42s;
    animation-delay: -18s;
  }
  @keyframes drift {
    to {
      transform: translate3d(18vmax, 12vmax, 0) scale(1.2);
    }
  }
  .aurora.paused i {
    animation-play-state: paused;
  }
  @media (prefers-reduced-motion: reduce) {
    .aurora i {
      animation: none;
    }
  }
</style>
