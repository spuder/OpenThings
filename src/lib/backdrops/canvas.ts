// Backdrops drawn on a 2D canvas. Written for OpenThings; colors come from the theme.
import { AWAY, clamp, smoothstep, type Backdrop, type Palette, type Point } from './types';

export type CanvasStyle = 'particles' | 'waves' | 'pond' | 'fireflies' | 'constellations' | 'starlings' | 'wind' | 'meadow';

type G = CanvasRenderingContext2D;
/** Builds a backdrop for a w × h window. `t0` is the animation time of its first frame. */
type Make = (g: G, w: number, h: number, t0: number) => Backdrop;

const TAU = Math.PI * 2;
const rand = Math.random;

function dot(g: G, x: number, y: number, r: number) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}

const waves: Make = (g, w, h) => ({
  pulse() {},
  draw(t, _dt, _p, c) {
    g.fillStyle = c.accent;
    for (let layer = 0; layer < 4; layer++) {
      const base = h * (0.62 + layer * 0.1);
      const amp = 18 + layer * 8;
      const len = 380 + layer * 140;
      g.globalAlpha = 0.05 + layer * 0.025;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w + 12; x += 12) {
        g.lineTo(x, base + Math.sin(x / len + t * (0.35 + layer * 0.12) + layer) * amp + Math.sin(x / (len * 0.43) - t * 0.28) * amp * 0.35);
      }
      g.lineTo(w, h);
      g.fill();
    }
  },
});

/** Dots drift, link up when close, and are gently pushed away from the pointer. */
const particles: Make = (g, w, h) => {
  const dots = Array.from({ length: Math.min(90, Math.round((w * h) / 18000)) }, () => ({
    x: rand() * w,
    y: rand() * h,
    vx: (rand() - 0.5) * 7.5,
    vy: (rand() - 0.5) * 7.5,
    r: 1.2 + rand() * 1.8,
  }));
  return {
    pulse() {},
    draw(_t, dt, p, c) {
      g.fillStyle = g.strokeStyle = c.accent;
      g.globalAlpha = 0.35;
      const drag = Math.exp(-0.15 * dt);
      for (const d of dots) {
        const dx = d.x - p.x;
        const dy = d.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 140 && dist > 0) {
          d.vx += (dx / dist) * 27 * dt;
          d.vy += (dy / dist) * 27 * dt;
        }
        d.vx *= drag;
        d.vy *= drag;
        d.x = (d.x + d.vx * dt + w) % w;
        d.y = (d.y + d.vy * dt + h) % h;
        dot(g, d.x, d.y, d.r);
      }
      g.lineWidth = 1;
      dots.forEach((a, i) => {
        for (const b of dots.slice(i + 1)) {
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist > 120) continue;
          g.globalAlpha = 0.18 * (1 - dist / 120);
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
      });
    },
  };
};

