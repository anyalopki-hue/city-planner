import type { Vector3 } from "three";
import { calm } from "../store.svelte";
import type { World } from "./world";

/** What the picture above every screen shows and how far it is turned by hand. */
class Stage {
  world = $state.raw<World | null>(null);
  /** While the year is replayed: the last day already shown. */
  playing = $state<string | null>(null);
  moods = $state(false);
  /** Every window lit, only to look at. */
  preview = $state(false);
  /** Year: the building the camera stands at. Today: close to the window instead of the whole house. */
  month = $state<number | null>(null); close = $state(false);
  /** How far the city is turned by hand, in radians. */
  turn = $state(0);
  /** Fireworks: the evening falls over the city for a few seconds. */
  fest = $state(false); private festEnd = 0;
  celebrate() { if (calm() || !this.world) return; clearTimeout(this.festEnd); this.fest = true; scrollTo({ top: 0, behavior: "smooth" }); this.festEnd = window.setTimeout(() => (this.fest = false), 7300); setTimeout(() => this.world?.fireworks(), 700); }
  private glide = 0;
  set(turn: number) { this.turn = turn; if (this.world) { this.world.turn = turn; this.world.wake(); } }
  hold() { cancelAnimationFrame(this.glide); }
  /** Turns the city to an angle with a soft spring. */
  face(to: number, speed = 0) {
    this.hold(); if (calm()) return this.set(to); let last = performance.now();
    const go = (t: number) => { const dt = Math.min(0.04, Math.max(0.001, (t - last) / 1000)); last = t; speed += ((to - this.turn) * 40 - speed * 9) * dt; this.set(this.turn + speed * dt); if (Math.abs(to - this.turn) + Math.abs(speed) > 0.002) this.glide = requestAnimationFrame(go); else this.set(to); };
    this.glide = requestAnimationFrame(go);
  }
  /** Let go after a swipe, it keeps rolling, slows down and springs back from its limit. */
  roll(speed: number, lo: number, hi: number) {
    this.hold(); if (calm() || Math.abs(speed) < 0.08) return; let last = performance.now();
    const go = (t: number) => { const dt = Math.min(0.04, Math.max(0.001, (t - last) / 1000)); last = t; speed *= Math.exp(-2.6 * dt); const next = this.turn + speed * dt; if (next < lo || next > hi) return this.face(next < lo ? lo : hi, speed); this.set(next); if (Math.abs(speed) > 0.015) this.glide = requestAnimationFrame(go); };
    this.glide = requestAnimationFrame(go);
  }
}
export const stage = new Stage();

/** How far the picture may be moved: the whole street on a phone, a small turn everywhere else. */
function limits(): [number, number] { const w = stage.world; return w ? w.reach : [-0.5, 0.5]; }
let drag = { x: 0, turn: 0, moved: false, at: 0, t: 0, v: 0 };
/** Turns the picture on a sideways drag and reports a tap with its place inside the picture. */
export function onStage(el: HTMLElement, tap: (x: number, y: number) => void) {
  const down = (e: PointerEvent) => { stage.hold(); drag = { x: e.clientX, turn: stage.turn, moved: false, at: e.clientX, t: e.timeStamp, v: 0 }; el.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (!el.hasPointerCapture(e.pointerId) || !stage.world) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) drag.moved = true; if (!drag.moved) return;
    const [lo, hi] = limits(), to = drag.turn - dx * 0.0022; stage.set(to < lo ? lo + (to - lo) * 0.25 : to > hi ? hi + (to - hi) * 0.25 : to); const ms = e.timeStamp - drag.t; if (ms > 4) { drag.v = drag.v * 0.6 - ((e.clientX - drag.at) / ms) * 0.88; drag.at = e.clientX; drag.t = e.timeStamp; }
  };
  const up = (e: PointerEvent) => {
    if (!el.hasPointerCapture(e.pointerId)) return; const [lo, hi] = limits(); if (drag.moved) { if (stage.turn < lo || stage.turn > hi) stage.face(stage.turn < lo ? lo : hi); else if (e.timeStamp - drag.t < 90) stage.roll(Math.max(-1.6, Math.min(1.6, drag.v)), lo, hi); return; }
    const r = el.getBoundingClientRect(); tap(e.clientX - r.left, e.clientY - r.top);
  };
  el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up);
  return { update(t: typeof tap) { tap = t; }, destroy() { stage.hold(); } };
}
/** HTML elements that follow points of the 3D world. The list outlives a world, so a rebuilt city keeps its labels. */
export const pins = new Map<HTMLElement, () => Vector3 | null>();
export function pin(el: HTMLElement, at: (w: World) => Vector3 | null) {
  const set = (fn: typeof at) => { pins.set(el, () => (stage.world ? fn(stage.world) : null)); stage.world?.wake(); };
  set(at); return { update: set, destroy: () => void pins.delete(el) };
}
