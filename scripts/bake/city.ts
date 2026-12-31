/** Two rows of twelve month buildings. Every day is one real window; the 29th, 30th and 31st often sit in the crown. */
import { type Kit, M, ROW, rnd, srand } from "./kit.ts";
import { TIERS } from "../../src/client/world/tiers.ts";
import { BH, block, BW, cornice, facade, ground, hut, lantern, type Look, mansard, mast, pergola, plant, roof, tank, type Type } from "./parts.ts";

interface Plan { type: Type; wall: number; trim: number; infill: number; d: number; base: number; crown: string; gap: number; out?: number; arch?: boolean }
const p = (type: Type, wall: number, trim: number, infill: number, d: number, crown: string, gap: number, more: Partial<Plan> = {}): Plan => ({ type, wall, trim, infill, d, crown, gap, base: 1.5, ...more });
const { stone, trim, dark, metal, pale } = M;
export type Style = "newyork" | "harbor";
export const PLANS: Record<Style, Plan[]> = {
  newyork: [
    p( "deco", stone, trim, dark, 4.6, "steps", 1.1),
    p( "loft", M.wood, trim, M.wood, 4.2, "mansard", 0.7, { base: 1.6 }),
    p( "deco", trim, pale, stone, 4, "lantern", 0.8, { base: 1.8 }),
    p( "loft", stone, trim, stone, 4.8, "garden", 1.2, { arch: true }),
    p( "grid", pale, pale, pale, 5, "terrace", 0.7),
    p( "curtain", dark, metal, M.smoke, 4.6, "screen", 1.3, { base: 1.8 }),
    p( "arcade", stone, trim, stone, 4.4, "cornice", 0.7),
    p( "balcony", pale, trim, pale, 4.8, "hut", 1.2),
    p( "loft", dark, stone, dark, 4.6, "tank", 0.7, { arch: true }),
    p( "deco", M.wood, trim, M.wood, 4.8, "tank", 1.1),
    p( "curtain", dark, metal, M.smoke, 3.9, "spire", 0.8, { base: 2 }),
    p( "arcade", trim, pale, trim, 4.8, "dome", 1.2, { base: 1.7 }),
  ],
  harbor: [
    p( "grid", pale, pale, pale, 4.6, "hut", 1.4), p( "balcony", pale, trim, pale, 4.6, "leap", 1.3), p( "curtain", dark, metal, M.smoke, 4, "screen", 1.2, { base: 2 }),
    p( "balcony", trim, pale, trim, 4.8, "garden", 1.4), p( "curtain", dark, metal, M.smoke, 4.8, "terrace", 1.1), p( "grid", stone, trim, stone, 4.8, "garden", 1.5),
    p( "grid", dark, dark, dark, 4, "spire", 1.1, { base: 2 }), p( "balcony", pale, trim, pale, 5, "terrace", 1.4), p( "curtain", dark, metal, M.smoke, 4.6, "garden", 1.2),
    p( "grid", trim, pale, trim, 5, "terrace", 1.3), p( "arcade", pale, pale, pale, 4.6, "hut", 1.3), p( "curtain", dark, metal, M.smoke, 4.6, "spire", 1.4),
  ],
};
const LEAF = [0, 0, M.blossom, M.blossom, M.leaf, M.leaf, M.leaf, M.leaf, M.amber, M.amber, M.amber, 0], COUNT = [0, 0, 300, 520, 640, 700, 700, 700, 640, 500, 170, 0];
export interface Spot { m: number; x: number; w: number; h: number; d: number }

