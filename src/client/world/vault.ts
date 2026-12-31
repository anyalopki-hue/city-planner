import { BoxGeometry, type BufferGeometry, CanvasTexture, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from "three";
import type { Look } from "./looks";

/** A glass vault with real-looking money in it: bundles of notes on the left, columns of coins on the right. Full means the whole amount is there. */
export const VAULT = { h: 5.4, w: 4.4, d: 2.6, y: 0.42 };
const ACROSS = 2, DEEP = 3, THICK = 0.36, ROWS = Math.floor((VAULT.h - 0.12) / THICK), NOTES = ACROSS * DEEP * ROWS, CX = 3, CZ = 5, COIN = 0.105, PILE = Math.floor((VAULT.h - 0.12) / COIN), COINS = CX * CZ * PILE;
const random = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
interface Slot { x: number; y: number; z: number; yaw: number }

/** The note is our own drawing: a frame, two rosettes and fine lines. No real currency is shown. */
function paper() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256; const g = c.getContext("2d")!; g.fillStyle = "#8fa586"; g.fillRect(0, 0, 256, 128); g.strokeStyle = "#40583f"; g.lineWidth = 2.5; g.strokeRect(9, 9, 238, 110); g.lineWidth = 1; g.strokeRect(15, 15, 226, 98);
  g.globalAlpha = 0.55; for (let i = 0; i < 14; i++) { g.beginPath(); for (let x = 20; x <= 236; x += 4) g.lineTo(x, 64 + Math.sin(x * 0.06 + i * 0.45) * (10 + i * 2.6)); g.stroke(); } g.globalAlpha = 1;
  for (const x of [52, 204]) { g.fillStyle = "#a9ba9c"; g.beginPath(); g.arc(x, 64, 25, 0, 7); g.fill(); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI; g.beginPath(); g.ellipse(x, 64, 23, 9, a, 0, 7); g.stroke(); } }
  g.fillStyle = "#e9dfc8"; g.fillRect(108, 0, 40, 128); g.fillStyle = "#d9d1bf"; g.fillRect(108, 0, 1.5, 128); g.fillRect(146.5, 0, 1.5, 128);
  // Side of a bundle: many thin sheets held by the same paper band.
  for (let y = 128; y < 256; y++) { const v = 118 + Math.round(random(y) * 58); g.fillStyle = `rgb(${v - 8},${v + 12},${v - 16})`; g.fillRect(0, y, 256, 1); } g.fillStyle = "#e2d5b9"; g.fillRect(108, 128, 40, 128); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Light lying across the panes, so that clear glass can be seen. */
