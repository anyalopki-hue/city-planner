/** What moves behind the whole page: a city seen from above, or heavy cloth. Plain WebGL 2, a few KB, independent of the big picture. */
export type Back = "city" | "cloth";
export interface BackLook { kind: Back; dark: boolean; /** Colour of the walls or of the cloth, 0 to 1. */ tint: [number, number, number]; /** Where the sun stands. */ az: number; up: number; /** How many windows are lit, 0 to 1. */ share: number; still: boolean }
type V3 = [number, number, number];

const N = 22, SHADE = 2048, REST = 60_000;
const COMMON = `#version 300 es
precision highp float; precision highp sampler2DShadow;
uniform vec2 R; uniform float T, D, share; uniform vec3 tint; uniform vec4 hits[5];
float h1(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.17); }
`;
const CITY_V = `${COMMON} layout(location = 0) in vec3 a; layout(location = 1) in vec3 an; layout(location = 2) in vec4 box; layout(location = 3) in vec4 more;
uniform mat4 M; uniform vec2 mid, sun, off; uniform float flatly; out vec3 w; out vec3 face; flat out vec3 n; flat out vec4 b;
void main(){ vec2 c = box.xy; if (flatly < .5) c = mid + mod(c - mid + ${N / 2}., ${N}.) - ${N / 2}.;
  w = vec3(c.x + a.x * box.z, mix(more.x, more.y, a.y), c.y + a.z * box.w); n = an; float along = abs(an.x) > .5 ? a.z * box.w : a.x * box.z; face = vec3(along, w.y - more.x, abs(an.x) > .5 ? box.w : box.z); b = vec4(more.z, more.y, more.w, 0.);
  if (abs(an.y) > .5) face = vec3((1. - abs(a.x)) * box.z, (1. - abs(a.z)) * box.w, 0.);
  if (flatly > .5) { vec2 q = (w.xz - w.y * sun + off) / ${N}.; gl_Position = vec4(q * 2. - 1., 1. - w.y / 4. * 2., 1.); } else gl_Position = M * vec4(w, 1.); }`;