export function city(k: Kit, style: Style) {
  const spots: Spot[] = []; let x = 0; srand(77);
  const plans = PLANS[style].map((q, i) => ({ ...q, tiers: TIERS[style][i]! })), widths = plans.map((q) => q.tiers[0]![0] * BW + 0.06), total = plans.reduce((n, q, i) => n + widths[i]! + q.gap, 0); x = -total / 2;
  plans.forEach((q, i) => {
    const m = i + 1, w = widths[i]!, look: Look = { type: q.type, wall: q.wall, trim: q.trim, infill: q.infill }, cx = x + q.gap / 2 + w / 2; x += w + q.gap; let y = q.base, day = 0, zf = 0, d = q.d, tw = w, h = 0;
    k.chunk(`m${m}`, () => {
      k.push(cx, 0, 0); ground(k, q.tiers[0]![0], w, d, 0, q.base, look);
      q.tiers.forEach(([cols, rows, back], t) => {
        const last = t === q.tiers.length - 1, first = day, nw = cols * BW + 0.06; zf -= back; d -= back; if (t) d = Math.max(2.4, d - 0.2);
        if (t) roof(k, 0, y, zf + back - (d + back) / 2, tw, d + back, look, 0.3); tw = nw;
        block(k, nw, d, zf, { cols, rows, y, look, fine: true, arch: q.arch && last, row: (c, r) => (m - 1) * 31 + first + r * cols + c }, Math.max(2, Math.round(d / 1.25)));
        day += cols * rows; y += rows * BH;
      });
      h = crown(k, q, look, tw, d, zf, y, (m - 1) * 31 + day); k.pop();
      if (day + (["mansard", "leap", "steps", "lantern", "dome"].includes(q.crown) && day < 31 ? 1 : 0) < [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][i]!) throw new Error(`month ${m} has ${day} windows`);
      // Street trees in the colours of the month, set in pits along the kerb.
      const trees = Math.max(2, Math.round(w / 2.1)); for (let a = 0; a < trees; a++) { const tx = cx + ((a + 0.5) / trees - 0.5) * (w + 0.4), tz = 2.15 + rnd() * 0.12; k.box(tx, 0, tz, 0.44, 0.012, 0.44, M.bark, { cut: "b" }); k.tree(tx, 0, tz, 0.68 + rnd() * 0.16, LEAF[i] || M.leaf, COUNT[i]!); }
    });
    spots.push({ m, x: cx, w, h, d: q.d });
  });
  k.chunk("street", () => street(k, total)); return { spots, span: total };
}
function crown(k: Kit, q: Plan, look: Look, w: number, d: number, zf: number, y: number, next: number) {
  const z = zf - d / 2, t = look.trim;
  const flat = (up = 0.28) => roof(k, 0, y + 0.02, z, w, d, look, up);
  switch (q.crown) {
    case "steps": { cornice(k, 0, y, z, w, d, t, 0.6); const a = y + 0.34; k.floorGrid(-w / 2, w / 2, z - d / 2, z + d / 2, a, 0.5, M.roof); for (const [s, h, at] of [[0.74, 0.55, 0], [0.5, 0.5, 0.55], [0.28, 0.45, 1.05]] as const) { k.box(0, a + at, z, w * s, h, d * s, look.wall); for (let i = 0; i <= 6; i++) k.box((i / 6 - 0.5) * w * s, a + at, z + (d * s) / 2 + 0.02, 0.09, h + 0.09, 0.08, t); k.box(0, a + at + h, z, w * s + 0.08, 0.06, d * s + 0.08, t); } mast(k, 0, a + 1.5, z, 1.7); return a + 3; }
    case "mansard": cornice(k, 0, y, z, w, d, t, 0.8); mansard(k, 0, y + 0.3, z, w + 0.05, d + 0.05, 1.25, 3, look, next); k.box(-w * 0.3, y + 1.4, z - 0.3, 0.42, 0.8, 0.8, M.wood); hut(k, w * 0.15, y + 1.6, z, 0.9, 0.4, 0.9, look); return y + 2.3;
    case "leap": flat(0.34); k.box(0, y, z + d / 2 - 0.75, 1.7, 1.2, 1.3, look.wall, { cut: "bf" }); k.push(0, 0, z + d / 2 - 0.1); facade(k, { cols: 1, rows: 1, y, bw: 1.4, look: { ...look, type: "grid" }, fine: true, row: () => next }); k.pop(); k.box(0, y + 1.2, z + d / 2 - 0.75, 2, 0.08, 1.7, t); pergola(k, w * 0.3, y, z, 1.8, 1.6); plant(k, -w * 0.3, y, z); return y + 1.5;
    case "lantern": { cornice(k, 0, y, z, w, d, t, 0.7); const a = y + 0.36, bw = 1.5; k.box(0, a, z, w * 0.86, 0.3, d * 0.86, look.wall); k.push(0, 0, z + d * 0.34); facade(k, { cols: 1, rows: 1, y: a + 0.3, bw, bh: 1.3, look: { ...look, type: "arcade" }, fine: true, row: () => next }); k.pop(); for (const e of [-1, 1]) k.box(e * (bw / 2 + 0.22), a + 0.3, z, 0.26, 1.3, d * 0.68, look.wall); k.box(0, a + 0.3, z - 0.2, bw, 1.3, d * 0.6, look.wall); k.box(0, a + 1.6, z, bw + 0.9, 0.1, d * 0.68 + 0.2, t); k.hip(0, a + 1.7, z, bw + 0.8, d * 0.7, 0.16, 0.16, 1.9, M.dark); mast(k, 0, a + 3.5, z, 0.9, 0.04); return a + 4.3; }
    case "garden": cornice(k, 0, y, z, w, d, t, look.type === "loft" ? 0.8 : 0.4); k.push(0, 0.3, 0); flat(0.2); k.pop(); pergola(k, w * 0.22, y + 0.32, z + d * 0.12, w * 0.4, d * 0.46); hut(k, -w * 0.28, y + 0.32, z - d * 0.12, 1.2, 0.8, 1.3, look); for (let i = 0; i < 7; i++) { const px = -w * 0.42 + (i / 6) * w * 0.84; k.box(px, y + 0.32, z + d / 2 - 0.34, 0.5, 0.18, 0.26, M.bark, { cut: "b" }); k.shrub(px, y + 0.48, z + d / 2 - 0.34, 0.2 + rnd() * 0.08, M.leaf, 46); } tank(k, -w * 0.3, y + 1.12, z - d * 0.12, 0.9); return y + 3;
    case "terrace": flat(0.24); pergola(k, 0, y, z, w * 0.66, d * 0.5); for (const e of [-1, 1]) k.shrub(e * w * 0.42, y + 0.1, z + d * 0.36, 0.2, M.leaf, 46); return y + 1;
    case "screen": { flat(0.12); for (let i = 0; i <= 28; i++) k.box((i / 28 - 0.5) * (w - 0.1), y, z + d / 2 - 0.12, 0.035, 0.95, 0.1, M.metal, { cut: "b" }); for (const e of [-1, 1]) for (let i = 0; i <= 18; i++) k.box(e * (w / 2 - 0.1), y, z + (i / 18 - 0.5) * (d - 0.24), 0.1, 0.95, 0.035, M.metal, { cut: "b" }); k.box(0, y + 0.95, z, w - 0.02, 0.05, d - 0.1, M.metal); k.box(0, y, z, w * 0.7, 0.7, d * 0.6, M.dark); return y + 1.1; }
    case "cornice": cornice(k, 0, y, z, w, d, t, 0.9); k.push(0, 0.34, 0); flat(0.16); k.pop(); hut(k, w * 0.12, y + 0.36, z - 0.2, 1.2, 0.7, 1.2, look); return y + 1.4;
    case "hut": flat(0.22); plant(k, 0, y, z, 0.6); return y + 0.6;
    case "tank": cornice(k, 0, y, z, w, d, t, 0.8); k.push(0, 0.3, 0); flat(0.18); k.pop(); tank(k, w * 0.2, y + 0.34, z - 0.1, 1.05); hut(k, -w * 0.24, y + 0.34, z - 0.2, 1.1, 0.75, 1.2, look); plant(k, -w * 0.02, y + 0.34, z + 0.7); return y + 2.6;
    case "spire": flat(0.1); for (const [s, h, at] of [[0.72, 0.8, 0], [0.46, 0.8, 0.8], [0.22, 0.7, 1.6]] as const) { k.box(0, y + at, z, w * s, h, d * s, M.smoke); const n = Math.round(w * s / 0.3); for (let i = 0; i <= n; i++) k.box((i / n - 0.5) * w * s, y + at, z + (d * s) / 2 + 0.03, 0.035, h + 0.08, 0.1, M.metal); k.box(0, y + at + h, z, w * s + 0.06, 0.04, d * s + 0.06, M.metal); } mast(k, 0, y + 2.3, z, 2.6, 0.08); return y + 4.9;
    case "dome": { cornice(k, 0, y, z, w, d, t, 0.9); const a = y + 0.36; mansard(k, 0, a, z, w + 0.05, d + 0.05, 1.1, 5, look, next); lantern(k, 0, a + 1.17, z, 0.62, 0.62, ROW.lobby); return a + 3.6; }
  }
  return y;
}
/** Pavement, kerb, quay wall, railing, lamps and benches along the water. */
function street(k: Kit, span: number) {
  const a = -span / 2 - 9, b = span / 2 + 9, edge = 5.1; k.floorGrid(a, b, -6.5, 3.1, 0, 0.42, M.pave, true); k.floorGrid(a, b, 3.1, edge, 0, 0.7, M.pave);
  k.box(0, -0.001, 3.1, b - a, 0.03, 0.1, M.trim, { cut: "bk" });
  k.wallGrid(a, b, -1.5, 0, edge, 0.7, M.quay); k.box((a + b) / 2, 0, edge - 0.18, b - a, 0.1, 0.44, M.trim, { cut: "b" });
  const n = Math.round((b - a) / 0.42); for (let i = 0; i <= n; i++) k.box(a + ((b - a) * i) / n, 0.1, edge - 0.18, i % 5 ? 0.018 : 0.045, 0.5, i % 5 ? 0.018 : 0.045, M.metal, { cut: "tb" }); k.box((a + b) / 2, 0.6, edge - 0.18, b - a, 0.035, 0.06, M.metal); k.box((a + b) / 2, 0.2, edge - 0.18, b - a, 0.015, 0.02, M.metal);
  const lamps = Math.round(span / 5.4); for (let i = 0; i < lamps; i++) { const x = -span / 2 + ((i + 0.5) / lamps) * span; post(k, x, 0, 4.1); if (i % 2) bench(k, x + 1.6, 0, 3.9); }
}
export function post(k: Kit, x: number, y: number, z: number) { k.tube(x, y, z, 0.07, 0.045, 0.22, 10, M.dark); k.tube(x, y + 0.22, z, 0.026, 0.02, 1.55, 8, M.dark); k.tube(x, y + 1.76, z, 0.03, 0.09, 0.05, 12, M.dark); k.tube(x, y + 1.81, z, 0.075, 0.095, 0.17, 12, M.lamp); k.tube(x, y + 1.98, z, 0.11, 0.02, 0.06, 12, M.dark); }
export function bench(k: Kit, x: number, y: number, z: number) { for (const e of [-0.42, 0.42]) k.box(x + e, y, z, 0.05, 0.17, 0.34, M.dark, { cut: "b" }); for (let i = 0; i < 4; i++) k.box(x, y + 0.17, z - 0.13 + i * 0.087, 1.1, 0.03, 0.07, M.wood); for (let i = 0; i < 2; i++) k.box(x, y + 0.27 + i * 0.1, z - 0.17, 1.1, 0.07, 0.025, M.wood); }