/** Water: a height field on a coarse grid, stepped at a fixed 60 Hz and shaded by its slope. */
const pond: Make = (g, w, h) => {
  const cell = 5;
  const step = 1 / 60;
  const W = Math.ceil(w / cell) + 2;
  const H = Math.ceil(h / cell) + 2;
  const small = document.createElement('canvas');
  small.width = W;
  small.height = H;
  const sg = small.getContext('2d')!;
  const image = sg.createImageData(W, H);
  let now = new Float32Array(W * H);
  let before = new Float32Array(W * H);
  let due = 0;
  let nextDrop = 0;
  let wake: Point = AWAY;

  const drop = (x: number, y: number, r: number, depth: number) => {
    const cx = x / cell + 1;
    const cy = y / cell + 1;
    for (let j = -r; j <= r; j++) {
      for (let i = -r; i <= r; i++) {
        const X = Math.round(cx + i);
        const Y = Math.round(cy + j);
        const d = Math.hypot(i, j) / r;
        if (d < 1 && X > 0 && Y > 0 && X < W - 1 && Y < H - 1) now[Y * W + X]! -= depth * (0.5 + 0.5 * Math.cos(d * Math.PI));
      }
    }
  };
  const advance = () => {
    for (let y = 1; y < H - 1; y++) {
      for (let i = y * W + 1, end = i + W - 2; i < end; i++) {
        const c = now[i]!;
        before[i] = (2 * c - before[i]! + 0.125 * (now[i - 1]! + now[i + 1]! + now[i - W]! + now[i + W]! - 4 * c)) * 0.986;
      }
    }
    [now, before] = [before, now];
  };
  // Start with a few ripples already under way.
  for (let i = 0; i < 4; i++) {
    drop(rand() * w, rand() * h, 4, 3);
    for (let k = 0; k < 24; k++) advance();
  }

  return {
    pulse(x, y) {
      drop(x, y, 8, 3);
    },
    draw(t, dt, p, c) {
      if (dt && t > nextDrop) {
        drop(rand() * w, rand() * h, 4, 1 + rand() * 1.2);
        nextDrop = t + (1.6 + rand() * 2.6) * Math.min(2.5, 420000 / (w * h));
      }
      if (dt && p.x > 0 && Math.hypot(p.x - wake.x, p.y - wake.y) > 14) {
        drop(p.x, p.y, 3, 0.25);
        wake = { x: p.x, y: p.y };
      }
      due = Math.min(due + dt, 0.07);
      while (due >= step) {
        advance();
        due -= step;
      }
      const [r, gr, b] = c.rgb.accent.map((v) => v * 255) as [number, number, number];
      const lift = c.dark ? 0.65 : 0;
      const px = image.data;
      for (let y = 1; y < H - 1; y++) {
        for (let i = y * W + 1, end = i + W - 2; i < end; i++) {
          const slope = now[i - 1]! - now[i + 1]! + now[i - W]! - now[i + W]!;
          const e = Math.abs(slope) * (slope > 0 ? 1 : 0.6);
          const f = e / (1 + e);
          const m = slope > 0 ? f * lift : 0;
          const k = i * 4;
          px[k] = r + (255 - r) * m;
          px[k + 1] = gr + (255 - gr) * m;
          px[k + 2] = b + (255 - b) * m;
          px[k + 3] = 8 + 48 * f;
        }
      }
      sg.putImageData(image, 0, 0);
      g.globalAlpha = 1;
      g.imageSmoothingQuality = 'high';
      g.drawImage(small, 1, 1, W - 2, H - 2, 0, 0, (W - 2) * cell, (H - 2) * cell);
    },
  };
};

function glow(color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, color);
  r.addColorStop(0.06, color + 'cc');
  r.addColorStop(0.2, color + '55');
  r.addColorStop(1, color + '00');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return c;
}

/** Motes at different depths that wander, blink and avoid the pointer. */
const fireflies: Make = (g, w, h) => {
  const make = () => ({
    x: rand() * w,
    y: rand() * h,
    vx: 0,
    vy: 0,
    depth: 0.35 + rand() * rand() * 1.1,
    heading: rand() * TAU,
    phase: rand() * TAU,
    rate: 0.3 + rand() * 0.45,
    warm: rand() < 0.7,
    life: Infinity,
  });
  let flies = Array.from({ length: clamp(Math.round((w * h) / 24000), 12, 45) }, make);
  let sprites: { key: string; warm: HTMLCanvasElement; cool: HTMLCanvasElement } | undefined;
  return {
    pulse(x, y) {
      for (let i = 0; i < 7; i++) {
        const a = rand() * TAU;
        const v = 35 + rand() * 70;
        flies.push({ ...make(), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, warm: true, life: 5 });
      }
    },
    draw(t, dt, p, c) {
      const warm = c.dark ? c.star : c.orange;
      const key = c.accent + warm;
      if (sprites?.key !== key) sprites = { key, warm: glow(warm), cool: glow(c.accent) };
      flies = flies.filter((f) => (f.life -= dt) > 0);
      const drag = Math.exp(-0.8 * dt);
      for (const f of flies) {
        f.heading += (rand() - 0.5) * 12 * dt;
        f.vx += Math.cos(f.heading) * 14 * dt;
        f.vy += Math.sin(f.heading) * 11 * dt;
        const dx = f.x - p.x;
        const dy = f.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d < 150 && d > 1) {
          f.vx += (dx / d) * 90 * dt;
          f.vy += (dy / d) * 90 * dt;
        }
        f.vx *= drag;
        f.vy *= drag;
        // Wrap 20 px outside the window, so none pop at the edge.
        f.x = ((f.x + 20 + f.vx * dt * f.depth + w + 40) % (w + 40)) - 20;
        f.y = ((f.y + 20 + f.vy * dt * f.depth + h + 40) % (h + 40)) - 20;
        const blink = Math.pow(0.5 + 0.5 * Math.sin(t * f.rate + f.phase), 2.2);
        const r = f.depth * 30;
        g.globalAlpha = (0.1 + 0.75 * blink) * Math.min(1, f.life) * (c.dark ? 0.55 : 0.45);
        g.drawImage(f.warm ? sprites.warm : sprites.cool, f.x - r, f.y - r, r * 2, r * 2);
      }
    },
  };
};

