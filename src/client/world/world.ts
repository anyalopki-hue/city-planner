import {
  Color, DataTexture, DirectionalLight, Fog, FloatType, Group, Mesh, NearestFilter, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, RGBAFormat, Scene, type ShaderMaterial, SphereGeometry, Vector2, Vector3, Vector4, WebGLRenderer,
} from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import type { Day, MonumentKind } from "../../shared/types";
import { Ambient } from "./ambient";
import { Glass, type Pane } from "./glass";
import { colors, LIGHT, type Look, METAL, ROUGH, WARM } from "./looks";
import { load, type Model, PER, type Spot } from "./models";
import { fallOf, type Sky } from "./sky";
import { Vault, VAULT } from "./vault";
import { depth, panes, type Shared, skyDome, stone, WATER } from "./shaders";

export type City = "newyork" | "harbor";
export type Place = "Today" | "Window" | "Month" | "Year" | "Goals" | "Savings" | "Earnings" | "Bills" | "Monuments" | "Shore";
export interface Area { x: number; y: number; w: number; h: number }
/** How a window looks: share of panes lit, number of panes, optional colour, and whether it is today's. */
export interface Glow { level: number; panes?: number; color?: string; mark?: boolean }
/** Rows of the state table; the bake script uses the same numbers. */
const ROW = { goal: 372, earn: 412, bills: 420, house: 434, lobby: 444, lit: 445 }, SIZE = 512;
export const GOAL_FLOORS = 12, EARN_FLOORS = 24;
export const EARN_X = [-7.6, -4.56, -1.52, 1.52, 4.56, 7.6], HOUSE_X = [-7.9, -4.74, -1.58, 1.58, 4.74, 7.9];
const FORM: Record<MonumentKind, string> = { tower: "goal-tower", rotunda: "goal-rotunda", arch: "goal-arch", lighthouse: "goal-lighthouse" };
const rowOf = (d: Day) => (+d.slice(5, 7) - 1) * 31 + +d.slice(8, 10) - 1;
interface Item { group: Group; windows: Float32Array[] }
interface Shot { w: number; h: number; x: number; y: number; z: number; yaw: number; eye: number }

export class World {
  readonly camera = new PerspectiveCamera(30, 1, 0.5, 700);
  private scene = new Scene(); private gl: WebGLRenderer; private glass: Glass; private ambient: Ambient; private vault: Vault | null = null; private look0: Look;
  private table = new Float32Array(SIZE * 2 * 4); private state = new DataTexture(this.table, SIZE, 2, RGBAFormat, FloatType);
  private goal = new Float32Array(SIZE); private wait = new Float32Array(SIZE); private busy = new Set<number>();
  private built = new Float32Array(12); private builtGoal = new Float32Array(12);
  private u: Shared; private wall; private bones; private dep; private pane; private sky; private water: Reflector;
  private sun = new DirectionalLight("#fff", 3); private items = new Map<string, Item>(); private loading = new Map<string, Promise<void>>(); private spots: Spot[] = []; private span = 80;
  private palFrom: Color[] = []; private palTo: Color[] = []; private blend = 1;
  private tone = 0; private toneGoal = 0; private envAt = -1; private shadowAt = ""; private sunFor = { x: 0, r: 12 }; private az = -0.95; private up = 0.7; private sunGoal = { az: -0.95, up: 0.7 }; private sunSet = false; private seasons = true; private share = 0; private month = 1; private still0 = 0;
  private cam = { x: 0, y: 5, z: 0, yaw: 0, eye: 3, dist: 40, ox: 0, oy: 0 }; private camGoal = { ...this.cam }; private vel = { x: 0, y: 0, z: 0, yaw: 0, eye: 0, dist: 0, ox: 0, oy: 0 };
  private W = 1; private H = 1; private vh = 1; private ratio = 0; private slow = 0; private clock = 0; private flow = 0; private last = 0; private dirty = 8; private jump = true; private sway = 0; private swayGoal = 0; private focus = 0;
  private place: Place = "Today"; private form: MonumentKind = "tower"; private formScale = 1; turn = 0;
  tracked = new Map<HTMLElement, () => Vector3 | null>();
  panes: () => Pane[] = () => [];
  /** Told when a place has everything it needs, so the page can fade from the still picture to the live one. */
  onready: () => void = () => {}; ready = false; failed = false;

