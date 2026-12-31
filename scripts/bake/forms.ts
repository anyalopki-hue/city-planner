/** Things that are built floor by floor: goals, earnings, regular payments, neighbours. */
import { type Kit, M, ROW, rnd, srand } from "./kit.ts";
import { bench, post } from "./city.ts";
import { block, BW, cornice, facade, ground, hut, lantern, type Look, mast, roof } from "./parts.ts";

export const KINDS = ["tower", "rotunda", "arch", "lighthouse"] as const;
export const GOAL_FLOORS = 12, EARN_FLOORS = 24;
const lime: Look = { type: "deco", wall: M.stone, trim: M.trim, infill: M.dark }, pale: Look = { type: "grid", wall: M.pale, trim: M.trim, infill: M.pale }, glassy: Look = { type: "curtain", wall: M.dark, trim: M.metal, infill: M.smoke };

/** A stone island in the water: steps, paving, trees, two lamps. */
export function plaza(k: Kit, w: number, d: number, trees: boolean, seed = 5) {
  srand(seed); k.floorGrid(-w / 2, w / 2, -d / 2, d / 2, 0, 0.42, M.pave); k.wallGrid(-w / 2, w / 2, -1.5, 0, d / 2, 0.6, M.quay);
  for (const e of [-1, 1]) { k.push((e * w) / 2, 0, 0, (e * Math.PI) / 2); k.wallGrid(-d / 2, d / 2, -1.5, 0, 0, 0.6, M.quay); k.pop(); k.box(e * (w / 2 - 0.18), 0, 0, 0.36, 0.09, d, M.trim, { cut: "b" }); } k.box(0, 0, d / 2 - 0.18, w, 0.09, 0.36, M.trim, { cut: "b" });
  for (let i = 0; i < 3; i++) k.box(0, -0.42 - i * 0.24, d / 2 + 0.2 + i * 0.4, 5.2, 0.24, 0.5 + i * 0.02, M.trim, { cut: "bk" });
  if (trees) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const x = e * (w / 2 - 1.1), z = d / 2 - 1.2 - i * (d / 3.4); k.box(x, 0, z, 0.7, 0.012, 0.7, M.bark, { cut: "b" }); k.tree(x, 0, z, 1.1 + rnd() * 0.3, M.leaf, 620); }
  for (const e of [-1, 1]) { post(k, e * (w / 2 - 2.6), 0, d / 2 - 0.9); bench(k, e * (w / 2 - 3.6), 0, d / 2 - 0.95); }
}
/** Bronze frame of a floor that is still to come. */
function frame(k: Kit, w: number, d: number, y: number, h: number, nx: number, nz: number, z = 0, x = 0) {
  const t = 0.05; for (let i = 0; i <= nx; i++) for (const e of [-1, 1]) k.box(x + (i / nx - 0.5) * (w - t), y, z + e * (d / 2 - t / 2), t, h, t, M.metal, { cut: "tb" }); for (let i = 1; i < nz; i++) for (const e of [-1, 1]) k.box(x + e * (w / 2 - t / 2), y, z + (i / nz - 0.5) * (d - t), t, h, t, M.metal, { cut: "tb" });
  for (const e of [-1, 1]) { k.box(x, y + h - t, z + e * (d / 2 - t / 2), w, t, t * 1.4, M.metal); k.box(x + e * (w / 2 - t / 2), y + h - t, z, t * 1.4, t, d, M.metal); }
}
function hoop(k: Kit, r: number, y: number, h: number, n: number, r1 = r) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; k.tube(Math.sin(a) * r, y, Math.cos(a) * r, 0.03, 0.03, h, 5, M.metal); } k.tube(0, y + h - 0.05, 0, r1 + 0.03, r1 + 0.03, 0.05, 40, M.metal); }