/** Stars earned by completing to-dos today: angle, and radius as a fraction of the window's short side. Kept until the app closes or the day ends. */
let earned: { day: string; stars: { a: number; r: number }[] } = { day: '', stars: [] };
const MAX_EARNED = 12;
/** Radians per second; a full turn takes about 13 minutes. */
const TURN = 0.008;

/** A star field turning slowly clockwise as one piece, about the middle of the list area. Each completed to-do adds a linked star. */
const constellations: Make = (g, w, h) => {
  // On wide windows the sidebar covers the left, so the middle of what's visible is right of center.
  const cx = w * (w > 760 ? 0.57 : 0.5);
  const cy = h / 2;
  const side = Math.min(w, h);
  const reach = Math.hypot(Math.max(cx, w - cx), cy) + 20;
  const today = () => new Date().toDateString();
  const sky = Array.from({ length: Math.round((Math.PI * reach * reach) / 2600) }, () => ({
    a: rand() * TAU,
    r: Math.sqrt(rand()) * reach,
    depth: 0.4 + rand() * rand() * 1.5,
    phase: rand() * TAU,
  }));
  // y points down, so a growing angle turns clockwise.
  const at = (a: number, r: number, t: number): Point => ({ x: cx + Math.cos(a + t * TURN) * r, y: cy + Math.sin(a + t * TURN) * r });
  if (earned.day !== today()) earned = { day: today(), stars: [] };
  let mine = earned.stars.map((s) => ({ ...s, from: AWAY, born: -1e3 }));
  let shooting: { x: number; y: number; t: number } | null = null;
  let nextShot = 0;
  let ox = 0;
  let oy = 0;
  return {
    pulse(x, y, t) {
      if (earned.day !== today()) {
        earned = { day: today(), stars: [] };
        mine = [];
      }
      // Close enough to the middle to stay on screen for the whole turn.
      const s = { a: rand() * TAU, r: 0.12 + rand() * 0.32 };
      earned.stars = [...earned.stars, s].slice(-MAX_EARNED);
      mine = [...mine, { ...s, from: { x, y }, born: t }].slice(-MAX_EARNED);
    },
    draw(t, dt, p, c) {
      const ease = 1 - Math.exp(-2 * dt);
      ox += ((p.x > 0 ? (w / 2 - p.x) * 0.012 : 0) - ox) * ease;
      oy += ((p.x > 0 ? (h / 2 - p.y) * 0.012 : 0) - oy) * ease;
      g.fillStyle = c.dark ? c.text : c.accent;
      for (const s of sky) {
        const { x, y } = at(s.a, s.r, t);
        if (x < -5 || y < -5 || x > w + 5 || y > h + 5) continue;
        g.globalAlpha = (0.3 + 0.45 * Math.sin(t * 1.3 + s.phase) ** 2) * Math.min(1, s.depth + 0.2);
        dot(g, x + ox, y + oy, s.depth * 0.95);
      }

      g.strokeStyle = g.fillStyle = c.accent;
      g.lineWidth = 1;
      let prev: Point | null = null;
      for (const s of mine) {
        const age = t - s.born;
        const k = smoothstep(0, 1.3, age);
        const to = at(s.a, s.r * side, t);
        const x = s.from.x + (to.x + ox - s.from.x) * k;
        const y = s.from.y + (to.y + oy - s.from.y) * k - Math.sin(k * Math.PI) * 60;
        if (prev && k >= 1) {
          const l = smoothstep(1.3, 2.3, age);
          g.globalAlpha = 0.35;
          g.beginPath();
          g.moveTo(prev.x, prev.y);
          g.lineTo(prev.x + (x - prev.x) * l, prev.y + (y - prev.y) * l);
          g.stroke();
        }
        g.globalAlpha = 0.18;
        dot(g, x, y, 9 + 2 * Math.sin(t * 2 + s.a));
        g.globalAlpha = 0.9;
        dot(g, x, y, 2.8);
        prev = { x, y };
      }

      if (!nextShot) nextShot = t + 4;
      if (dt && !shooting && t > nextShot) shooting = { x: w * (0.3 + rand() * 0.6), y: h * rand() * 0.35, t };
      if (shooting) {
        const k = (t - shooting.t) / 1.1;
        if (k > 1) {
          shooting = null;
          nextShot = t + 12 + rand() * 14;
        } else {
          const x = shooting.x - k * 330;
          const y = shooting.y + k * 150;
          const tail = g.createLinearGradient(x, y, x + 110, y - 50);
          tail.addColorStop(0, c.accent);
          tail.addColorStop(1, c.accent + '00');
          g.strokeStyle = tail;
          g.lineWidth = 2;
          g.globalAlpha = Math.sin(k * Math.PI);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + 110, y - 50);
          g.stroke();
        }
      }
    },
  };
};

