/** Façades, crowns and roof furniture shared by every building. */
import { type Kit, M, ROW, rnd } from "./kit.ts";

export type Type = "loft" | "deco" | "grid" | "curtain" | "balcony" | "arcade";
export interface Look { type: Type; wall: number; trim: number; infill: number }
export const BW = 1.1, BH = 1.08;
interface Face { cols: number; rows: number; y: number; look: Look; bw?: number; bh?: number; row?: (c: number, r: number) => number; fine?: boolean; arch?: boolean; kind?: number }
const SHAPE: Record<Type, { pier: number; sill: number; head: number; rec: number; out: number }> = {
  loft: { pier: 0.25, sill: 0.25, head: 0.1, rec: 0.2, out: 0.05 }, deco: { pier: 0.3, sill: 0.3, head: 0.06, rec: 0.24, out: 0.12 }, grid: { pier: 0.22, sill: 0.13, head: 0.1, rec: 0.36, out: 0 },
  curtain: { pier: 0.05, sill: 0.16, head: 0.05, rec: 0.05, out: 0.2 }, balcony: { pier: 0.3, sill: 0.1, head: 0.14, rec: 0.24, out: 0 }, arcade: { pier: 0.27, sill: 0.24, head: 0.08, rec: 0.28, out: 0.04 },
};

