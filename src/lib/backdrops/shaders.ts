// Backdrops drawn by a WebGL2 fragment shader. Written for OpenThings.
import type { Backdrop } from './types';

export type ShaderStyle = 'silk' | 'contours' | 'caustics';

/** These are all soft shapes, so they render below window resolution and the browser scales them up. */
export const SHADER_SCALE = 0.6;

const HEAD = `#version 300 es
precision highp float;
uniform vec2 res; uniform float t, scale, dark; uniform vec2 mouse; uniform vec3 pulse;
uniform vec3 accent, evening, orange;
out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 17.17)); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = .5, s = 0.;
  for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; }
  return s;
}
// A ring spreading from the last completed to-do; pulse.z is its age in seconds, or -1.
float ring(vec2 p, float speed, float wide) {
  float d = distance(p, pulse.xy) - pulse.z * speed;
  return exp(-d * d / (wide * wide)) * exp(-pulse.z * 1.1) * step(0., pulse.z);
}
void put(vec3 c, float a) { a = clamp(a, 0., 1.); o = vec4(c * a, a); }
void main() {
  // p and size are in CSS pixels, y down.
  vec2 p = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / scale, size = res / scale;
`;

const BODY: Record<ShaderStyle, string> = {
  // Folded cloth: a warped sine height field, lit from one side.
  silk: `
  vec2 q = p / 430. + vec2(p.y, -p.x) / 900.;
  float r = ring(p, 420., 90.);
  q += r * .09 + .05 * (mouse / size - .5) * step(0., mouse.x);
  for (int i = 1; i < 5; i++) { float f = float(i); q += .5 / f * sin(f * 1.35 * q.yx + t * vec2(.11, .08) + f * vec2(1.7, 2.9)); }
  float h = sin(q.x * 2.9 + q.y * 1.9) + .35 * sin(q.x * 5.3 - q.y * 3.1 + 1.);
  vec2 g = vec2(dFdx(h), dFdy(h)) * scale * 95.;
  float l = dot(normalize(vec3(-g, 1.)), normalize(vec3(.6, .5, .62)));
  float sheen = pow(clamp(l * 1.04, 0., 1.), 4.), fold = smoothstep(.72, -.25, l);
  vec3 c = mix(accent, evening, .5 + .5 * sin(q.x * 1.3 + 1.));
  c = mix(c, mix(c, vec3(1.), .5), sheen * dark);
  put(c, mix(.04 + .36 * fold, .03 + .34 * sheen, dark) + .06 * r);`,

  // Blurred contour lines of slowly shifting terrain.
  contours: `
  float d = distance(p, mouse);
  float h = fbm(p / 560. + vec2(t * .008, -t * .005) + .08 * sin(t * .04)) * 1.15;
  h += .07 * exp(-d * d / 40000.) * step(0., mouse.x) + .05 * ring(p, 260., 110.);
  float v = h * 11., w = fwidth(v) * scale + 1e-4;
  float e = abs(v - floor(v + .5)) / w;
  float line = exp(-e * e / 42.) * smoothstep(0., .012, w);
  put(mix(accent, orange, smoothstep(.58, .82, h)), line * (.085 + .035 * dark) + .07 * smoothstep(.4, .95, h));`,

  // Light on a pool floor: the darker of two drifting cell patterns.
  caustics: `
  vec2 q = p / 165.;
  q += .35 * sin(q.yx * .9 + t * vec2(.31, .27)) + ring(p, 300., 60.) * .3;
  float m = 1.;
  for (int k = 0; k < 2; k++) {
    vec2 s = q * (k == 0 ? 1. : 1.37) + float(k) * 7.3, i = floor(s), f = fract(s);
    float a = 9.;
    for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) {
      vec2 b = vec2(x, y);
      a = min(a, length(b + .5 + .42 * sin(t * .55 + 6.283 * hash2(i + b)) - f));
    }
    m = min(m, a);
  }
  float c = pow(m * 1.35, 3.4);
  put(mix(accent, mix(accent, vec3(1.), .55), dark * c), (.05 + (.34 + .12 * dark) * c) * (1. - .55 * p.y / size.y) + .1 * ring(p, 300., 50.));`,
};

const VERTEX = '#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0, 1); }';

/** Null when the shader can't be built; the caller then falls back to a canvas backdrop. */
export function shaderBackdrop(gl: WebGL2RenderingContext, style: ShaderStyle): Backdrop | null {
  const compile = (type: number, source: string) => {
    const s = gl.createShader(type);
    if (s) {
      gl.shaderSource(s, source);
      gl.compileShader(s);
    }
    return s;
  };
  const program = gl.createProgram();
  const vs = compile(gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl.FRAGMENT_SHADER, HEAD + BODY[style] + '\n}');
  if (!program || !vs || !fs) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, 'a');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Backdrop shader failed', gl.getShaderInfoLog(fs));
    return null;
  }
  gl.useProgram(program);
  // One triangle that covers the window.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(
    ['res', 't', 'scale', 'dark', 'mouse', 'pulse', 'accent', 'evening', 'orange'].map((n) => [n, gl.getUniformLocation(program, n)]),
  );
  let hit = { x: 0, y: 0, t: -1e3 };

  return {
    pulse(x, y, t) {
      hit = { x, y, t };
    },
    draw(t, _dt, pointer, c) {
      const w = gl.drawingBufferWidth;
      const h = gl.drawingBufferHeight;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(u.res!, w, h);
      gl.uniform1f(u.t!, t);
      gl.uniform1f(u.scale!, SHADER_SCALE);
      gl.uniform1f(u.dark!, c.dark ? 1 : 0);
      gl.uniform2f(u.mouse!, pointer.x, pointer.y);
      gl.uniform3f(u.pulse!, hit.x, hit.y, t - hit.t < 6 ? t - hit.t : -1);
      gl.uniform3fv(u.accent!, c.rgb.accent);
      gl.uniform3fv(u.evening!, c.rgb.evening);
      gl.uniform3fv(u.orange!, c.rgb.orange);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