const CITY_F = `${COMMON} in vec3 w; in vec3 face; flat in vec3 n; flat in vec4 b; uniform sampler2DShadow dusk; uniform vec2 sun, mid; uniform vec3 eye, L; out vec4 o;
float lightAt(){ vec2 q = (w.xz + n.xz * .02 - w.y * sun) / ${N}.; float z = 1. - w.y / 4. - .006, s = 0.; for (int i = 0; i < 4; i++) s += texture(dusk, vec3(q + (vec2(i & 1, i >> 1) - .5) * ${(1.6 / SHADE).toFixed(6)}, z)); return s * .25; }
/* More windows light up where a wave passes and around a touch. */
float extra(){ float s = 0.; for (int i = 0; i < 5; i++) { float t = T - hits[i].z; if (hits[i].w <= 0. || t > 7.) continue; float r = distance(w.xz, hits[i].xy); s += hits[i].w > 1. ? .8 * exp(-pow((r - t * 3.4) / 1.5, 2.)) * smoothstep(7., 4., t) : .9 * exp(-r * r / 1.3) * smoothstep(0., .35, t) * smoothstep(3.4, 1.2, t); } return s; }
void main(){
  float sh = lightAt(), sunny = max(0., dot(n, L)) * sh, more = extra(); vec3 warm = mix(vec3(.97, .85, .65), vec3(.5, .305, .125), D), c;
  if (b.x < -.5) { vec2 q = abs(fract(w.xz) - .5); float m = max(q.x, q.y), walk = smoothstep(.435, .425, m), line = smoothstep(.006, 0., abs(m - .43)); vec2 e = .5 - q; float dash = smoothstep(.007, .003, min(e.x, e.y)) * step(.5, fract((e.x < e.y ? w.z : w.x) * 7.)) * step(.1, max(e.x, e.y));
    vec3 road = mix(tint * .93, tint * .5, D); c = mix(road, mix(tint * .97, tint * .72, D), walk) * mix(mix(.94, .55, D), 1., sunny) * (1. - line * .06) + dash * mix(.05, .06, D); float lamp = exp(-dot(e, e) * 34.); c += warm * lamp * mix(.0, .3, D); c *= 1. - smoothstep(.46, .36, m) * mix(.03, .16, D);
  } else if (n.y > .5) { float rim = smoothstep(.035, .025, min(face.x, face.y)); c = tint * mix(mix(.93, .5, D), mix(1.03, 1.06, D), sunny) * mix(1., mix(1.03, 1.12, D), rim) * (.97 + .06 * fract(b.x * 7.31)); c *= mix(1., .93, smoothstep(.06, .035, min(face.x, face.y)) * (1. - rim)); }
  else { float base = smoothstep(0., .7, w.y); c = tint * mix(mix(.9, .42, D), mix(1., 1.02, D), sunny) * mix(mix(.97, .72, D), 1., base) * (.97 + .06 * fract(b.x * 3.17));
    if (b.z > .5) { vec2 g = vec2(face.x / .118 + .5 * mod(floor(face.z * 2. / .118), 2.), (face.y - .05) / .155), aa = fwidth(g) * .75, f = fract(g), i = floor(g); vec2 lo = vec2(.24, .24), hi = vec2(.76, .82), m2 = smoothstep(lo - aa, lo + aa, f) * (1. - smoothstep(hi - aa, hi + aa, f)); float m = m2.x * m2.y * step(abs(face.x), face.z - .05) * step(w.y, b.y - .09) * step(.02, face.y);
      vec2 k = i + b.x * vec2(17.3, 9.1) + n.xz * 31.; float h = h1(k), h2 = h1(k + 71.3), lit = smoothstep(0., .05, share + more + .03 * sin(T * .22 + h2 * 90.) - h - .02);
      vec3 glass = mix(c * .95, c * .5 + vec3(.0, .004, .008), D); c = mix(c, mix(glass, warm * (.82 + .3 * h2) * (1. - .22 * f.y * D), lit), m); c = mix(c, mix(c * 1.02, c + warm * .05, D), lit * (1. - m) * .5); } }
  float far = distance(w, eye); vec3 ground = mix(vec3(.953, .945, .929), vec3(.079, .083, .087), D); c = mix(c, ground, smoothstep(9.5, 19., far) * .85);
  c += (h1(gl_FragCoord.xy + fract(T)) - .5) / 220.; o = vec4(c, 1.); }`;