function shine() { const c = document.createElement("canvas"); c.width = 128; c.height = 256; const g = c.getContext("2d")!; g.fillStyle = "#1c1c1c"; g.fillRect(0, 0, 128, 256); g.transform(1, -0.75, 0, 1, 0, 60); for (const [y, h, v] of [[20, 58, 0.42], [92, 12, 0.3], [196, 26, 0.2]] as const) { const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, `rgba(255,255,255,${v})`); f.addColorStop(1, `rgba(255,255,255,${v * 0.25})`); g.fillStyle = f; g.fillRect(0, y, 128, h); } return new CanvasTexture(c); }
export class Vault {
  readonly group = new Group(); private stone = new MeshStandardMaterial({ roughness: 0.78 }); private bronze = new MeshStandardMaterial({ roughness: 0.42, metalness: 0.6 }); private glass = new MeshStandardMaterial({ color: "#dfe8ea", roughness: 0.04, metalness: 0, transparent: true, opacity: 0.62, alphaMap: shine(), depthWrite: false, envMapIntensity: 1.6 });
  private map = paper(); private paper = new MeshStandardMaterial({ map: this.map, emissiveMap: this.map, emissive: new Color("#ffcf96"), roughness: 0.86 }); private gold = new MeshStandardMaterial({ color: "#c69a58", emissive: new Color("#a8662a"), roughness: 0.4, metalness: 0.55 });
  private notes: InstancedMesh; private coins: InstancedMesh; private slots: [Slot[], Slot[]] = [[], []]; private have: [number, number] = [0, 0]; private fall: { mesh: InstancedMesh; i: number; slot: Slot; t: number; from: number }[] = []; private told = false;
  constructor() {
    const { h, w, d, y } = VAULT, box = (x: number, yy: number, z: number, a: number, b: number, c: number, m: MeshStandardMaterial) => { const o = new Mesh(new BoxGeometry(a, b, c), m); o.position.set(x, yy + b / 2, z); o.castShadow = o.receiveShadow = true; this.group.add(o); };
    box(0, 0, 0, w + 1.3, 0.2, d + 1.3, this.stone); box(0, 0.2, 0, w + 0.62, 0.22, d + 0.62, this.stone);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box((a * w) / 2, y, (b * d) / 2, 0.1, h + 0.1, 0.1, this.bronze); for (const yy of [y - 0.02, y + h]) { for (const b of [-1, 1]) box(0, yy, (b * d) / 2, w, 0.1, 0.1, this.bronze); for (const a of [-1, 1]) box((a * w) / 2, yy, 0, 0.1, 0.1, d, this.bronze); } box(0.62, y, d / 2 - 0.02, 0.035, h, 0.035, this.bronze);
    // Ten marks on the corner post, one for every tenth of the amount.
    for (let i = 1; i < 10; i++) box(w / 2 - 0.13, y + (h * i) / 10, d / 2 + 0.02, i === 5 ? 0.3 : 0.17, 0.022, 0.03, this.bronze);
    const pane = (x: number, z: number, a: number, yaw: number) => { const o = new Mesh(new PlaneGeometry(a, h), this.glass); o.position.set(x, y + h / 2, z); o.rotation.y = yaw; o.renderOrder = 3; this.group.add(o); }; pane(0, d / 2, w, 0); pane(w / 2, 0, d, Math.PI / 2);
    for (let r = 0; r < ROWS; r++) for (let i = 0; i < ACROSS * DEEP; i++) { const n = r * 6 + i, k = (i * 5 + r) % 6; this.slots[0].push({ x: -w / 2 + 0.78 + (k % ACROSS) * 1.36 + (random(n) - 0.5) * 0.1, y: y + 0.09 + r * THICK + THICK / 2, z: -d / 2 + 0.5 + Math.floor(k / ACROSS) * 0.8 + (random(n + 9) - 0.5) * 0.06, yaw: (random(n + 5) - 0.5) * 0.08 }); }
    for (let r = 0; r < PILE; r++) for (let i = 0; i < CX * CZ; i++) { const n = r * 15 + i, k = (i * 7 + r) % 15; this.slots[1].push({ x: 0.98 + (k % CX) * 0.47 + (random(n + 3) - 0.5) * 0.02, y: y + 0.08 + r * COIN + COIN / 2, z: -d / 2 + 0.32 + Math.floor(k / CX) * 0.485 + (random(n + 4) - 0.5) * 0.02, yaw: random(n) * 6 }); }
    const g = new BoxGeometry(1.29, THICK * 0.9, 0.74), uv = g.attributes.uv!; for (let i = 0; i < uv.count; i++) { const top = i >= 8 && i < 16; uv.setY(i, top ? 0.5 + uv.getY(i) * 0.5 : uv.getY(i) * 0.5); }
    const make = (geo: BufferGeometry, m: MeshStandardMaterial, n: number, dim: number) => { const o = new InstancedMesh(geo, m, n), c = new Color(); for (let i = 0; i < n; i++) o.setColorAt(i, c.setScalar(1 - random(i + 77) * dim)); o.count = 0; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.group.add(o); return o; };
    this.notes = make(g, this.paper, NOTES, 0.2); this.coins = make(new CylinderGeometry(0.222, 0.222, COIN * 0.8, 28), this.gold, COINS, 0.3);
  }
  private put(mesh: InstancedMesh, i: number, s: Slot, lift = 0, tilt = 0) { mesh.setMatrixAt(i, M.compose(P.set(s.x, s.y + lift, s.z), Q.setFromAxisAngle(AX.set(Math.sin(i), 0, Math.cos(i)), tilt).multiply(YAW.setFromAxisAngle(UP, s.yaw)), ONE)); mesh.instanceMatrix.needsUpdate = true; }
  /** New money drops in from above; the first amount is simply there. */
  set(share: number, still: boolean) {
    share = Math.min(1, Math.max(0, share)); [this.notes, this.coins].forEach((mesh, k) => {
      const all = this.slots[k]!, was = this.have[k]!, want = share > 0 ? Math.max(1, Math.round(share * all.length)) : 0; if (want === was) return; this.have[k] = want; this.fall = this.fall.filter((f) => f.mesh !== mesh || f.i < want); const few = Math.min(want - was, k ? 90 : 26);
      for (let i = was; i < want; i++) { const drop = !still && this.told && i >= want - few, j = i - (want - few); if (drop) { this.fall.push({ mesh, i, slot: all[i]!, t: -(j / few) * 1.5 - random(i) * 0.12, from: VAULT.y + VAULT.h + 1.6 - all[i]!.y }); this.put(mesh, i, { ...all[i]!, y: -60 }); } else this.put(mesh, i, all[i]!); } mesh.count = want;
    }); this.told = true;
  }
  /** True while something is still falling. */
  step(dt: number) {
    if (!this.fall.length) return false; for (const f of this.fall) { f.t += dt; if (f.t < 0) continue; const land = Math.sqrt((2 * f.from) / 17), b = f.t - land, lift = b < 0 ? f.from - 8.5 * f.t * f.t : Math.max(0, 0.16 * Math.sin(Math.min(Math.PI, b * 15)) * Math.exp(-b * 5)); this.put(f.mesh, f.i, f.slot, lift, b < 0 ? b * 1.6 : 0); if (b > 0.3) { this.put(f.mesh, f.i, f.slot); f.t = 99; } } this.fall = this.fall.filter((f) => f.t < 90); return true;
  }
  light(look: Look, tone: number) { this.stone.color.set(look.pal.trim); this.bronze.color.set(look.pal.metal); const e = Math.max(0, tone - 0.2) * 0.42; this.paper.emissiveIntensity = e; this.gold.emissiveIntensity = e * 0.7; }
  dispose() { this.map.dispose(); this.glass.alphaMap?.dispose(); for (const m of [this.stone, this.bronze, this.glass, this.paper, this.gold]) m.dispose(); this.notes.dispose(); this.coins.dispose(); }
}
const M = new Matrix4(), P = new Vector3(), Q = new Quaternion(), AX = new Vector3(), UP = new Vector3(0, 1, 0), YAW = new Quaternion(), ONE = new Vector3(1, 1, 1);
