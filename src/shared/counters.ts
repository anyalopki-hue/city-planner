import type { Count, Counter, Data, Day } from "./types";

/** Water stands in every new planner; the rest is offered and added only when chosen. */
export const WATER_ID = "water";
export const COUNTERS: Omit<Counter, "sort">[] = [
  { id: WATER_ID, name: "Water", icon: "drop", color: "lake", unit: "glasses", goal: 8, step: 1, most: false, ml: 250 },
  { id: "coffee", name: "Coffee", icon: "cup", color: "clay", unit: "cups", goal: 2, step: 1, most: true, ml: 0 },
  { id: "steps", name: "Steps", icon: "walk", color: "moss", unit: "steps", goal: 8000, step: 500, most: false, ml: 0 },
  { id: "sleep", name: "Sleep", icon: "bed", color: "plum", unit: "hours", goal: 8, step: 0.5, most: false, ml: 0 },
  { id: "vitamins", name: "Vitamins", icon: "pill", color: "sand", unit: "pills", goal: 1, step: 1, most: false, ml: 0 },
];
export const countOn = (list: Count[], id: string, day: Day) => list.find((c) => c.counterId === id && c.date === day)?.n ?? 0;
/** A limit is kept while the number stays at or below it. */
export const goalMet = (c: Pick<Counter, "goal" | "most">, n: number) => c.goal > 0 && (c.most ? n <= c.goal : n >= c.goal);
/** Halves and quarters stay exact, nothing goes below zero. */
export const tidy = (n: number) => Math.max(0, Math.round(n * 100) / 100);
export function putCount(d: Data, id: string, day: Day, n: number) { n = Math.min(1_000_000, tidy(n)); d.counts = d.counts.filter((c) => !(c.counterId === id && c.date === day)); if (n > 0) d.counts.push({ counterId: id, date: day, n }); }
export const num = (n: number) => tidy(n).toLocaleString("en-US");
/** 750 ml, 1.75 L */
export const volume = (ml: number) => (ml < 1000 ? `${num(ml)} ml` : `${num(ml / 1000)} L`);
/** One of a thing: "1 glass", "1 cup". */
export const unitOf = (unit: string, n: number) => (n !== 1 ? unit : unit === "glasses" ? "glass" : /[^s]s$/.test(unit) ? unit.slice(0, -1) : unit);
/** The whole sentence, so that a number never stands without its meaning. */
export function says(c: Counter, n: number) {
  const main = c.goal ? `${num(n)} of ${num(c.goal)} ${unitOf(c.unit, c.goal)}${c.most ? " at most" : ""}` : `${num(n)} ${unitOf(c.unit, n)}`;
  return { main, more: c.ml ? (c.goal ? `${volume(n * c.ml)} of ${volume(c.goal * c.ml)}` : volume(n * c.ml)) : "" };
}
