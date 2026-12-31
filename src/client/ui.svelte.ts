import type { CalEvent, Day, Goal, Letter, Txn } from "../shared/types";

/** The sheet on top of the screen. One at a time: a new one takes the place of the old. */
export type Open =
  | { kind: "habits" } | { kind: "habit"; id: string | null; every?: "day" | "week" | "month" } | { kind: "add" } | { kind: "search" } | { kind: "settings" } | { kind: "task"; id: string } | { kind: "event"; event: CalEvent | null; day: Day; time?: string }
  | { kind: "arrange" } | { kind: "counter"; id: string | null }
  | { kind: "write" } | { kind: "letter"; letter: Letter } | { kind: "goal"; goal: Goal | null } | { kind: "txn"; txn: Txn | null; way?: "in" | "out" } | { kind: "bill"; id: string | null } | { kind: "pot"; id: string | null } | { kind: "day"; day: Day } | { kind: "neighbour" } | { kind: "review" };
/** Inside another page (a preview) the browser may not save files, so there only copying is offered. */
export const framed = window.top !== window;
export async function copy(text: string) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }
/** One line of the menu that a long press or a right click opens. */
export interface Choice { name: string; icon: string; run: () => void; warn?: boolean; off?: boolean }
export interface Menu { title: string; x: number; y: number; items: Choice[] }
class Ui {
  sheet = $state.raw<Open | null>(null); show(o: Open) { this.menu = null; this.sheet = o; } close() { this.sheet = null; }
  menu = $state.raw<Menu | null>(null); /** The row whose numbers are being changed in place. */ row = $state("");
}
export const ui = new Ui();
/** A small helper for forms: runs the action and stops the page from reloading. */
export const submit = (fn: () => void) => (e: SubmitEvent) => { e.preventDefault(); fn(); };
/** Hands a file to the user: the share sheet on a phone, a download elsewhere. False when neither worked. */
export async function give(name: string, type: string, text: string): Promise<boolean> {
  const file = new File([text], name, { type }); if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if ((e as Error).name === "AbortError") return true; } }
  const url = URL.createObjectURL(file), a = Object.assign(document.createElement("a"), { href: url, download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000); return true;
}
