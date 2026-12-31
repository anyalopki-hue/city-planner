import { store } from "./store.svelte";
import { type Choice, ui } from "./ui.svelte";

let quietUntil = 0;
/** After a long press the finger still lifts: that lift is not a tap. */
addEventListener("click", (e) => { if (performance.now() < quietUntil) { e.preventDefault(); e.stopPropagation(); quietUntil = 0; } }, true);
/** The finger is already up: only the click that follows at once is dropped. */
export const lifted = () => { quietUntil = performance.now() + 320; };
/** The finger is still down: wait until it lifts. */
export const hush = () => { quietUntil = performance.now() + 5000; const ends = ["pointerup", "pointercancel"], up = () => { lifted(); for (const k of ends) removeEventListener(k, up, true); }; for (const k of ends) addEventListener(k, up, true); };
export interface Held { title: string; items: () => Choice[] }
/** A long press, a right click or the menu key opens the same short menu. Every action in it can also be reached by a plain tap somewhere else. */
export function hold(el: HTMLElement, what: Held | null) {
  let timer = 0, x = 0, y = 0, last = 0;
  const show = (cx: number, cy: number) => { if (!what || performance.now() - last < 600) return; last = performance.now(); store.learn("hold"); navigator.vibrate?.(8); ui.menu = { title: what.title, x: cx, y: cy, items: what.items() }; };
  const stop = () => { clearTimeout(timer); timer = 0; el.classList.remove("held"); };
  const down = (e: PointerEvent) => { if (!what || e.button || (e.target as Element).closest("input")) return; e.stopPropagation(); x = e.clientX; y = e.clientY; stop(); el.classList.add("held"); timer = window.setTimeout(() => { stop(); hush(); show(x, y); }, 460); };
  const move = (e: PointerEvent) => { if (timer && Math.hypot(e.clientX - x, e.clientY - y) > 9) stop(); };
  const ask = (e: MouseEvent) => { if (!what || (e.target as Element).closest("input")) return; e.preventDefault(); e.stopPropagation(); stop(); const r = el.getBoundingClientRect(), key = !e.clientX && !e.clientY; show(key ? r.left + 40 : e.clientX, key ? r.top + r.height / 2 : e.clientY); };
  el.classList.add("holds"); el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); for (const k of ["pointerup", "pointercancel", "pointerleave"] as const) el.addEventListener(k, stop); el.addEventListener("contextmenu", ask);
  return { update(w: Held | null) { what = w; }, destroy: stop };
}