const FULL_V = `#version 300 es
void main(){ vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; gl_Position = vec4(p, 0., 1.); }`;
const CLOTH_F = `${COMMON} uniform vec2 shift; uniform vec3 L; uniform float unit; out vec4 o;
/* Broad backs with a narrow crease between them, as thick cloth falls. */
float fold(float x, float soft){ float v = sin(x); return sqrt(v * v + soft); }
/* Long folds that lean on each other and slowly change places, plus the waves of a touch. */
float hgt(vec2 p){ vec2 q = p + shift; q += .42 * vec2(sin(q.y * .8 + T * .11), sin(q.x * .62 - T * .09)) + .13 * vec2(sin(q.y * 2.1 - T * .17), sin(q.x * 1.9 + T * .13)); float a = q.x * 1.2 + q.y * .72;
  float s = .5 * fold(a * 1.15 + .9 * sin(q.y * .5 + T * .13), .012) + .3 * fold(a * 2.05 - q.y * .8 + 1. + .8 * sin(q.x * .9 - T * .1), .02) * (.35 + .65 * smoothstep(-.6, .8, sin(q.y * .8 - q.x * .5 + T * .07))) + .05 * sin(a * 6.1 - q.y * 2.6 + T * .2) - .5;
  for (int i = 0; i < 5; i++) { float t = T - hits[i].z; if (hits[i].w <= 0. || t > 7.) continue; float r = distance(p, hits[i].xy), wide = hits[i].w > 1. ? 1. : .42, x = (r - t * (hits[i].w > 1. ? 1.7 : 1.1)) / wide; s += (hits[i].w > 1. ? .5 : .16) * exp(-x * x) * cos(x * 2.4) * exp(-t * .75) * smoothstep(0., .12, t); } return s; }
void main(){ vec2 p = (gl_FragCoord.xy - .5 * R) / unit; float e = .012, h = hgt(p), hx = hgt(p + vec2(e, 0.)), hy = hgt(p + vec2(0., e)); vec2 g = vec2(h - hx, h - hy) / e;
  /* Woven threads, only where they are wide enough to be seen. */
  vec2 y = (p + shift + g * -.05) * 62.; float px = 62. / unit, see = smoothstep(.25, .15, px); vec2 th = sin(y * 6.2832); float over = step(0., sin(y.x * 3.1416) * sin(y.y * 3.1416)); vec3 n = normalize(vec3(g + see * .16 * vec2(th.x * over, th.y * (1. - over)), .92));
  float dif = max(0., dot(n, L)), wrap = max(0., dot(n, L) * .6 + .4), graze = pow(1. - n.z, 2.6); vec3 H = normalize(L + vec3(0., 0., 1.)); float sheen = pow(max(0., dot(n, H)), 18.), deep = smoothstep(-.42, .3, h);
  vec3 c = tint * (mix(.8, .2, D) + mix(.17, .62, D) * wrap + mix(.09, .42, D) * dif) * mix(mix(.94, .5, D), 1., deep); c += mix(vec3(.02), tint * .22, D) * graze + sheen * mix(vec3(.03), tint * .42 + .02, D);
  float lift = 0.; for (int i = 0; i < 5; i++) { float t = T - hits[i].z; if (hits[i].w > 1. && t < 5.) { float x = (distance(p, hits[i].xy) - t * 1.7) / .7; lift += exp(-x * x) * smoothstep(5., 1., t); } } c += lift * mix(vec3(.0), vec3(.085, .052, .02), D);
  /* Light on dark cloth never gets so strong that words over it are hard to read. */
  float l = dot(c, vec3(.3, .55, .15)); c *= mix(1., .405 * (1. - exp(-l * 3.1)) / max(l, .001), D);
  c += (h1(gl_FragCoord.xy + fract(T)) - .5) / 220.; o = vec4(c, 1.); }`;

/** Every block of the city as boxes: middle, half size, bottom, top, number, windows or not. It repeats after 22 streets, far out of sight. */
function blocks() {
  let s = 20270; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), out: number[] = []; let id = 1;
  const add = (x: number, z: number, w: number, d: number, y0: number, y1: number, win: number) => out.push(x, z, w, d, y0, y1, id, win);
  const house = (x: number, z: number, w: number, d: number, h: number) => { id++; add(x, z, w, d, 0, h, 1); let top = h, a = w, b = d; if (h > 1.05) { a *= 0.72; b *= 0.72; add(x, z, a, b, top, top + 0.3 + r() * 0.35, 1); top = out[out.length - 3]!; if (h > 1.6) { a *= 0.6; b *= 0.6; add(x, z, a, b, top, top + 0.34, 1); top += 0.34; } } const u = (r() - 0.5) * a, v = (r() - 0.5) * b; add(x + u, z + v, 0.055 + r() * 0.03, 0.05, top, top + 0.09, 0); if (r() > 0.4) add(x - u, z - v * 0.8, 0.03, 0.03, top, top + 0.13, 0); };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = i + 0.5, z = j + 0.5, k = r(), tall = () => 0.36 + r() * 0.55 + (r() > 0.84 ? 0.7 + r() * 0.75 : 0);
    if (k < 0.05) { id++; for (let q = 0; q < 9; q++) add(x - 0.26 + (q % 3) * 0.26 + (r() - 0.5) * 0.08, z - 0.26 + Math.floor(q / 3) * 0.26, 0.055, 0.055, 0, 0.12 + r() * 0.07, 0); }
    else if (k < 0.4) house(x, z, 0.38, 0.38, tall()); else if (k < 0.7) { house(x - 0.2, z, 0.175, 0.38, tall()); house(x + 0.2, z, 0.175, 0.38, tall()); } else { house(x, z - 0.2, 0.38, 0.175, tall()); house(x - 0.2, z + 0.2, 0.175, 0.175, tall()); house(x + 0.2, z + 0.2, 0.175, 0.175, tall()); }
    out.push(x, z, 0.5, 0.5, -0.02, 0, -1, 0);
  }
  return new Float32Array(out);
}
/** Four walls and a roof, no floor. */
function cube() {
  const out: number[] = [], quad = (n: V3, c: V3[]) => { for (const i of [0, 1, 2, 0, 2, 3]) out.push(...c[i]!, ...n); };
  quad([0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]); quad([0, 0, 1], [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]]); quad([0, 0, -1], [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]]); quad([1, 0, 0], [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]]); quad([-1, 0, 0], [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]]);
  return new Float32Array(out);
}
const norm = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Each section looks at the city from another side. */
const TURN = [0, 0.7, -0.6, 1.25, -1.1];