/** A flock: each bird follows its neighbors and a wandering point, and avoids the pointer and the edges. */
const starlings: Make = (g, w, h, t0) => {
  const birds = Array.from({ length: clamp(Math.round((w * h) / 3600), 70, 300) }, () => ({
    x: w * 0.5 + (rand() - 0.5) * w * 0.5,
    y: h * 0.4 + (rand() - 0.5) * h * 0.4,
    vx: 60,
    vy: 0,
    size: 0.6 + rand() * 0.7,
  }));
  const margin = 70;
  let scare = { x: 0, y: 0, t: -1e3 };

  const fly = (t: number, dt: number, p: Point) => {
    const goalX = w * (0.55 + 0.38 * Math.sin(t * 0.23));
    const goalY = h * (0.42 + 0.3 * Math.sin(t * 0.37 + 1));
    for (const b of birds) {
      let near = 0;
      let mx = 0;
      let my = 0;
      let vx = 0;
      let vy = 0;
      let apartX = 0;
      let apartY = 0;
      for (const o of birds) {
        const dx = o.x - b.x;
        const dy = o.y - b.y;
        const d = dx * dx + dy * dy;
        if (d > 2300 || o === b) continue;
        near++;
        mx += dx;
        my += dy;
        vx += o.vx;
        vy += o.vy;
        if (d < 420) {
          apartX -= dx * (1 - d / 420);
          apartY -= dy * (1 - d / 420);
        }
      }
      let fx = (goalX - b.x) * 0.42 + apartX * 9 + Math.sin(b.y * 0.013 + t) * 30;
      let fy = (goalY - b.y) * 0.55 + apartY * 9 + Math.cos(b.x * 0.011 - t * 0.8) * 30;
      if (near) {
        fx += (mx / near) * 0.55 + (vx / near - b.vx) * 1.5;
        fy += (my / near) * 0.55 + (vy / near - b.vy) * 1.5;
      }
      if (b.x < margin) fx += (margin - b.x) * 7;
      if (b.x > w - margin) fx -= (b.x - w + margin) * 7;
      if (b.y < margin) fy += (margin - b.y) * 7;
      if (b.y > h - margin) fy -= (b.y - h + margin) * 7;
      const away = (x: number, y: number, force: (d: number) => number) => {
        const d = Math.hypot(b.x - x, b.y - y) + 1;
        fx += ((b.x - x) / d) * force(d);
        fy += ((b.y - y) / d) * force(d);
      };
      away(p.x, p.y, (d) => (d < 130 ? 420 : 0));
      if (t - scare.t < 0.7) away(scare.x, scare.y, (d) => 900 * Math.exp(-d / 320));
      b.vx += fx * dt;
      b.vy += fy * dt;
      const v = Math.hypot(b.vx, b.vy) || 1;
      const k = clamp(v, 55, 190) / v;
      b.vx *= k;
      b.vy *= k;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
  };
  for (let i = 0; i < 90; i++) fly(t0 + i / 30 - 3, 1 / 30, AWAY);

  return {
    pulse(x, y, t) {
      scare = { x, y, t };
    },
    draw(t, dt, p, c) {
      if (dt) fly(t, dt, p);
      g.fillStyle = c.dark ? c.accent : c.evening;
      g.globalAlpha = c.dark ? 0.6 : 0.5;
      for (const b of birds) {
        const v = Math.hypot(b.vx, b.vy) || 1;
        const x = (b.vx / v) * b.size;
        const y = (b.vy / v) * b.size;
        const flap = 2.2 + 2.4 * Math.abs(Math.sin(t * 9 + b.size * 50));
        g.beginPath();
        g.moveTo(b.x + x * 4, b.y + y * 4);
        g.lineTo(b.x - x * 3 - y * flap, b.y - y * 3 + x * flap);
        g.lineTo(b.x - x, b.y - y);
        g.lineTo(b.x - x * 3 + y * flap, b.y - y * 3 - x * flap);
        g.fill();
      }
    },
  };
};

/** Threads carried by a slowly changing flow field. They swirl around the pointer. */
const wind: Make = (g, w, h, t0) => {
  interface Thread {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    max: number;
    /** x, y pairs, one every 1/30 s; the last pair follows the head. */
    trail: number[];
    due: number;
    tint: number;
  }
  const make = (life: number): Thread => ({ x: rand() * w * 1.2 - w * 0.2, y: rand() * h, vx: 40, vy: 0, life, max: 4 + rand() * 5, trail: [], due: 1, tint: rand() });
  let threads = Array.from({ length: clamp(Math.round((w * h) / 5200), 50, 210) }, () => make(-rand() * 5));
  let gust = { x: 0, y: 0, t: -1e3 };

  const blow = (t: number, dt: number, p: Point) => {
    threads = threads.map((q) => (q.life > q.max || q.x > w + 140 ? make(0) : q));
    const ease = 1 - Math.exp(-5 * dt);
    for (const q of threads) {
      q.life += dt;
      if (q.life < 0) continue;
      const a = 1.15 * Math.sin(q.x * 0.0042 + t * 0.09) * Math.cos(q.y * 0.0058 - t * 0.07) + 0.6 * Math.sin((q.x + q.y) * 0.0031 + t * 0.13);
      let vx = Math.cos(a) * 62 + 16;
      let vy = Math.sin(a) * 62;
      const px = q.x - p.x;
      const py = q.y - p.y;
      const pd = Math.hypot(px, py);
      if (pd < 170) {
        const f = ((1 - pd / 170) * 150) / (pd + 1);
        vx -= py * f;
        vy += px * f;
      }
      if (t - gust.t < 5) {
        const gx = q.x - gust.x;
        const gy = q.y - gust.y;
        const gd = Math.hypot(gx, gy) + 1;
        const f = (240 * Math.exp((gust.t - t) * 1.4) * Math.exp(-gd / 260)) / gd;
        vx += (gx * 0.5 - gy) * f;
        vy += (gy * 0.5 + gx) * f;
      }
      q.vx += (vx - q.vx) * ease;
      q.vy += (vy - q.vy) * ease;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.due += dt * 30;
      if (q.due >= 1) {
        q.due %= 1;
        q.trail.push(q.x, q.y);
        if (q.trail.length > 76) q.trail.splice(0, 2);
      } else {
        q.trail.splice(-2, 2, q.x, q.y);
      }
    }
  };
  for (let i = 0; i < 150; i++) blow(t0 + i / 30 - 5, 1 / 30, AWAY);

  return {
    pulse(x, y, t) {
      gust = { x, y, t };
    },
    draw(t, dt, p, c) {
      if (dt) blow(t, dt, p);
      g.lineWidth = 1.4;
      g.lineCap = g.lineJoin = 'round';
      for (const q of threads) {
        const n = q.trail.length / 2;
        if (n < 3) continue;
        g.strokeStyle = q.tint < 0.72 ? c.accent : q.tint < 0.9 ? c.evening : c.orange;
        const strength = Math.min(1, q.life, q.max - q.life) * (c.dark ? 0.5 : 0.42);
        // Three pieces, fainter toward the tail.
        for (let k = 0; k < 3; k++) {
          const from = Math.floor((n * k) / 3);
          const to = Math.min(n - 1, Math.floor((n * (k + 1)) / 3));
          g.globalAlpha = Math.max(0, (strength * (k + 1)) / 3);
          g.beginPath();
          for (let i = from; i <= to; i++) g.lineTo(q.trail[i * 2]!, q.trail[i * 2 + 1]!);
          g.stroke();
        }
      }
    },
  };
};

/** Grass and flowers along the bottom edge, each blade a damped spring pushed by the breeze and the pointer. */
const meadow: Make = (g, w, h) => {
  const blades = [0, 1, 2].flatMap((layer) => {
    const n = Math.round(w / (9 - layer * 1.5));
    return Array.from({ length: n }, (_, i) => ({
      x: ((i + rand()) / n) * w,
      height: (h * 0.13 + 50) * (1.25 - layer * 0.24) * (0.6 + rand() * 0.6),
      layer,
      width: 1.6 + layer * 0.7 + rand() * 1.3,
      lean: (rand() - 0.5) * 0.35,
      bend: 0,
      v: 0,
      flower: layer < 2 && rand() < 0.09 ? (rand() < 0.5 ? 'orange' : 'star') : null,
    }));
  });
  type Color = keyof Pick<Palette, 'orange' | 'star'>;
  let seeds: { x: number; y: number; vx: number; vy: number; phase: number; life: number }[] = [];
  let gust = { x: 0, t: -1e3 };
  const seed = (x: number, y: number, vx: number, vy: number) => seeds.push({ x, y, vx, vy, phase: rand() * TAU, life: 9 });
  return {
    pulse(x, y, t) {
      gust = { x, t };
      for (let i = 0; i < 14; i++) seed(x, y, (rand() - 0.3) * 130, -30 - rand() * 70);
    },
    draw(t, dt, p, c) {
      if (rand() < dt * 0.36) seed(rand() * w * 0.8, h * 0.8, 10, -6);
      const wave = Math.exp((gust.t - t) * 0.7);
      for (const b of blades) {
        let to = 0.16 + 0.26 * Math.sin(b.x * 0.006 - t * 0.9) + 0.13 * Math.sin(b.x * 0.017 - t * 1.7 + b.layer) + b.lean;
        const dx = b.x - p.x;
        if (p.y > h - b.height - 50 && Math.abs(dx) < 90) to += Math.sign(dx) * (1 - Math.abs(dx) / 90) * 1.1;
        if (wave > 0.01) {
          const d = Math.abs(b.x - gust.x) - (t - gust.t) * 520;
          to += Math.sign(b.x - gust.x) * Math.exp((-d * d) / 9000) * wave;
        }
        if (dt) {
          b.v += ((to - b.bend) * 34 - b.v * 5) * dt;
          b.bend += b.v * dt;
        }
        const x = b.x + Math.sin(b.bend) * b.height;
        const y = h - Math.cos(b.bend * 0.9) * b.height;
        const cx = b.x + Math.sin(b.bend * 0.25) * b.height * 0.5;
        const cy = h - b.height * 0.55;
        g.fillStyle = c.green;
        g.globalAlpha = 0.16 + b.layer * 0.1 + (c.dark ? 0.05 : 0);
        g.beginPath();
        g.moveTo(b.x - b.width, h);
        g.quadraticCurveTo(cx - b.width * 0.6, cy, x, y);
        g.quadraticCurveTo(cx + b.width * 0.6, cy, b.x + b.width, h);
        g.fill();
        if (b.flower) {
          g.fillStyle = c[b.flower as Color];
          g.globalAlpha = 0.6;
          for (let k = 0; k < 5; k++) dot(g, x + Math.cos((k / 5) * TAU + b.bend) * 3.1, y + Math.sin((k / 5) * TAU + b.bend) * 3.1, 2.3);
        }
      }

      g.strokeStyle = c.dark ? c.text : c.text2;
      g.lineWidth = 0.9;
      const drag = Math.exp(-0.7 * dt);
      seeds = seeds.filter((s) => (s.life -= dt) > 0 && s.y > -20 && s.x < w + 20);
      for (const s of seeds) {
        s.vx = s.vx * drag + (22 + 14 * Math.sin(t + s.phase)) * (1 - drag);
        s.vy = s.vy * drag - (9 + 8 * Math.sin(t * 1.4 + s.phase)) * (1 - drag);
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        g.globalAlpha = 0.55 * Math.min(1, s.life);
        g.beginPath();
        for (let k = -2; k < 3; k++) {
          const a = -Math.PI / 2 + k * 0.42 + Math.sin(t + s.phase) * 0.2;
          g.moveTo(s.x, s.y);
          g.lineTo(s.x + Math.cos(a) * 7, s.y + Math.sin(a) * 7);
        }
        g.moveTo(s.x, s.y);
        g.lineTo(s.x, s.y + 6);
        g.stroke();
      }
    },
  };
};

export const canvasBackdrops: Record<CanvasStyle, Make> = { particles, waves, pond, fireflies, constellations, starlings, wind, meadow };