/** The rest of the city: plain, pale and far away. Outlines step back like real towers do. */
export function backdrop(k: Kit, style: Style) {
  srand(style === "newyork" ? 505 : 902);
  const tower = (x: number, z: number, w: number, h: number, d: number, kind: number) => {
    const part = (y: number, ww: number, hh: number, dd: number, ox = 0) => { const n = Math.max(1, Math.round(hh / 4)); for (let i = 0; i < n; i++) k.box(x + ox, y + (hh * i) / n, z, ww, hh / n, dd, M.far, { cut: i < n - 1 ? "ktb" : "kb" }); };
    if (kind === 1) { part(0, w, h * 0.55, d); part(h * 0.55, w * 0.74, h * 0.25, d * 0.74); part(h * 0.8, w * 0.46, h * 0.14, d * 0.46); k.hip(x, h * 0.94, z, w * 0.4, d * 0.4, 0.1, 0.1, h * 0.1, M.far); k.tube(x, h * 1.03, z, 0.12, 0.03, h * 0.14, 6, M.far); }
    else if (kind === 2) { part(0, w * 0.62, h * 1.12, d * 0.62); }
    else if (kind === 3) { part(0, w, h * 0.7, d); part(h * 0.7, w * 0.8, h * 0.18, d * 0.8); k.hip(x, h * 0.88, z, w * 0.8, d * 0.8, w * 0.2, d * 0.2, h * 0.16, M.far); }
    else if (kind === 4) { k.hip(x, 0, z, w * 0.9, d * 0.9, w * 0.55, d * 0.5, h * 1.08, M.far); }
    else if (kind === 5) { part(0, w * 0.5, h, d, -w * 0.3); part(0, w * 0.46, h * 0.82, d, w * 0.27); }
    else part(0, w, h, d);
  };
  // A close layer of ordinary houses, then the skyline with two peaks.
  for (let i = 0; i < 64; i++) { const x = -78 + (i / 63) * 156 + (rnd() - 0.5) * 1.4; tower(x, -13 - rnd() * 7, 2.4 + rnd() * 1.6, 5.5 + rnd() * 5, 3, rnd() > 0.72 ? 3 : 0); }
  for (let i = 0; i < 120; i++) { const x = (rnd() - 0.5) * 300, z = -40 - rnd() * 95, peak = Math.exp(-(((x + 34) / 26) ** 2)) + 0.85 * Math.exp(-(((x - 52) / 22) ** 2)); tower(x, z, 4 + rnd() * 4, 6 + rnd() * 7 + peak * (12 + rnd() * 18) * (style === "newyork" ? 1 : 0.7), 4 + rnd() * 3, Math.floor(rnd() * (style === "newyork" ? 6 : 3)) + (style === "newyork" ? 0 : rnd() > 0.5 ? 2 : 0)); }
}