/** Twelve floors and a crown. `bones` draws the frame instead of the finished floor. */
export function goal(k: Kit, kind: (typeof KINDS)[number], bones: boolean) {
  k.P = 1; const H = 0.98, floor = (i: number, draw: (y: number, row: number) => void) => { k.F = i + 1; draw(0.3 + i * H, ROW.goal + i); }, top = (draw: (y: number) => void) => { k.F = GOAL_FLOORS + 1; draw(0.3 + GOAL_FLOORS * H); }, N = GOAL_FLOORS;
  if (!bones) { k.F = 0; k.P = 0; if (kind === "arch") k.box(0, 0, 0, 8.4, 0.3, 4.2, M.trim, { cut: "b" }); else k.tube(0, 0, 0, 4, 3.85, 0.3, 64, M.trim, { cap: true }); k.P = 1; }
  if (kind === "tower") {
    const size = (i: number): [number, number, number, number] => (i < 5 ? [5, 4.2, 5, 4] : i < 9 ? [4, 3.4, 4, 3] : [3, 2.6, 3, 2]);
    for (let i = 0; i < N; i++) floor(i, (y, row) => { const [w, d, nx, nz] = size(i), next = i + 1 < N ? size(i + 1) : [0, 0]; if (bones) return frame(k, w, d, y, H, nx, nz); block(k, w, d, d / 2, { cols: nx, rows: 1, y, bw: (w - 0.06) / nx, bh: H, look: lime, fine: true, row: () => row, kind: 0 }, nz); if (next[0] !== w) { k.box(0, y + H - 0.04, 0, w + 0.1, 0.1, d + 0.1, M.trim); roof(k, 0, y + H + 0.06, 0, w, d, lime, 0.18); } });
    if (!bones) top((y) => { k.box(0, y + 0.1, 0, 2.2, 0.5, 1.9, M.stone); k.box(0, y + 0.6, 0, 2.3, 0.07, 2, M.trim); lantern(k, 0, y + 0.67, 0, 0.62, 0.7, ROW.lit); });
  } else if (kind === "rotunda") {
    const R = (i: number) => (i < 4 ? 3.1 : i < 8 ? 2.45 : 1.8), seg = 48;
    for (let i = 0; i < N; i++) floor(i, (y, row) => {
      const r = R(i), n = i < 4 ? 20 : i < 8 ? 16 : 12, base = i % 4 === 0, cap = i % 4 === 3; if (bones) return hoop(k, r, y, H, n);
      k.tube(0, y, 0, r - 0.45, r - 0.45, H, seg, M.stone); for (let j = 0; j < n; j++) { const a = ((j + 0.5) / n) * 6.2832; k.tube(Math.sin(a) * (r - 0.12), y, Math.cos(a) * (r - 0.12), 0.115, 0.108, H, 12, M.trim, { win: row, glow: 0.14 }); if (base) k.tube(Math.sin(a) * (r - 0.12), y, Math.cos(a) * (r - 0.12), 0.16, 0.13, 0.12, 12, M.trim); if (cap) k.tube(Math.sin(a) * (r - 0.12), y + H - 0.34, Math.cos(a) * (r - 0.12), 0.115, 0.17, 0.12, 12, M.trim); }
      for (let j = 0; j < n; j++) { const a = (j / n) * 6.2832; if (Math.cos(a) < -0.2) continue; k.push(Math.sin(a) * (r - 0.43), 0, Math.cos(a) * (r - 0.43), a); k.window(0, y + H * 0.48, 0, ((r - 0.45) * 6.2832) / n * 0.62, H * 0.74, row, 0); k.pop(); }
      if (cap) { for (const [o, h, a] of [[0.04, 0.22, 0], [0.16, 0.08, 0.22]] as const) { k.tube(0, y + H - 0.22 + a, 0, r + o, r + o, h, 64, M.trim); } k.ring(0, y + H + 0.08, 0, 0, r + 0.16, 64, M.trim); k.tube(0, y + H - 0.22, 0, r - 0.3, r + 0.04, 0.001, 64, M.trim); }
    });
    if (!bones) top((y) => { const r = 1.75; for (let i = 0; i < 9; i++) { const a = (i / 9) * 1.45, b = ((i + 1) / 9) * 1.45; k.tube(0, y + 0.08 + Math.sin(a) * r, 0, Math.cos(a) * r, Math.cos(b) * r, (Math.sin(b) - Math.sin(a)) * r, 40, M.dark); } for (let j = 0; j < 12; j++) { const t = (j / 12) * 6.2832; for (let i = 0; i < 6; i++) { const a = (i / 6) * 1.4; k.box(Math.sin(t) * Math.cos(a) * r, y + 0.08 + Math.sin(a) * r, Math.cos(t) * Math.cos(a) * r, 0.05, 0.3, 0.05, M.metal, { cut: "b" }); } } lantern(k, 0, y + r * 0.98, 0, 0.3, 0.4, ROW.lit); });
  } else if (kind === "arch") {
    const W = 7, D = 2.9, r = 1.75, spring = 5;
    for (let i = 0; i < N; i++) floor(i, (y, row) => {
      const yy = y - 0.3, open = (h: number) => (h < spring * H ? r : h < spring * H + r ? Math.sqrt(Math.max(0, r * r - (h - spring * H) ** 2)) : 0);
      if (bones) { const o = open(yy + H / 2); if (o < 0.2) return frame(k, W, D, y, H, 6, 2); for (const e of [-1, 1]) frame(k, W / 2 - o, D, y, H, 2, 2, 0, e * (o + (W / 2 - o) / 2)); return; }
      if (open(yy) < 0.2) k.box(0, y, 0, W, H, D, M.stone, { cut: "tb" });
      else if (open(yy + H) === r) for (const e of [-1, 1]) k.box(e * (r + (W / 2 - r) / 2), y, 0, W / 2 - r, H, D, M.stone, { cut: "tb", win: e < 0 ? { px: row } : { nx: row }, glow: 0.4 });
      else {
        // The curved part: smooth stone under the arch and a moulded band around it.
        const ys = Array.from({ length: 13 }, (_, q) => yy + (H * q) / 12), curve = ys.map((h): [number, number] => [open(h), 0.3 + h]).filter(([o], q, all) => q === 0 || all[q - 1]![0] > 0), rad = ([px, py]: [number, number], o: number): [number, number] => { const cy = 0.3 + spring * H, l = Math.hypot(px, py - cy) || 1; return [(px / l) * (r + o), cy + ((py - cy) / l) * (r + o)]; };
        for (const e of [-1, 1]) {
          const pts = curve.map(([o, h]): [number, number] => [e * o, h]); if (e > 0) pts.reverse(); k.strip(pts, (_x, h) => [(e * W) / 2, h], -D / 2, D / 2, M.stone, row); k.strip(pts, (px, py) => rad([px, py], 0.24), D / 2, D / 2 + 0.07, M.trim); k.box(e * (W / 2 - 0.02), y, 0, 0.04, H, D, M.stone, { cut: "tbf" });
        }
        if (open(yy + H) < 0.2) { k.box(0, 0.3 + spring * H + r, 0, W, yy + H - spring * H - r, D, M.stone, { cut: "t" }); k.box(0, 0.3 + spring * H + r - 0.06, D / 2 + 0.05, 0.3, 0.42, 0.18, M.trim); }
      }
      if (i < 5) for (const e of [-1, 1]) { for (const q of [-0.62, 0.62]) k.tube(e * 2.62 + q, y, D / 2 + 0.12, 0.13, 0.125, H, 14, M.trim, { win: row, glow: 0.1 }); if (i > 0 && i < 4) { k.box(e * 2.62, y + 0.06, D / 2 + 0.02, 0.62, H - 0.12, 0.05, M.trim, { cut: "k" }); k.window(e * 2.62, y + H / 2, D / 2 + 0.06, 0.42, H - 0.36, row, 0); } }
      if (i === 4) for (const e of [-1, 1]) { k.box(e * 2.62, y + H - 0.2, 0, 1.9, 0.12, D + 0.5, M.trim); k.box(e * 2.62, y + H - 0.08, 0, 2.04, 0.08, D + 0.64, M.trim); }
      if (i === 8) cornice(k, 0, y + 0.1, 0, W, D, M.trim, 0.8);
      if (i > 8 && i < 11) { k.push(0, 0, D / 2 + 0.03); facade(k, { cols: 7, rows: 1, y, bw: W / 7, bh: H, look: { ...lime, type: "arcade", infill: M.stone }, fine: true, row: () => row }); k.pop(); }
      if (i === 11) cornice(k, 0, y + 0.42, 0, W, D, M.trim, 0.9);
    });
    if (!bones) top((y) => { k.box(0, y, 0, W * 0.8, 0.34, D * 0.8, M.trim); k.box(0, y + 0.34, 0, W * 0.6, 0.24, D * 0.6, M.stone); lantern(k, 0, y + 0.58, 0, 0.5, 0.6, ROW.lit); });
  } else {
    const R = (h: number) => 2.05 - 1.05 * (h / N) ** 0.8;
    for (let i = 0; i < N; i++) floor(i, (y, row) => {
      const a = R(i), b = R(i + 1); if (bones) return hoop(k, a, y, H, 14, b); k.tube(0, y, 0, a, b, H, 56, i % 4 === 3 ? M.trim : M.stone); if (i % 4 === 3) k.tube(0, y + H - 0.09, 0, b + 0.07, b + 0.07, 0.09, 56, M.trim, { cap: false });
      for (const q of [-0.62, 0, 0.62]) { const t = q + (i % 2) * 0.31 - 0.15; k.push(Math.sin(t) * (a - 0.02), 0, Math.cos(t) * (a - 0.02), t); const w = 0.3, h = 0.56, yy = y + 0.2; for (const e of [-1, 1]) k.box(e * (w / 2 + 0.04), yy, 0.02, 0.07, h, 0.1, M.trim, { win: e < 0 ? { px: row } : { nx: row } }); k.box(0, yy + h, 0.03, w + 0.24, 0.07, 0.14, M.trim); k.box(0, yy - 0.06, 0.03, w + 0.2, 0.06, 0.16, M.trim, { win: { py: row } }); k.window(0, yy + h / 2, 0.03, w, h, row, 0); k.pop(); }
      if (i === 0) { k.box(0, y, a + 0.05, 0.9, 0.95, 0.3, M.trim); k.window(0, y + 0.42, a + 0.21, 0.5, 0.82, row, 2); }
    });
    if (!bones) top((y) => { k.tube(0, y, 0, 1.0, 1.5, 0.26, 48, M.trim); k.tube(0, y + 0.26, 0, 1.52, 1.52, 0.08, 48, M.trim); k.ring(0, y + 0.34, 0, 0, 1.52, 48, M.trim); for (let j = 0; j < 40; j++) { const a = (j / 40) * 6.2832; k.tube(Math.sin(a) * 1.44, y + 0.34, Math.cos(a) * 1.44, 0.011, 0.011, 0.4, 4, M.metal); } k.tube(0, y + 0.72, 0, 1.46, 1.46, 0.03, 48, M.metal); lantern(k, 0, y + 0.34, 0, 0.78, 1.05, ROW.lit); });
  }
  k.P = 0; k.F = 0;
}
/** Earnings: six slim towers, one per month. */
export const EARN_X = [-7.6, -4.56, -1.52, 1.52, 4.56, 7.6];
export function earnings(k: Kit) {
  const w = 1.8, d = 1.9, h = 0.42;
  EARN_X.forEach((x, t) => {
    k.push(x, 0, 0); k.P = 0; k.F = 0; k.box(0, 0, 0, w + 0.5, 0.12, d + 0.5, M.trim, { cut: "b" }); k.P = 3 + t;
    for (let i = 0; i < EARN_FLOORS; i++) { k.F = i + 1; const y = 0.12 + i * h, row = ROW.earn + t; block(k, w, d, d / 2, { cols: 3, rows: 1, y, bw: (w - 0.06) / 3, bh: h, look: t % 2 ? { ...pale, wall: M.stone, infill: M.stone } : { ...pale, wall: M.trim, infill: M.trim }, fine: false, row: () => row, kind: 0 }, 3); }
    k.F = 100; k.floorGrid(-w / 2, w / 2, -d / 2, d / 2, 0.12, 0.5, M.roof); k.box(0, 0.12, 0, w + 0.1, 0.09, d + 0.1, M.trim); k.box(0.2, 0.2, -0.2, 0.7, 0.32, 0.7, M.dark); k.pop();
  }); k.P = 0; k.F = 0;
}
/** Regular payments: a small house, one window for each payment. */
export function bills(k: Kit) {
  const cols = 4, rows = 3, look: Look = { type: "arcade", wall: M.stone, trim: M.trim, infill: M.stone }, bw = 1.5, bh = 1.55, w = cols * bw + 0.06, d = 4.4, base = 1.5;
  ground(k, cols, w, d, d / 2, base, look, 0, 1); block(k, w, d, d / 2, { cols, rows, y: base, bw, bh, look, fine: true, row: (c, r) => ROW.bills + (rows - 1 - r) * cols + c }, 3); const y = base + rows * bh; cornice(k, 0, y, 0, w, d, M.trim, 1); k.push(0, 0.38, 0); roof(k, 0, y, 0, w, d, look, 0.16); k.pop(); hut(k, 1.2, y + 0.4, -0.4, 1.3, 0.8, 1.3, look);
}
/** Six town houses across the water, one window for each neighbour. */
export const HOUSE_X = [-7.9, -4.74, -1.58, 1.58, 4.74, 7.9];
export function houses(k: Kit) {
  const walls = [M.stone, M.wood, M.trim, M.dark, M.pale, M.wood];
  HOUSE_X.forEach((x, i) => { const look: Look = { type: i % 2 ? "arcade" : "loft", wall: walls[i]!, trim: M.trim, infill: walls[i]! }, w = 2.9, d = 3.6, rows = 2 + (i % 3 === 1 ? 1 : 0), bh = 1.5; k.push(x, 0, 0); ground(k, 2, w, d, d / 2, 1.5, look, 0, i % 2); block(k, w, d, d / 2, { cols: 1, rows, y: 1.5, bw: w - 0.06, bh, look, fine: true, row: (_, r) => (r === rows - 1 ? ROW.house + i : -1) }, 2); const y = 1.5 + rows * bh; cornice(k, 0, y, 0, w, d, M.trim, 0.8); k.push(0, 0.32, 0); roof(k, 0, y, 0, w, d, look, 0.12); k.pop(); k.box(w * 0.3, y + 0.3, -0.6, 0.4, 0.9, 0.6, M.wood); k.pop(); });
}
void BW;
