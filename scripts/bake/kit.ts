/** Building blocks for the baked world. Everything is made of four-cornered faces, so one simple index serves all of it. */
export const M = { stone: 0, trim: 1, dark: 2, metal: 3, roof: 4, pave: 5, quay: 6, blossom: 7, leaf: 8, amber: 9, bark: 10, far: 11, pale: 12, wood: 13, smoke: 14, lamp: 15 } as const;
export type V = [number, number, number];
/** Windows and walls that change their light share a small table; these are the places in it. */
export const ROW = { day: 0, goal: 372, savings: 390, earn: 412, bills: 420, house: 434, lobby: 444, lit: 445, none: 511 } as const;
export interface FaceWin { px?: number; nx?: number; py?: number; ny?: number; pz?: number }
/** cx, cy, cz, yaw, width, height, table row, kind (0 day, 1 plain, 2 shop, 3 attic), seed, part, floor */
export type Win = [number, number, number, number, number, number, number, number, number, number, number];

let seed = 1;
export const srand = (n: number) => { seed = n; };
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xfffffff) / 0x10000000; };

export class Kit {
  pos: number[] = []; nor: number[] = []; mat: number[] = []; glow: number[] = []; win: number[] = []; part: number[] = []; floor: number[] = []; soft: number[] = [];
  windows: Win[] = []; chunks: { name: string; from: number; to: number }[] = [];
  private ox = 0; private oy = 0; private oz = 0; private c = 1; private s = 0; yaw = 0;
  /** Which movable part and which floor of it is being built; 0 is everything that never moves. */
  P = 0; F = 0;
  private stack: number[][] = [];
  push(x: number, y: number, z: number, yaw = 0) {
    this.stack.push([this.ox, this.oy, this.oz, this.yaw]); const p = this.at([x, y, z]); [this.ox, this.oy, this.oz] = p; this.yaw += yaw; this.c = Math.cos(this.yaw); this.s = Math.sin(this.yaw); return this;
  }
  pop() { [this.ox, this.oy, this.oz, this.yaw] = this.stack.pop()! as [number, number, number, number]; this.c = Math.cos(this.yaw); this.s = Math.sin(this.yaw); }
  at = ([x, y, z]: V): V => [this.ox + x * this.c + z * this.s, this.oy + y, this.oz - x * this.s + z * this.c];
  private dir = ([x, y, z]: V): V => [x * this.c + z * this.s, y, -x * this.s + z * this.c];
  chunk(name: string, build: () => void) { const from = this.mat.length / 4; build(); this.chunks.push({ name, from, to: this.mat.length / 4 }); }
  /** Corners run counter-clockwise when seen from outside. */
  quad(p: [V, V, V, V], n: V | [V, V, V, V], mat: number, win = -1, glow: [number, number, number, number] = [0, 0, 0, 0], soft = 0) {
    const many = Array.isArray(n[0]);
    for (let i = 0; i < 4; i++) { this.pos.push(...this.at(p[i]!)); this.nor.push(...this.dir(many ? (n as V[])[i]! : (n as V))); this.mat.push(mat); this.glow.push(glow[i]!); this.win.push(win); this.part.push(this.P); this.floor.push(this.F); this.soft.push(soft); }
  }
  /** A block standing on y, centred on x and z. `cut` lists sides that nobody can see. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, mat: number, o: { win?: FaceWin; cut?: string; glow?: number } = {}) {
    const a = x - w / 2, b = x + w / 2, e = y + h, f = z - d / 2, g = z + d / 2, cut = o.cut ?? "", W = o.win ?? {}, k = o.glow ?? 1;
    const lit = (i: number | undefined, v: [number, number, number, number]): [number, [number, number, number, number]] => (i === undefined ? [-1, [0, 0, 0, 0]] : [i, v.map((n) => n * k) as [number, number, number, number]]);
    if (!cut.includes("f")) this.quad([[a, y, g], [b, y, g], [b, e, g], [a, e, g]], [0, 0, 1], mat, ...lit(W.pz, [0.5, 0.5, 0.1, 0.1]));
    if (!cut.includes("k")) this.quad([[b, y, f], [a, y, f], [a, e, f], [b, e, f]], [0, 0, -1], mat);
    if (!cut.includes("r")) this.quad([[b, y, g], [b, y, f], [b, e, f], [b, e, g]], [1, 0, 0], mat, ...lit(W.px, [0.3, 1, 1, 0.3]));
    if (!cut.includes("l")) this.quad([[a, y, f], [a, y, g], [a, e, g], [a, e, f]], [-1, 0, 0], mat, ...lit(W.nx, [1, 0.3, 0.3, 1]));
    if (!cut.includes("t")) this.quad([[a, e, g], [b, e, g], [b, e, f], [a, e, f]], [0, 1, 0], mat, ...lit(W.py, [0.35, 0.35, 1, 1]));
    if (!cut.includes("b")) this.quad([[a, y, f], [b, y, f], [b, y, g], [a, y, g]], [0, -1, 0], mat, ...lit(W.ny, [1, 1, 0.4, 0.4]));
  }
  /** A large flat top split into tiles, so that shadows in the corners have room to fade. */
  floorGrid(x0: number, x1: number, z0: number, z1: number, y: number, step: number, mat: number, lobby = false) {
    const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step));
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const a = x0 + ((x1 - x0) * i) / nx, b = x0 + ((x1 - x0) * (i + 1)) / nx, c = z0 + ((z1 - z0) * k) / nz, d = z0 + ((z1 - z0) * (k + 1)) / nz, g = (z: number) => (lobby && z > -0.3 ? Math.max(0, 1 - Math.max(0, z) / 2.4) * 0.5 : 0);
      this.quad([[a, y, d], [b, y, d], [b, y, c], [a, y, c]], [0, 1, 0], mat, lobby ? ROW.lobby : -1, [g(d), g(d), g(c), g(c)]);
    }
  }
  wallGrid(x0: number, x1: number, y0: number, y1: number, z: number, step: number, mat: number) {
    const nx = Math.max(1, Math.round((x1 - x0) / step)), ny = Math.max(1, Math.round((y1 - y0) / step));
    for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) { const a = x0 + ((x1 - x0) * i) / nx, b = x0 + ((x1 - x0) * (i + 1)) / nx, c = y0 + ((y1 - y0) * k) / ny, d = y0 + ((y1 - y0) * (k + 1)) / ny; this.quad([[a, c, z], [b, c, z], [b, d, z], [a, d, z]], [0, 0, 1], mat); }
  }
  /** A round body from r0 at the foot to r1 at the top; seg sides, smooth unless flat. */
  tube(x: number, y: number, z: number, r0: number, r1: number, h: number, seg: number, mat: number, o: { cap?: boolean; flat?: boolean; from?: number; to?: number; win?: number; glow?: number } = {}) {
    const from = o.from ?? 0, to = o.to ?? Math.PI * 2, slope = (r0 - r1) / h, l = Math.hypot(1, slope), n = (a: number): V => [Math.sin(a) / l, slope / l, Math.cos(a) / l], p = (a: number, r: number, yy: number): V => [x + Math.sin(a) * r, yy, z + Math.cos(a) * r];
    for (let i = 0; i < seg; i++) {
      const a = from + ((to - from) * i) / seg, b = from + ((to - from) * (i + 1)) / seg, m = (a + b) / 2, g = o.glow ?? 0;
      this.quad([p(a, r0, y), p(b, r0, y), p(b, r1, y + h), p(a, r1, y + h)], o.flat ? n(m) : [n(a), n(b), n(b), n(a)], mat, o.win ?? -1, [g, g, g, g]);
      if (o.cap && i % 2 === 0) { const c = from + ((to - from) * Math.min(seg, i + 2)) / seg; this.quad([[x, y + h, z], p(a, r1, y + h), p(b, r1, y + h), p(c, r1, y + h)], [0, 1, 0], mat); }
    }
  }
  /** Flat ring, for the tops of drums and cornices. */
  ring(x: number, y: number, z: number, r0: number, r1: number, seg: number, mat: number) {
    const p = (a: number, r: number): V => [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
    for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2; this.quad([p(a, r1), p(b, r1), p(b, r0), p(a, r0)], [0, 1, 0], mat); }
  }
  /** Four sloping sides from one rectangle to a smaller one above. */
  hip(x: number, y: number, z: number, w0: number, d0: number, w1: number, d1: number, h: number, mat: number, top = true) {
    const a = w0 / 2, b = d0 / 2, c = w1 / 2, e = d1 / 2, u = y + h, side = (rx: number, rz: number): V => { const k = rx ? a - c : b - e, l = Math.hypot(h, k); return [(rx * h) / l, k / l, (rz * h) / l]; };
    this.quad([[x - a, y, z + b], [x + a, y, z + b], [x + c, u, z + e], [x - c, u, z + e]], side(0, 1), mat); this.quad([[x + a, y, z - b], [x - a, y, z - b], [x - c, u, z - e], [x + c, u, z - e]], side(0, -1), mat);
    this.quad([[x + a, y, z + b], [x + a, y, z - b], [x + c, u, z - e], [x + c, u, z + e]], side(1, 0), mat); this.quad([[x - a, y, z - b], [x - a, y, z + b], [x - c, u, z + e], [x - c, u, z - e]], side(-1, 0), mat);
    if (top && c > 0.01) this.quad([[x - c, u, z + e], [x + c, u, z + e], [x + c, u, z - e], [x - c, u, z - e]], [0, 1, 0], mat);
  }
  /** Flat shape with a thickness, given by its outline in x and y; used for the corners above arched windows. */
  strip(points: [number, number][], edge: (x: number, y: number) => [number, number], z0: number, z1: number, mat: number, win = -1) {
    for (let i = 0; i + 1 < points.length; i++) {
      const [ax, ay] = points[i]!, [bx, by] = points[i + 1]!, [cx, cy] = edge(bx, by), [dx, dy] = edge(ax, ay);
      this.quad([[ax, ay, z1], [bx, by, z1], [cx, cy, z1], [dx, dy, z1]], [0, 0, 1], mat);
      const nx = by - ay, ny = -(bx - ax), l = Math.hypot(nx, ny) || 1; this.quad([[ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1]], [nx / l, ny / l, 0], mat, win, [1, 1, 0.35, 0.35]);
    }
  }
  window(x: number, y: number, z: number, w: number, h: number, row: number, kind: number) { const p = this.at([x, y, z]); this.windows.push([p[0], p[1], p[2], this.yaw, w, h, row, kind, rnd(), this.P, this.F]); }
  shrub(x: number, y: number, z: number, s: number, leaf: number, n: number) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, b = Math.acos(rnd()), out: V = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)], r = s * (0.7 + rnd() * 0.3), c: V = [x + out[0] * r, y + out[1] * r, z + out[2] * r]; this.leafAt(c, out, 0.035 + rnd() * 0.03, leaf);
    }
  }
  private leafAt(c: V, out: V, size: number, leaf: number) {
    let face = norm([out[0] * 0.6 + rnd() - 0.5, out[1] * 0.6 + rnd() - 0.5, out[2] * 0.6 + 0.5 + rnd() * 0.5]); if (face[2] < 0.15) face = norm([face[0], face[1], 0.3]);
    const u = norm(cross([0.3, 1, 0.2], face)), v = cross(face, u), k = (p: number, q: number): V => [c[0] + (u[0] * p + v[0] * q) * size, c[1] + (u[1] * p + v[1] * q) * size, c[2] + (u[2] * p + v[2] * q) * size];
    this.quad([k(0, -1.1), k(0.75, 0), k(0, 1.1), k(-0.75, 0)], out, leaf, -1, [0, 0, 0, 0], 1);
  }
  /** A tree of real branches with loose leaves around their ends. */
  tree(x: number, y: number, z: number, s: number, leaf: number, leaves: number) {
    const ends: V[] = [], limb = (p: V, dir: V, len: number, r: number, depth: number) => {
      const q: V = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len]; const ux: V = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : norm([dir[2], 0, -dir[0]]), uz = cross(dir, ux), seg = depth > 1 ? 5 : 3;
      for (let i = 0; i < seg; i++) { const f = (a: number, o: V, rr: number): V => [o[0] + (ux[0] * Math.cos(a) + uz[0] * Math.sin(a)) * rr, o[1] + (ux[1] * Math.cos(a) + uz[1] * Math.sin(a)) * rr, o[2] + (ux[2] * Math.cos(a) + uz[2] * Math.sin(a)) * rr], a = (-i / seg) * 6.2832, b = (-(i + 1) / seg) * 6.2832, n = (t: number): V => f(t, [0, 0, 0], 1); this.quad([f(a, p, r), f(b, p, r), f(b, q, r * 0.68), f(a, q, r * 0.68)], [n(a), n(b), n(b), n(a)], M.bark, -1, [0, 0, 0, 0], 1); }
      if (depth <= 0) { ends.push(q); return; }
      const n = depth > 1 ? 4 : 3, spin = rnd() * 6.28; for (let i = 0; i < n; i++) { const a = spin + (i / n) * 6.283 + rnd() * 0.5, up = depth > 1 ? 0.8 + rnd() * 0.5 : 0.1 + rnd() * 1.5, out = 0.55 + rnd() * 0.3; limb(q, norm([dir[0] * 0.4 + Math.cos(a) * out, up, dir[2] * 0.4 + Math.sin(a) * out]), len * (0.6 + rnd() * 0.18), r * 0.62, depth - 1); }
    };
    limb([x, y, z], [0, 1, 0], 0.95 * s, 0.045 * s, 2);
    const mid: V = [x, y + 1.6 * s, z];
    for (let i = 0; i < leaves; i++) {
      const e = ends[Math.floor(rnd() * ends.length)]!, spread = 0.42 * s, r = Math.cbrt(rnd()) * spread, a = rnd() * 6.283, b = Math.acos(rnd() * 2 - 1), c: V = [e[0] + Math.sin(b) * Math.cos(a) * r, e[1] + Math.cos(b) * r * 1.05, e[2] + Math.sin(b) * Math.sin(a) * r];
      this.leafAt(c, norm([c[0] - mid[0] + (rnd() - 0.5) * 0.3, c[1] - mid[1] + 0.22 * s, c[2] - mid[2] + (rnd() - 0.5) * 0.3]), (0.036 + rnd() * 0.032) * (0.7 + s * 0.4), leaf);
    }
  }
}
export const norm = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