export class Backdrop {
  private gl: WebGL2RenderingContext; private made = new Map<string, WebGLProgram>(); private spots = new Map<string, WebGLUniformLocation | null>(); private vao: WebGLVertexArrayObject | null = null; private count = 0; private dusk: WebGLTexture | null = null; private fbo: WebGLFramebuffer | null = null; private sunAt = "";
  private look: BackLook = { kind: "city", dark: true, tint: [0.2, 0.2, 0.2], az: -0.7, up: 0.6, share: 0, still: true }; private hits = new Float32Array(20); private hit = 0;
  private w = 0; private h = 0; private dpr = 1; private scale = 1; private raf = 0; private last = 0; private drawn = 0; private t = 40; private awake = 0; private rate = 1; private lazy = 0; private slow: number[] = [];
  private share = 0; private turn = 0; private turnTo = 0; private spin = 0; private walk = 0; private y = 0; private yTo = 0; private dead = false; private tired = false;
  /** Told once when there is something to see. */ onready = () => {};
  draws = 0;
  constructor(private canvas: HTMLCanvasElement) { const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, powerPreference: "low-power" }); if (!gl) throw new Error("no WebGL 2"); this.gl = gl; }

  set(next: BackLook) { const first = !this.draws, look = this.tired ? { ...next, still: true } : next, was = this.look, alike = !first && was.kind === look.kind && was.dark === look.dark && was.still === look.still && was.share === look.share && was.tint.join() === look.tint.join(); this.look = look; if (first || look.still) this.share = look.share; /* The sun moves every minute. That alone does not wake a page nobody looks at. */ if (!alike) this.stir(); if (look.still || first || !this.raf) this.draw(); }
  resize(w: number, h: number, dpr: number) { this.w = w; this.h = h; this.dpr = dpr; this.fit(); if (this.draws) this.draw(); }
  /** A phone draws fewer pixels than it has: the picture behind text may be soft, and the battery lasts longer. */
  private fit() { const s = Math.min(this.dpr, this.look.kind === "cloth" ? 1.6 : 1.5) * this.scale, W = Math.max(1, Math.round(this.w * s)), H = Math.max(1, Math.round(this.h * s)); if (this.canvas.width !== W) this.canvas.width = W; if (this.canvas.height !== H) this.canvas.height = H; }
  scroll(y: number) { this.yTo = y; if (this.look.still) this.y = y; else this.stir(); }
  section(i: number) { const to = TURN[i] ?? 0; if (to === this.turnTo) return; this.turnTo = to; if (this.look.still) { this.turn = to; if (this.draws) this.draw(); } else this.stir(); }
  /** The page is alive while somebody uses it. A minute later everything slows down and stops. */
  stir() { this.awake = performance.now(); if (!this.raf && !this.look.still && !this.dead) { this.last = 0; this.raf = requestAnimationFrame(this.frame); } }
  /** A touch: windows light up around it, or the cloth gives way. */
  touch(x: number, y: number) { if (this.look.still || !this.w) return; const p = this.look.kind === "city" ? this.ground(x, y) : this.onCloth(x, y); if (p) this.add(p[0], p[1], 1); }
  /** Something was done: light, or one big fold, runs across the whole page. */
  wave() { if (this.look.still || !this.w) return; const p = this.look.kind === "city" ? this.ground(this.w / 2, this.h * 0.8) : this.onCloth(this.w / 2, this.h); if (p) this.add(p[0], p[1], 2); }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); this.raf = 0; }

  private add(x: number, y: number, kind: number) { this.hits.set([x, y, this.t, kind], this.hit * 4); this.hit = (this.hit + 1) % 5; this.stir(); }
  private onCloth(x: number, y: number): [number, number] { const u = this.unit(); return [(x - this.w / 2) / u, (this.h / 2 - y) / u]; }
  /** CSS pixels in one unit of cloth. */
  private unit() { return Math.min(230, Math.max(120, this.w / 3.1)); }
  private frame = (now: number) => {
    this.raf = 0; if (this.dead || this.look.still) return; const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 1 / 60; this.last = now;
    const idle = now - this.awake > REST, to = idle ? 0 : 1; this.rate += (to - this.rate) * Math.min(1, dt * 1.4); if (idle && this.rate < 0.02) { this.last = 0; return; }
    const step = dt * this.rate; this.t += step; this.walk += step * 0.16; this.lazy += dt; this.share += (this.look.share - this.share) * Math.min(1, dt * 1.1);
    this.spin += ((this.turnTo - this.turn) * 5.5 - this.spin * 4.4) * dt; this.turn += this.spin * dt; const gap = this.yTo - this.y; this.y += gap * Math.min(1, dt * 14);
    // Thirty pictures a second are enough for a slow flight. While the page moves, every one counts.
    if (Math.abs(gap) > 1 || Math.abs(this.spin) > 0.02 || now - this.drawn > 30) { this.watch(now - this.drawn); this.drawn = now; this.draw(); }
    this.raf = requestAnimationFrame(this.frame);
  };
  /** A weak device gets fewer pixels, then no motion at all, before it gets a slow planner. */
  private watch(ms: number) { if (ms > 400 || this.draws < 90) return; this.slow.push(ms); if (this.slow.length < 30) return; const mean = this.slow.reduce((a, b) => a + b) / this.slow.length; this.slow = []; if (mean < 58) return; if (this.scale > 0.6) { this.scale *= 0.72; this.fit(); } else { this.tired = true; this.look = { ...this.look, still: true }; } }

  private camera() {
    const a = 0.62 + this.turn + 0.07 * Math.sin(this.t * 0.045), lean = 0.6 + 0.03 * Math.sin(this.t * 0.06), f: V3 = [Math.sin(a) * Math.sin(lean), -Math.cos(lean), -Math.cos(a) * Math.sin(lean)], go = this.walk - this.y * 0.0042, eye: V3 = [0.62, 5.7, -0.57], side = norm(cross(f, [0, 1, 0])), up = cross(side, f);
    eye[0] = Math.sin(0.62) * go; eye[2] = -Math.cos(0.62) * go; return { f, side, up, eye, focal: Math.max(this.w * 0.6, Math.min(860, Math.max(560, Math.min(this.w, this.h) * 1.45))) };
  }
  private ground(x: number, y: number): [number, number] | null { const c = this.camera(), u = (x - this.w / 2) / c.focal, v = (this.h / 2 - y) / c.focal, d: V3 = [0, 1, 2].map((i) => c.f[i]! + c.side[i]! * u + c.up[i]! * v) as V3; if (d[1] > -0.05) return null; const t = (c.eye[1] - 0.5) / -d[1]; return [c.eye[0] + d[0] * t, c.eye[2] + d[2] * t]; }
  private program(name: string, vs: string, fs: string) {
    const old = this.made.get(name); if (old) return old; const gl = this.gl, p = gl.createProgram()!, sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; }, a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`backdrop ${name}: ${gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p)}`); this.made.set(name, p); return p;
  }
  private at(p: string, u: string) { const k = p + u; let l = this.spots.get(k); if (l === undefined) this.spots.set(k, (l = this.gl.getUniformLocation(this.made.get(p)!, u))); return l; }
  private common(p: string) { const gl = this.gl, l = this.look; gl.uniform2f(this.at(p, "R"), this.canvas.width, this.canvas.height); gl.uniform1f(this.at(p, "T"), this.t); gl.uniform1f(this.at(p, "D"), l.dark ? 1 : 0); gl.uniform1f(this.at(p, "share"), this.share); gl.uniform3fv(this.at(p, "tint"), l.tint); gl.uniform4fv(this.at(p, "hits"), this.hits); }
  private build() {
    const gl = this.gl, data = blocks(); this.count = data.length / 8; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, cube(), gl.STATIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); for (const i of [0, 1]) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(2 + i, 1); }
    this.dusk = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.dusk); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADE, SHADE); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.dusk, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /** Shadows of the whole repeating city, drawn once for each place of the sun: every point slides along the light down to the street and keeps its height. */
  private shade(L: V3) {
    const key = L.map((v) => v.toFixed(3)).join(); if (key === this.sunAt) return; this.sunAt = key; const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, SHADE, SHADE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(this.at("city", "flatly"), 1);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { gl.uniform2f(this.at("city", "off"), i * N, j * N); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, this.count); } gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  private draw() {
    const gl = this.gl; if (!this.w || !this.h || gl.isContextLost()) return; const l = this.look; this.fit();
    // The light comes from the upper side of the screen and follows the hour, never so low that the streets drown.
    const up = Math.max(0.62, l.up), L = norm([Math.sin(l.az), up * 1.25, -0.55]);
    if (l.kind === "city") {
      const p = this.program("city", CITY_V, CITY_F); gl.useProgram(p); if (!this.vao) this.build(); gl.bindVertexArray(this.vao); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); const sun: [number, number] = [L[0] / L[1], L[2] / L[1]];
      this.common("city"); gl.uniform2f(this.at("city", "sun"), ...sun); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(this.at("city", "dusk"), 1); gl.disable(gl.CULL_FACE); this.shade(L); gl.enable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.dusk);
      const c = this.camera(), sx = (2 * c.focal) / this.w, sy = (2 * c.focal) / this.h, near = 1, far = 60, A = -(far + near) / (far - near), B = (-2 * far * near) / (far - near), { side: s, up: u, f, eye: e } = c;
      gl.uniformMatrix4fv(this.at("city", "M"), false, [s[0] * sx, u[0] * sy, f[0] * -A, f[0], s[1] * sx, u[1] * sy, f[1] * -A, f[1], s[2] * sx, u[2] * sy, f[2] * -A, f[2], -dot(s, e) * sx, -dot(u, e) * sy, dot(f, e) * A + B, -dot(f, e)]);
      gl.uniform1f(this.at("city", "flatly"), 0); gl.uniform2f(this.at("city", "mid"), e[0] + f[0] * 11, e[2] + f[2] * 11); gl.uniform3fv(this.at("city", "eye"), e); gl.uniform3fv(this.at("city", "L"), L);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height); const g = l.dark ? [0.079, 0.083, 0.087] : [0.953, 0.945, 0.929]; gl.clearColor(g[0]!, g[1]!, g[2]!, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, this.count); gl.bindVertexArray(null);
    } else {
      gl.useProgram(this.program("cloth", FULL_V, CLOTH_F)); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); this.common("cloth"); gl.viewport(0, 0, this.canvas.width, this.canvas.height); const u = this.unit(); gl.uniform1f(this.at("cloth", "unit"), (u * this.canvas.width) / this.w); gl.uniform2f(this.at("cloth", "shift"), this.turn * 0.9, (-this.y * 0.3) / u); gl.uniform3fv(this.at("cloth", "L"), norm([Math.sin(l.az) * 0.9, 0.75, 0.8])); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (!this.draws++) this.onready();
  }
}