/** One flat side of a building; its outer face lies on z = 0 and it is centred on x. */
export function facade(k: Kit, f: Face) {
  const bw = f.bw ?? BW, bh = f.bh ?? BH, s = SHAPE[f.look.type], { wall, trim, infill } = f.look, t = f.look.type, W = f.cols * bw, id = (c: number, r: number) => (c < 0 || r < 0 || c >= f.cols || r >= f.rows ? undefined : f.row?.(c, r)), scale = Math.min(1, bh / BH);
  const sill = s.sill * scale, head = s.head * scale, ww = bw - s.pier, wh = bh - sill - head;
  for (let r = 0; r < f.rows; r++) {
    const y = f.y + r * bh;
    for (let i = 0; i <= f.cols; i++) {
      const x = i * bw - W / 2, edge = i === 0 || i === f.cols, w = { px: id(i, r), nx: id(i - 1, r) };
      if (t === "curtain") { k.box(x, y, 0.06, s.pier, bh, 0.3, M.metal, { cut: "ktb", win: w, glow: 0.6 }); continue; }
      k.box(x, y, (s.out - s.rec) / 2, edge ? s.pier + 0.06 : s.pier, bh, s.rec + s.out, wall, { cut: "ktb", win: w });
      if (t === "deco" && f.fine) k.box(x, y, s.out + 0.03, 0.09, bh, 0.06, trim, { cut: "ktb" });
      if (t === "arcade" && f.fine) k.box(x, y + bh - head - ww / 2 - 0.08, s.out + 0.02, s.pier + 0.06, 0.07, 0.06, trim, { cut: "k" });
    }
    for (let c = 0; c < f.cols; c++) {
      const x = (c + 0.5) * bw - W / 2, me = id(c, r), low = id(c, r - 1), y0 = r ? y - head : y, sh = y + sill - y0, inset = t === "deco" ? 0.11 : t === "loft" ? 0.05 : 0;
      if (t === "curtain") { k.box(x, y0, -0.02, ww, sh, 0.1, M.smoke, { cut: "klr", win: { py: me, ny: low } }); k.box(x, y + sill - 0.03, 0.03, bw, 0.035, 0.16, M.metal, { cut: "klr", win: { py: me } }); }
      else {
        k.box(x, y0, (-inset - s.rec) / 2, ww, sh, s.rec - inset, infill, { cut: "klr", win: { py: me, ny: low } });
        if (f.fine) {
          if (t === "deco") for (const q of [-0.28, 0, 0.28]) k.box(x + q * ww, y0 + 0.03, -inset + 0.02, 0.035, sh - 0.06, 0.04, M.metal, { cut: "kb" });
          if (t === "loft") k.box(x, y0 + 0.06, -inset + 0.012, ww * 0.72, sh - 0.13, 0.03, infill, { cut: "k" });
          if (t !== "grid") k.box(x, y + sill - 0.035, 0.012 - s.rec / 2 + 0.03, ww + (t === "deco" ? 0 : 0.05), 0.05, s.rec + 0.08, trim, { cut: "k", win: { py: me } });
        }
      }
      const wy = y + sill, zz = -s.rec;
      k.window(x, wy + wh / 2, zz + 0.012, ww, wh, me ?? -1, f.kind ?? (me === undefined ? 1 : 0));
      if (f.fine) { const fr = 0.035, D = 0.07, zc = zz + D / 2; for (const e of [-1, 1]) k.box(x + e * (ww / 2 - fr / 2), wy, zc, fr, wh, D, M.metal, { cut: "ktb", win: e < 0 ? { px: me, pz: me } : { nx: me, pz: me }, glow: 0.8 }); k.box(x, wy, zc, ww, fr, D, M.metal, { cut: "klrb", win: { py: me, pz: me }, glow: 0.8 }); k.box(x, wy + wh - fr, zc, ww, fr, D, M.metal, { cut: "klrt", win: { ny: me, pz: me }, glow: 0.8 }); }
      if (t === "arcade" || (f.arch && r === f.rows - 1)) arch(k, x, wy + wh, ww, -s.rec, -inset, wall, me);
      if (t === "balcony" && (c + r) % 2 === 0 && f.fine) {
        const bd = 0.46, by = y + sill - 0.07; k.box(x, by, bd / 2, bw * 0.94, 0.07, bd, trim, { win: { py: me } });
        for (let b = 0; b <= 12; b++) k.box(x + (b / 12 - 0.5) * bw * 0.9, by + 0.07, bd - 0.03, 0.012, 0.32, 0.012, M.metal, { cut: "ktb" }); k.box(x, by + 0.38, bd - 0.03, bw * 0.92, 0.025, 0.035, M.metal);
        for (const e of [-1, 1]) { k.box(x + e * bw * 0.455, by + 0.38, bd / 2, 0.025, 0.025, bd, M.metal, { cut: "k" }); for (let b = 1; b < 4; b++) k.box(x + e * bw * 0.455, by + 0.07, (b / 4) * bd, 0.012, 0.32, 0.012, M.metal, { cut: "ktb" }); }
        if (rnd() > 0.55) k.shrub(x + (rnd() - 0.5) * 0.5, by + 0.13, bd * 0.62, 0.13, M.leaf, 26);
      }
    }
  }
  if (t !== "curtain") for (let c = 0; c < f.cols; c++) k.box((c + 0.5) * bw - W / 2, f.y + f.rows * bh - head, -s.rec / 2, ww, head, s.rec, wall, { cut: "klrt", win: { ny: id(c, f.rows - 1) } });
}
function arch(k: Kit, x: number, top: number, w: number, z0: number, z1: number, mat: number, win = -1) {
  const r = w / 2, n = 12, pts = Array.from({ length: n + 1 }, (_, i): [number, number] => { const a = Math.PI - (i / n) * Math.PI; return [x + Math.cos(a) * r, top - r + Math.sin(a) * r]; });
  k.strip(pts, (px) => [px, top + 0.001], z0, z1, mat, win);
}
/** Front and both visible sides of a storey block with a solid core that casts the shadow. */
export function block(k: Kit, w: number, d: number, zf: number, f: Face, side: number, x = 0) {
  const s = SHAPE[f.look.type], bh = f.bh ?? BH, H = f.rows * bh, bw = f.bw ?? BW;
  k.push(x, 0, zf); facade(k, f); k.pop();
  if (side > 0) for (const e of [-1, 1]) { k.push(x + (e * w) / 2, 0, zf - d / 2, (e * Math.PI) / 2); facade(k, { ...f, cols: side, bw: d / side, row: undefined, fine: false, kind: 1 }); k.pop(); }
  void bw; k.F && 0; k.box(x, f.y, zf - d / 2, w - s.rec * 2 - 0.1, H, d - s.rec * 2 - 0.1, M.roof, { cut: "tb" });
}
/** Flat roof with a parapet and a stone coping. */
export function roof(k: Kit, x: number, y: number, z: number, w: number, d: number, look: Look, up = 0.26) {
  k.floorGrid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y, 0.5, M.roof);
  if (up <= 0) return;
  for (const [cx, cz, cw, cd] of [[0, d / 2 - 0.05, w, 0.1], [0, -d / 2 + 0.05, w, 0.1], [w / 2 - 0.05, 0, 0.1, d - 0.2], [-w / 2 + 0.05, 0, 0.1, d - 0.2]] as const) { k.box(x + cx, y - 0.02, z + cz, cw, up, cd, look.wall); k.box(x + cx, y + up - 0.02, z + cz, cw + 0.06, 0.05, cd + 0.06, look.trim); }
}
export function cornice(k: Kit, x: number, y: number, z: number, w: number, d: number, mat: number, big = 1) {
  k.box(x, y, z, w + 0.1, 0.08 * big, d + 0.1, mat); k.box(x, y + 0.2 * big, z, w + 0.44 * big, 0.07, d + 0.44 * big, mat); k.box(x, y + 0.2 * big + 0.07, z, w + 0.54 * big, 0.07, d + 0.54 * big, mat); k.box(x, y + 0.08 * big, z, w + 0.06, 0.13 * big, d + 0.06, mat);
  const n = Math.round(w / 0.22); for (let i = 0; i < n; i++) k.box(x + ((i + 0.5) / n - 0.5) * w, y + 0.09 * big, z + d / 2 + 0.08 * big, 0.1, 0.11 * big, 0.16 * big, mat, { cut: "kt" });
  const m = Math.round(d / 0.22); for (const e of [-1, 1]) for (let i = 0; i < m; i++) k.box(x + e * (w / 2 + 0.08 * big), y + 0.09 * big, z + ((i + 0.5) / m - 0.5) * d, 0.16 * big, 0.11 * big, 0.1, mat, { cut: "kt" });
}
export function tank(k: Kit, x: number, y: number, z: number, s = 1) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(x + a * 0.3 * s, y, z + b * 0.3 * s, 0.045 * s, 0.7 * s, 0.045 * s, M.dark, { cut: "tb" });
  k.box(x, y + 0.34 * s, z, 0.66 * s, 0.035 * s, 0.03 * s, M.dark); k.box(x, y + 0.34 * s, z + 0.3 * s, 0.66 * s, 0.035 * s, 0.03 * s, M.dark); k.box(x, y + 0.68 * s, z, 0.86 * s, 0.06 * s, 0.86 * s, M.dark);
  k.tube(x, y + 0.74 * s, z, 0.43 * s, 0.4 * s, 0.86 * s, 22, M.wood); for (const h of [0.84, 1.08, 1.32, 1.52]) k.tube(x, y + h * s, z, 0.438 * s, 0.434 * s, 0.022 * s, 22, M.dark); k.tube(x, y + 1.6 * s, z, 0.5 * s, 0.03 * s, 0.34 * s, 22, M.dark);
}
export function hut(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, look: Look) { k.box(x, y, z, w, h, d, look.wall, { cut: "b" }); k.box(x, y + h, z, w + 0.08, 0.05, d + 0.08, look.trim); k.box(x - w * 0.2, y, z + d / 2 + 0.01, 0.24, 0.5, 0.03, M.metal, { cut: "kb" }); }
export function plant(k: Kit, x: number, y: number, z: number, w = 0.8) { k.box(x, y, z, w, 0.26, 0.5, M.pale, { cut: "b" }); for (let i = 0; i < 6; i++) k.box(x, y + 0.05 + i * 0.034, z + 0.255, w * 0.86, 0.014, 0.01, M.dark, { cut: "k" }); }
export function pergola(k: Kit, x: number, y: number, z: number, w: number, d: number) {
  const n = Math.max(2, Math.round(w / 0.9)); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) k.box(x + (i / n - 0.5) * w, y, z + (e * d) / 2, 0.05, 0.72, 0.05, M.metal, { cut: "tb" });
  for (const e of [-1, 1]) k.box(x, y + 0.72, z + (e * d) / 2, w + 0.2, 0.06, 0.05, M.metal); const m = Math.round(w / 0.13); for (let i = 0; i <= m; i++) k.box(x + (i / m - 0.5) * (w + 0.1), y + 0.78, z, 0.03, 0.05, d + 0.24, M.wood);
}
export function mansard(k: Kit, x: number, y: number, z: number, w: number, d: number, h: number, dormers: number, look: Look, row?: number) {
  k.hip(x, y, z, w, d, w - 0.7, d - 0.7, h, M.dark); k.box(x, y + h, z, w - 0.6, 0.07, d - 0.6, look.trim);
  for (let i = 0; i < dormers; i++) {
    const dx = x + ((i + 0.5) / dormers - 0.5) * (w - 0.7), zz = z + d / 2 - 0.12, mid = row !== undefined && i === (dormers - 1) / 2, dw = mid ? 0.72 : 0.5, dh = mid ? 0.8 : 0.6, r = mid ? row : undefined, up = 0.14;
    for (const e of [-1, 1]) k.box(dx + (e * (dw + 0.1)) / 2, y + up, zz - 0.25, 0.1, dh, 0.5, look.trim, { win: e < 0 ? { px: r } : { nx: r } }); k.box(dx, y + up + dh, zz - 0.25, dw + 0.3, 0.08, 0.56, look.trim, { win: { ny: r } }); k.box(dx, y + up - 0.06, zz - 0.2, dw + 0.24, 0.06, 0.56, look.trim, { win: { py: r } });
    k.box(dx, y + up + dh + 0.08, zz - 0.25, dw * 0.8, 0.06, 0.4, look.trim); k.window(dx, y + up + dh / 2, zz - 0.1, dw, dh, r ?? -1, mid ? 3 : 1);
  }
}
export function mast(k: Kit, x: number, y: number, z: number, h: number, r = 0.07) { k.tube(x, y, z, r, r * 0.6, h * 0.5, 10, M.metal); k.tube(x, y + h * 0.5, z, r * 0.55, 0.012, h * 0.5, 8, M.metal); k.tube(x, y + h * 0.48, z, r * 1.4, r * 1.4, 0.05, 10, M.metal, { cap: true }); }
export function lantern(k: Kit, x: number, y: number, z: number, r: number, h: number, row: number) {
  k.tube(x, y, z, r * 1.25, r * 1.25, 0.1, 24, M.trim, { cap: true }); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832 + 0.39; k.tube(x + Math.sin(a) * r, y + 0.1, z + Math.cos(a) * r, 0.055, 0.05, h, 8, M.trim, { win: row, glow: 0.35 }); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832; k.push(x + Math.sin(a) * r * 0.84, 0, z + Math.cos(a) * r * 0.84, a); k.window(0, y + 0.1 + h / 2, 0, r * 0.72, h, row, 1); k.pop(); }
  k.tube(x, y + 0.1 + h, z, r * 1.3, r * 1.3, 0.09, 24, M.trim); k.ring(x, y + 0.19 + h, z, 0, r * 1.3, 24, M.trim); for (let i = 0; i < 6; i++) { const a = (i / 6) * 1.5708, b = ((i + 1) / 6) * 1.5708; k.tube(x, y + 0.19 + h + Math.sin(a) * r * 0.95, z, Math.cos(a) * r * 1.05, Math.max(0.02, Math.cos(b) * r * 1.05), (Math.sin(b) - Math.sin(a)) * r * 0.95, 24, M.dark); }
  mast(k, x, y + h + r * 0.95 + 0.15, z, 0.7, 0.035);
}
/** Shop windows, a dark base, a bronze canopy above the door. */
export function ground(k: Kit, cols: number, w: number, d: number, zf: number, h: number, look: Look, x = 0, door = Math.floor(cols / 2)) {
  const bw = (w - 0.06) / cols, p = 0.3, z = zf;
  for (let i = 0; i <= cols; i++) { const px = x + i * bw - (cols * bw) / 2; k.box(px, 0, z - 0.14, p, h, 0.4, look.wall, { cut: "ktb", win: { px: ROW.lobby, nx: ROW.lobby }, glow: 0.7 }); k.box(px, 0, z - 0.12, p + 0.06, 0.16, 0.44, M.dark, { cut: "kb" }); }
  for (let c = 0; c < cols; c++) {
    const cx = x + (c + 0.5) * bw - (cols * bw) / 2, ww = bw - p, top = h - 0.42; if (c !== door) k.box(cx, 0, z - 0.22, ww, 0.14, 0.2, M.dark, { cut: "klr" });
    k.box(cx, top, z - 0.16, ww, 0.06, 0.2, M.metal, { cut: "klr", win: { ny: ROW.lobby } }); k.box(cx, top + 0.06, z - 0.18, ww, h - top - 0.06, 0.24, look.wall, { cut: "klr" });
    k.window(cx, top / 2 + (c === door ? 0 : 0.07), z - 0.26, ww, top - (c === door ? 0 : 0.14), ROW.lobby, 2); for (const e of [-1, 1]) k.box(cx + e * (ww / 2 - 0.02), 0, z - 0.23, 0.04, top, 0.06, M.metal, { cut: "ktb", win: { pz: ROW.lobby } });
    if (c === door) { k.box(cx, top + 0.1, z + 0.36, bw * 1.06, 0.06, 0.8, M.metal, { win: { ny: ROW.lobby } }); for (const e of [-1, 1]) k.box(cx + e * bw * 0.36, top + 0.16, z + 0.3, 0.018, 0.3, 0.018, M.metal, { cut: "b" }); k.box(cx, 0, z + 0.12, bw * 0.9, 0.05, 0.5, look.trim, { cut: "b" }); }
  }
  k.box(x, h - 0.02, z - d / 2 + 0.03, w + 0.14, 0.09, d + 0.12, look.trim); k.box(x, 0, z - d / 2, w - 0.6, h, d - 0.7, M.roof, { cut: "tb" });
  const side = Math.max(2, Math.round(d / 1.3)); for (const e of [-1, 1]) { k.push(x + (e * w) / 2, 0, z - d / 2, (e * Math.PI) / 2); const sb = d / side; for (let i = 0; i < side; i++) { k.box((i + 0.5 - side / 2) * sb, 0, -0.1, sb, h, 0.2, look.wall, { cut: "klr" }); } k.pop(); }
}