  constructor(canvas: HTMLCanvasElement, look: Look, private city: City, readonly calm: boolean) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: "default" });
    this.gl.toneMapping = NeutralToneMapping; this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = PCFShadowMap; this.gl.shadowMap.autoUpdate = false; this.gl.info.autoReset = false;
    this.state.minFilter = this.state.magFilter = NearestFilter; for (let i = 0; i < SIZE; i++) this.tint(i, WARM, 1);
    this.palTo = colors(look).map((c) => new Color(c)); this.palFrom = this.palTo.map((c) => c.clone());
    const uPal = this.palTo.map(() => new Vector4()), uRM = ROUGH.map((r, i) => new Vector2(r, METAL[i]));
    this.u = { uState: { value: this.state }, uPal: { value: uPal }, uRM: { value: uRM }, uBuilt: { value: this.built }, uStorey: { value: new Float32Array(12).fill(0.42 * 230) }, uNext: { value: 0 }, c0: { value: new Color() }, c1: { value: new Color() }, c2: { value: new Color() }, c3: { value: new Color() }, sunDir: { value: new Vector3() }, uTone: { value: 0 }, uBrick: { value: look.id === "brick" ? 1 : 0 }, uSnow: { value: new Vector3() } }; this.look0 = look;
    this.wall = stone(this.u); this.bones = stone(this.u, true); this.dep = depth(this.u); this.pane = panes(this.u); this.sky = skyDome(this.u);
    const dome = new Mesh(new SphereGeometry(1, 48, 32), this.sky); dome.frustumCulled = false; dome.renderOrder = -10; dome.onBeforeRender = (_r, _s, cam) => { dome.position.setFromMatrixPosition(cam.matrixWorld); dome.updateMatrixWorld(); dome.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, dome.matrixWorld); }; dome.scale.setScalar(500);
    this.scene.fog = new Fog("#fff", 60, 260); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.03; this.sun.shadow.radius = 2.2; this.scene.add(dome, this.sun, this.sun.target);
    this.water = new Reflector(new PlaneGeometry(700, 300), { textureWidth: 512, textureHeight: 512, clipBias: 0.001, shader: WATER, multisample: 0 }); this.water.rotation.x = -Math.PI / 2; this.water.position.set(0, -1.2, 90); this.scene.add(this.water);
    this.glass = new Glass(this.gl); this.ambient = new Ambient(this.gl); this.u.uNext.value = 1;
  }

  // ————— models —————
  private need(p: Place): string[] {
    const far = `far-${this.city}`; if (p === "Today" || p === "Window" || p === "Month" || p === "Year") return [`city-${this.city}`, far];
    return p === "Goals" ? [FORM[this.form], "plaza", far] : p === "Savings" ? ["vault", "plaza", far] : p === "Earnings" ? ["earnings", "plaza", far] : p === "Bills" ? ["bills", "plaza", far] : p === "Shore" ? ["houses", "plaza", far] : ["plaza", far];
  }
  private get(name: string) { if (name === "vault") return this.build3d(); let p = this.loading.get(name); if (!p) { p = load(name).then((m) => this.place3d(name, m)); this.loading.set(name, p); p.catch(() => this.loading.delete(name)); } return p; }
  /** The vault is built here and not loaded: it is made of a few hundred equal pieces. */
  private async build3d() { if (this.vault) return; this.vault = new Vault(); this.vault.light(this.look0, this.tone); this.vault.set(this.share, true); this.items.set("vault", { group: this.vault.group, windows: [] }); this.scene.add(this.vault.group); }
  private build(m: Model, wall = this.wall) {
    const group = new Group(), windows: Float32Array[] = [];
    for (const p of m.parts) { const bones = p.name === "bones", mesh = new Mesh(p.geometry, bones ? this.bones : wall); mesh.scale.setScalar(1 / m.scale); mesh.name = p.name; if (!bones && p.name !== "far") { mesh.castShadow = true; mesh.customDepthMaterial = this.dep; } mesh.receiveShadow = p.name !== "far"; if (p.geometry.boundingSphere && p.name === "body") mesh.frustumCulled = false; group.add(mesh); }
    if (m.windows.instanceCount) { const w = new Mesh(m.windows, this.pane); w.frustumCulled = false; group.add(w); windows.push(m.at); }
    return { group, windows };
  }
  private place3d(name: string, m: Model) {
    const item = this.build(m); if (m.meta?.spots) { this.spots = m.meta.spots; this.span = m.meta.span!; }
    this.items.set(name, item); this.scene.add(item.group); this.show(); this.gl.shadowMap.needsUpdate = true; this.wake();
  }
  /** Snow lies on the winter houses of the street; on the islands it follows the month of today. */
  private weather() {
    const city = CITY.includes(this.place), m = this.month, s = this.spots, edge = (i: number) => (s[i] && s[i + 1] ? (s[i]!.x + s[i]!.w / 2 + s[i + 1]!.x - s[i + 1]!.w / 2) / 2 : 0), cold = m === 12 || m <= 2; (this.u.uSnow.value as Vector3).set(city ? edge(1) : cold ? 1e4 : -1e4, city ? edge(10) : 1e4, this.seasons ? 1 : 0); this.ambient.setFall(this.seasons && !this.calm ? fallOf(m) : "");
  }
  setSeason(month: number, on: boolean) { this.month = month; this.seasons = on; this.weather(); this.wake(); }
  /** A touch, a scroll or a move of the mouse. */
  stir() { this.ambient.stir(); }
  fireworks() { if (this.calm) return; this.ambient.start(); this.wake(); }
  private show() { const on = new Set(this.need(this.place)); const isle = !CITY.includes(this.place); this.weather(); for (const [k, i] of this.items) { i.group.visible = on.has(k); if (k.startsWith("far")) i.group.position.set(isle ? 18 : 0, isle ? -2 : 0, isle ? -46 : 0); } for (const [k, g] of this.finished) g.visible = this.place === "Monuments" && this.shown.includes(k); }
  /** Finished goals standing side by side. */
  private finished = new Map<number, Group>(); private shown: number[] = []; private done = { ...{} } as { wall?: ReturnType<typeof stone>; };
  private kinds: MonumentKind[] = [];
  async setMonuments(kinds: MonumentKind[]) {
    const key = kinds.join(); if (key === this.kinds.join()) return; this.kinds = [...kinds]; if (this.place === "Monuments") await this.raise();
  }
  private async raise() {
    const kinds = this.kinds, names = [...new Set(kinds.map((k) => FORM[k]))]; const models = await Promise.all(names.map((n) => load(n))); if (kinds !== this.kinds) return;
    for (const g of this.finished.values()) this.scene.remove(g); this.finished.clear();
    // Finished buildings use their own copy of the floor counter, always complete.
    if (!this.done.wall) { const full = new Float32Array(12).fill(98), lit = new Float32Array(this.table); for (let i = 0; i < SIZE; i++) { lit[i * 4] = 1; lit[i * 4 + 1] = 2; lit[i * 4 + 2] = lit[i * 4 + 3] = 0; } lit[511 * 4] = 0; const st = new DataTexture(lit, SIZE, 2, RGBAFormat, FloatType); st.minFilter = st.magFilter = NearestFilter; st.needsUpdate = true; const u = { ...this.u, uBuilt: { value: full }, uState: { value: st } }; this.done.wall = stone(u); const d = depth(u), p = panes(u); (this.done as Record<string, unknown>).dep = d; (this.done as Record<string, unknown>).pane = p; }
    const extra = this.done as { wall: ReturnType<typeof stone>; dep: ReturnType<typeof depth>; pane: ShaderMaterial };
    kinds.forEach((k, i) => { const m = models[names.indexOf(FORM[k])]!, { group } = this.build(m, extra.wall); for (const c of [...group.children] as Mesh[]) { if (c.name === "bones") group.remove(c); if (c.castShadow) c.customDepthMaterial = extra.dep; if (c.material === this.pane) c.material = extra.pane; } const s = 0.42; group.scale.setScalar(s); group.position.set(this.plot(i, kinds.length), 0, (i % 2) * -1.6 + 0.8); this.finished.set(i, group); this.scene.add(group); });
    this.shown = kinds.map((_, i) => i); this.show(); this.gl.shadowMap.needsUpdate = true; this.wake();
  }
  private plot = (i: number, n: number) => (i - (n - 1) / 2) * Math.min(4.2, 13 / Math.max(1, n - 1));

  // ————— what the planner tells the city —————
  private tint(row: number, color: string, power: number) { const c = new Color(color), o = (SIZE + row) * 4; this.table[o] = c.r; this.table[o + 1] = c.g; this.table[o + 2] = c.b; this.table[o + 3] = power * 1.15; }
  private put(row: number, g: Glow, delay = 0) {
    const o = row * 4, was = this.goal[row]!; this.table[o + 1] = g.panes ?? 1; this.table[o + 3] = g.mark ? 1 : 0; this.tint(row, g.color ?? WARM, 1);
    if (g.level !== was || this.table[o] !== g.level) { this.goal[row] = g.level; if (this.calm) this.table[o] = g.level; else { this.wait[row] = delay; if (g.level > was + 0.01 && !delay) this.table[o + 2] = 1; this.busy.add(row); } }
  }
  setDays(year: number, glow: (d: Day) => Glow, delay: (d: Day) => number = () => 0) {
    for (let m = 1; m <= 12; m++) for (let i = 1, n = new Date(Date.UTC(year, m, 0)).getUTCDate(); i <= 31; i++) { const d = `${year}-${String(m).padStart(2, "0")}-${String(i).padStart(2, "0")}`; this.put(rowOf(d), i <= n ? glow(d) : { level: 0 }, i <= n ? delay(d) : 0); } this.touch();
  }
  setGoal(kind: MonumentKind, done: number, total: number) {
    const changed = kind !== this.form; this.form = kind; const f = total ? (done >= total ? GOAL_FLOORS + 1 : Math.floor((GOAL_FLOORS * done) / total)) : 0; this.builtGoal[1] = f; if (changed || this.calm) this.built[1] = f; this.u.uNext.value = total ? Math.max(f + 1, Math.floor((GOAL_FLOORS * (done + 1)) / total)) : 0;
    for (let i = 0; i < GOAL_FLOORS; i++) this.put(ROW.goal + i, { level: i < f ? 1 : 0, panes: 2 }); if (changed && this.place === "Goals") { void this.enter(); } this.touch();
  }
  setSaved(share: number) { this.share = share; this.vault?.set(share, this.calm); this.touch(); }
  setEarnings(amounts: number[]) { const top = Math.max(1, ...amounts); amounts.forEach((a, i) => { this.builtGoal[3 + i] = a > 0 ? Math.max(1, Math.round((a / top) * EARN_FLOORS)) : 0; if (this.calm) this.built[3 + i] = this.builtGoal[3 + i]!; this.put(ROW.earn + i, { level: i === amounts.length - 1 ? 1 : 0, panes: 1 }); }); this.touch(); }
  setBills(paid: (boolean | null)[]) { for (let i = 0; i < 12; i++) this.put(ROW.bills + i, { level: paid[i] ? 1 : 0, panes: 2 }); this.touch(); }
  setNeighbours(light: number[]) { for (let i = 0; i < 6; i++) this.put(ROW.house + i, { level: light[i] ?? 0, panes: 3 }); this.touch(); }
  private touch() { this.state.needsUpdate = true; this.wake(); }
  setLook(sky: Sky, look: Look) {
    this.toneGoal = sky.tone; this.sunGoal = { az: sky.az, up: sky.up }; this.look0 = look; if (!this.sunSet) { this.sunSet = true; this.tone = sky.tone; this.up = sky.up; this.az = this.calm ? sky.az : sky.az - 0.55; } const next = colors(look).map((c) => new Color(c)); if (next.some((c, i) => !c.equals(this.palTo[i]!))) { this.palFrom = this.palTo; this.palTo = next; this.blend = this.calm ? 1 : 0; this.u.uBrick.value = look.id === "brick" ? 1 : 0; } this.wake();
  }
  lean(x: number) { const a = Math.PI * (0.78 - x * 0.56); this.glass.light.set(Math.cos(a), Math.sin(a)); this.swayGoal = (x - 0.5) * 0.03; if (this.dirty < 1) this.dirty = 1; }
  /** A calm wave of light through every lit window. */
  celebrate() { if (this.calm) return; const from = this.camGoal.x; for (const s of this.spots) for (let i = 0; i < 31; i++) { const r = (s.m - 1) * 31 + i; if (this.goal[r]! < 0.98) continue; this.table[r * 4 + 2] = 1; this.wait[r] = Math.abs(s.x - from) * 0.02 + i * 0.012; this.busy.add(r); } this.wake(); }

  // ————— view —————
  resize(w: number, h: number, vh: number) {
    if (!w || !h) return; const same = w === this.W && h === this.H && vh === this.vh; this.W = w; this.H = h; this.vh = vh; this.ratio ||= Math.min(devicePixelRatio, w < 760 ? 2 : 1.75); if (!same || this.gl.getPixelRatio() !== this.ratio) { this.gl.setPixelRatio(this.ratio); this.gl.setSize(w, h, false); this.water.getRenderTarget().setSize(Math.max(2, Math.min(1024, w * this.ratio * 0.5) | 0), Math.max(2, Math.min(768, h * this.ratio * 0.5) | 0)); }
    this.camera.aspect = w / h; this.camera.fov = (Math.atan(h / 2 / this.focal) * 360) / Math.PI; this.wake(); if (this.last) this.draw();
  }
  private get focal() { return Math.max(this.vh, 700) / 2 / Math.tan((17 * Math.PI) / 180); }
  private shot(p: Place, month: number, day: Day | null, phone: boolean, wide: boolean): Shot {
    const s = this.spots[month - 1] ?? { x: 0, w: 6, h: 9, d: 4.5, m: 1 };
    if (p === "Today" || p === "Month") return { w: s.w + (phone ? 2.6 : wide ? 7 : 4), h: s.h + (phone ? 0.8 : 2.2), x: s.x + (phone ? 0 : 0.3), y: s.h * 0.5 - (phone ? 0.1 : 0.2), z: -1, yaw: phone ? 0.42 : 0.5, eye: phone ? 3.2 : 2.6 };
    if (p === "Window") { const at = day ? this.dayAt(day) : null; return { w: phone ? 3.9 : 4.6, h: 3.4, x: at?.x ?? s.x, y: at?.y ?? 4, z: at?.z ?? 0, yaw: 0.3, eye: (at?.y ?? 4) - 0.6 }; }
    if (p === "Year") return phone ? { w: 24, h: 15.5, x: s.x, y: 5.4, z: 0, yaw: 0, eye: 4.4 } : { w: this.span + 5, h: 15, x: 0, y: 5.2, z: 0, yaw: 0, eye: 5.4 };
    if (p === "Goals") return { w: phone ? 11.5 : 15, h: phone ? 16 : 18, x: 0, y: 7, z: 0, yaw: phone ? 0.4 : 0.46, eye: 3 };
    if (p === "Savings") return { w: phone ? 6.8 : 8.4, h: phone ? 7.4 : 9, x: 0.1, y: 3.1, z: 0, yaw: 0.46, eye: 4.4 };
    if (p === "Earnings") return { w: 18.6, h: 14, x: 0, y: 5.2, z: 0, yaw: 0.2, eye: 4.4 };
    if (p === "Bills") return { w: 9.6, h: 9.6, x: 0.2, y: 3.7, z: 1, yaw: 0.42, eye: 2.6 };
    if (p === "Shore") return { w: 19.4, h: 9.4, x: 0, y: 3.3, z: 1, yaw: 0.14, eye: 2.8 }; return { w: 17, h: 9.5, x: 0, y: 3.4, z: 0, yaw: 0.16, eye: 3 };
  }
  private aim: { area: Area; month: number; day: Day | null } | null = null;
  look(place: Place, area: Area, month: number, day: Day | null, jump = false) {
    const other = place !== this.place && this.need(place)[0] !== this.need(this.place)[0]; if (place !== this.place) this.turn = 0; this.place = place; this.aim = { area, month, day };
    if (other || !this.ready) { this.jump = true; void this.enter(); } this.frameTo(jump);
  }
  private async enter() {
    const want = this.place, form = this.form; this.show(); try { await Promise.all(this.need(want).map((n) => this.get(n))); if (want === "Monuments") await this.raise(); } catch { this.failed = true; return; } if (want !== this.place || form !== this.form) return; this.show(); this.jump = true; this.frameTo(true); if (!this.ready) { this.ready = true; } this.gl.shadowMap.needsUpdate = true; this.wake(); requestAnimationFrame(() => this.onready());
  }
  get entered() { return this.need(this.place).every((n) => this.items.has(n)); }
  private frameTo(jump: boolean) {
    if (!this.aim) return; const { area, month, day } = this.aim, s = this.shot(this.place, month, day, this.W < 760, area.w / area.h > 1.15), ppu = Math.min(area.w / s.w, area.h / s.h), dist = this.focal / ppu;
    this.camGoal = { x: s.x, y: s.y, z: s.z, yaw: s.yaw, eye: s.eye, dist, ox: this.W / 2 - (area.x + area.w / 2), oy: this.H / 2 - (area.y + area.h / 2) };
    const r = this.place === "Year" ? (this.W < 760 ? 22 : this.span / 2 + 4) : this.place === "Window" ? 9 : 13, sx = this.need(this.place)[0]!.startsWith("city") ? s.x : 0; if (Math.abs(sx - this.sunFor.x) > (this.place === "Year" ? 6 : 0.1) || r !== this.sunFor.r) { this.sunFor = { x: sx, r }; }
    if (jump || this.jump || this.calm) { Object.assign(this.cam, this.camGoal); for (const k of Object.keys(this.vel) as (keyof typeof this.vel)[]) this.vel[k] = 0; this.focus = this.turn; } this.jump = false; this.wake();
  }
  private dayAt(d: Day): Vector3 | null { const r = rowOf(d), list = this.items.get(`city-${this.city}`)?.windows[0]; if (!list) return null; for (let i = 0; i < list.length; i += PER) if (list[i + 6] === r) return new Vector3(list[i], list[i + 1], list[i + 2]); return null; }
  /** Where a label belongs. */
  point(kind: "day" | "month" | "floor" | "save" | "earn" | "house" | "plot" | "bill", key: string | number): Vector3 | null {
    if (kind === "day") return this.dayAt(String(key)); if (kind === "month") { const s = this.spots[+key - 1]; return s ? new Vector3(s.x, -0.75, 4.4) : null; }
    if (kind === "floor") { const share = +key; return new Vector3(2.7, 0.3 + share * GOAL_FLOORS * 0.98, 2.1); } if (kind === "save") return new Vector3(VAULT.w / 2 + 0.1, VAULT.y + +key * VAULT.h, VAULT.d / 2);
    if (kind === "earn") return new Vector3(EARN_X[+key], 0.12 + this.builtGoal[3 + +key]! * 0.42 + 0.3, 0.9); if (kind === "house") return new Vector3(HOUSE_X[+key], 0, 3.2); if (kind === "bill") return new Vector3(((+key % 4) - 1.5) * 1.5, 1.6 + (2 - Math.floor(+key / 4)) * 1.55, 2.2); return new Vector3(this.plot(+key, this.kinds.length), 0, 2.6);
  }
  toScreen(v: Vector3) { const p = v.clone().project(this.camera); return { x: ((p.x + 1) / 2) * this.W, y: ((1 - p.y) / 2) * this.H }; }
  pick(year: number, x: number, y: number): Day | null {
    let best: Day | null = null, near = 26; const list = this.items.get(`city-${this.city}`)?.windows[0]; if (!list || !["Year", "Today", "Month", "Window"].includes(this.place)) return null;
    for (let i = 0; i < list.length; i += PER) { const r = list[i + 6]!; if (r < 0 || r >= 372) continue; const s = this.toScreen(new Vector3(list[i], list[i + 1], list[i + 2])), d = Math.hypot(s.x - x, s.y - y); if (d < near) { const m = Math.floor(r / 31) + 1, k = (r % 31) + 1; if (k > new Date(Date.UTC(year, m, 0)).getUTCDate()) continue; near = d; best = `${year}-${String(m).padStart(2, "0")}-${String(k).padStart(2, "0")}`; } } return best;
  }
  /** How far the picture can be moved by hand: along the street on a phone, a small turn elsewhere. */
  get reach(): [number, number] { if (this.place !== "Year" || this.W >= 760) return [-0.5, 0.5]; const x = this.aim ? this.spots[this.aim.month - 1]?.x ?? 0 : 0, half = this.span / 2 - 9; return [(-half - x) / 24, (half - x) / 24]; }
  wake() { this.dirty = 6; }

  private paint(dt: number) {
    let moving = false; const step = (a: number, b: number, k: number) => { const n = this.calm ? b : a + (b - a) * (1 - Math.exp(-dt * k)); if (Math.abs(b - n) < 1e-3) return b; moving = true; return n; };
    this.tone = step(this.tone, this.toneGoal, 1.8); this.blend = step(this.blend, 1, 3);
    for (const k of Object.keys(this.cam) as (keyof typeof this.cam)[]) { const to = this.camGoal[k], w = 3.6; if (this.calm) { this.cam[k] = to; continue; } const off = this.cam[k] - to, e = Math.exp(-w * dt), t = (this.vel[k] + w * off) * dt; this.cam[k] = to + (off + t) * e; this.vel[k] = (this.vel[k] - w * t) * e; if (Math.abs(this.cam[k] - to) + Math.abs(this.vel[k]) < 8e-4) { this.cam[k] = to; this.vel[k] = 0; } else moving = true; }
    this.sway = step(this.sway, this.swayGoal, 2.4); this.focus = step(this.focus, this.turn, 7);
    // Vertical lines stay vertical, as in a photograph of a building: the lens shifts instead of the camera tilting.
    const c = this.cam, yaw = c.yaw + this.focus + this.sway, pan = this.place === "Year" && this.W < 760, a = pan ? this.sway : yaw, cx = c.x + (pan ? this.focus * 24 : 0), px = this.focal / c.dist;
    this.camera.position.set(cx + Math.sin(a) * c.dist, c.eye, c.z + Math.cos(a) * c.dist); this.camera.rotation.set(0, a, 0); this.camera.setViewOffset(this.W, this.H, c.ox, c.oy - (c.y - c.eye) * px, this.W, this.H); this.camera.updateMatrixWorld();

    const T = this.tone, i0 = T < 0.5 ? 0 : 1, f = T < 0.5 ? T * 2 : T * 2 - 1, mix = (l: readonly number[]) => l[i0]! + (l[i0 + 1]! - l[i0]!) * f, col = (l: readonly string[], out: Color) => out.set(l[i0]!).lerp(tmp.set(l[i0 + 1]!), f);
    (["c0", "c1", "c2", "c3"] as const).forEach((k, i) => col(LIGHT.sky.map((s) => s[i]!), this.u[k].value)); this.u.uTone.value = T;
    // Light falls from the left at a slant, so that every reveal keeps its shadow.
    this.az = step(this.az, this.sunGoal.az, 0.9); this.up = step(this.up, this.sunGoal.up, 0.9); const az = this.az, up = this.up, D = this.u.sunDir.value as Vector3; D.set(Math.sin(az) * Math.cos(up), Math.sin(up), Math.cos(az) * Math.cos(up)); const S = this.sunFor, key = `${S.x.toFixed(1)}|${S.r}|${up.toFixed(2)}|${az.toFixed(2)}`;
    this.sun.target.position.set(S.x, 4, 0); this.sun.position.copy(this.sun.target.position).addScaledVector(D, 70); col(LIGHT.sun, this.sun.color); this.sun.intensity = mix(LIGHT.sunPower); this.sun.target.updateMatrixWorld();
    if (key !== this.shadowAt) { this.shadowAt = key; const s = this.sun.shadow.camera; s.left = -S.r - 3; s.right = S.r + 3; s.top = Math.min(S.r + 3, 17); s.bottom = -Math.min(S.r, 16); s.near = 20; s.far = 130; s.updateProjectionMatrix(); this.gl.shadowMap.needsUpdate = true; }
    // The low evening sun stands behind the city; it only tints the sky, the light on the stone comes from the front.
    D.set(T < 0.3 ? Math.sin(az) * 0.88 : 0.42, 0.16 + (1 - T) * 0.3, T < 0.3 ? 0.4 : -0.88).normalize(); if (this.vault && this.place === "Savings") { this.vault.light(this.look0, T); if (this.vault.step(dt)) { moving = true; this.gl.shadowMap.needsUpdate = true; } }
    this.u.uPal.value.forEach((v: Vector4, i: number) => { tmp.copy(this.palFrom[i]!).lerp(this.palTo[i]!, this.blend); v.set(tmp.r, tmp.g, tmp.b, 1); });
    const fog = this.scene.fog as Fog; col(LIGHT.haze, fog.color); fog.near = c.dist * 1.05 + 6; fog.far = c.dist + 150 - T * 20; const fu = this.pane.uniforms; fu.fogColor!.value = fog.color; fu.fogNear!.value = fog.near; fu.fogFar!.value = fog.far;
    const wu = (this.water.material as ShaderMaterial).uniforms; wu.deep!.value ??= new Color(); wu.haze!.value ??= new Color(); col(LIGHT.deep, wu.deep!.value); wu.haze!.value.copy(fog.color); wu.t!.value = this.clock; wu.far!.value = c.dist; this.gl.toneMappingExposure = mix(LIGHT.exposure); this.scene.environmentIntensity = mix(LIGHT.env);
    if (Math.abs(this.envAt - T) > 0.1 || (T === this.toneGoal && this.envAt !== T)) this.reflectSky(T);

    const tb = this.table; tb[ROW.lobby * 4] = mix(LIGHT.lobby); tb[ROW.lobby * 4 + 1] = 2; tb[ROW.lit * 4] = 0.25 + T * 0.75; tb[ROW.lit * 4 + 1] = 1;
    for (const r of this.busy) { const o = r * 4; if (this.wait[r]! > 0) { this.wait[r]! -= dt; moving = true; continue; } tb[o] = step(tb[o]!, this.goal[r]!, 3.4); tb[o + 2] = step(tb[o + 2]!, 0, 1.6); if (tb[o] === this.goal[r] && !tb[o + 2]) this.busy.delete(r); } this.state.needsUpdate = true;
    for (let i = 1; i < 12; i++) if (this.built[i] !== this.builtGoal[i]) { const d = this.builtGoal[i]! - this.built[i]!, s = Math.sign(d) * Math.min(Math.abs(d), dt * Math.max(2.4, Math.abs(d) * 2.2)); this.built[i] = Math.abs(d - s) < 1e-3 ? this.builtGoal[i]! : this.built[i]! + s; moving = true; this.gl.shadowMap.needsUpdate = true; }
    return moving;
  }
  private reflectSky(T: number) {
    this.envAt = T; const s = new Scene(), dome = new Mesh(new SphereGeometry(50, 24, 16), this.sky); s.add(dome); const gen = new PMREMGenerator(this.gl), old = this.scene.environment, exp = this.gl.toneMapping; this.scene.environment = gen.fromScene(s, 0.03).texture; this.gl.toneMapping = exp; old?.dispose(); gen.dispose(); dome.geometry.dispose();
  }
  frame(now: number, seen: boolean) {
    const dt = Math.min(0.1, (now - this.last) / 1000 || 0.016), live = this.ambient.live && !this.calm; if (!seen || !this.ready || (this.dirty <= 0 && this.flow < 0.02 && !live)) { this.last = now; return; }
    // Only the snow or the leaves move: the city stays a kept picture, and thirty pictures a second are enough.
    if (this.dirty <= 0 && this.flow < 0.02) { if (now - this.still0 < 32) return; const d = Math.min(0.1, (now - this.still0) / 1000); this.still0 = this.last = now; this.gl.info.reset(); this.cover(d, true); return; } this.still0 = now;
    // Smoothness first: a device that cannot keep up gets a slightly softer picture instead of a slower one.
    if (!this.calm && this.dirty > 0) { this.slow = this.slow * 0.94 + dt * 0.06; if (this.slow > 0.026 && this.ratio > 1 && now > 3500) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 0; this.last = now; this.resize(this.W, this.H, this.vh); } }
    this.last = now; if (this.calm) this.flow = 0; else { this.flow += ((this.dirty > 0 ? 1 : 0) - this.flow) * (1 - Math.exp(-dt * (this.dirty > 0 ? 3 : 1.1))); this.clock += dt * this.flow; } if (this.paint(dt)) this.dirty = 3; else this.dirty--; this.draw(dt); this.labels();
  }
  /** Everything in front of the city: what falls, then the glass. */
  private cover(dt: number, put: boolean) {
    const list = this.panes(), live = this.ambient.live && !this.calm; if (!put && (live || list.length)) this.glass.keep(); if (live) { const a = this.aim?.area ?? { x: 0, y: 0, w: this.W, h: this.H }; this.ambient.draw(dt, this.glass.picture, put, this.W, this.H, this.tone, this.cam.x + (this.cam.yaw + this.focus) * 9, { x: a.x + a.w / 2, y: a.y + a.h * 0.3, w: Math.min(a.w, a.h * 1.5) }); } this.glass.draw(list, this.W, this.H);
  }
  private labels() { for (const [el, fn] of this.tracked) { const v = this.entered ? fn() : null; if (!v) { el.style.visibility = "hidden"; continue; } const s = this.toScreen(v); el.style.visibility = s.x < -80 || s.x > this.W + 80 || s.y < -40 || s.y > this.H + 40 ? "hidden" : "visible"; el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; } }
  private draw(dt = 0) { if (!this.ready) return; this.gl.info.reset(); this.gl.render(this.scene, this.camera); this.cover(dt, false); }
  /** Drawn right now and handed over as a picture; used for the still image without 3D. */
  still(type = "image/jpeg", q = 0.86) { this.paint(0.016); this.draw(); return this.gl.domElement.toDataURL(type, q); }
  get stats() { const r = this.gl.info.render; return { calls: r.calls, triangles: r.triangles, ratio: this.ratio, geometries: this.gl.info.memory.geometries, textures: this.gl.info.memory.textures }; }
  dispose() { this.glass.dispose(); this.ambient.dispose(); this.vault?.dispose(); this.scene.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); }); for (const m of [this.wall, this.bones, this.dep, this.pane, this.sky]) m.dispose(); this.scene.environment?.dispose(); this.water.dispose(); this.state.dispose(); this.gl.dispose(); this.gl.forceContextLoss(); }
}
const tmp = new Color(), CITY: Place[] = ["Today", "Window", "Month", "Year"];
