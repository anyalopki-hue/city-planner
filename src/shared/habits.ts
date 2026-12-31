import { addDays, daysInMonth, daysOfMonth, makeDay, mondayOf, monthKey, shiftMonth, weekday, weekOf } from "./dates";
import type { Data, Day, DayOff, Habit, OffKind, Schedule } from "./types";
export { dayIndex } from "./dates";

export const checkId = (habitId: string, d: Day) => `${habitId}|${d}`;
/** The day, week or month a skip belongs to. */
export const skipId = (habitId: string, every: Schedule["every"], d: Day) => checkId(habitId, every === "day" ? d : every === "week" ? mondayOf(d) : monthKey(d) + "-01");
/** Changes how often or how much. A number of times counts for the running week or month as a whole, everything else from today; days before keep their plan. */
export function replan(d: Data, h: Habit, today: Day, next: Partial<Pick<Schedule, "every" | "days" | "times" | "amount" | "unit">>, id: string) {
  const all = d.schedules.filter((s) => s.habitId === h.id && s.from <= today).sort((a, b) => (a.from < b.from ? -1 : 1)), was = all.at(-1), old = was ? { every: was.every, days: was.days, times: was.times, amount: was.amount, unit: was.unit } : { every: "day" as const, days: 127, times: 1, amount: undefined, unit: undefined }, plan = { ...old, ...next };
  if (was && (Object.keys(plan) as (keyof typeof plan)[]).every((k) => plan[k] === old[k])) return;
  const start = was && plan.every === old.every && plan.every !== "day" && plan.amount === old.amount && plan.unit === old.unit ? (plan.every === "week" ? mondayOf(today) : monthKey(today) + "-01") : today, from = [start, h.createdOn, was && start !== today ? was.from : ""].sort().at(-1)!;
  const { amount, unit, ...rest } = plan; d.schedules = d.schedules.filter((s) => !(s.habitId === h.id && s.from >= from)); d.schedules.push({ id, habitId: h.id, from, ...rest, ...(amount ? { amount, unit: unit || "times" } : {}) });
  // Today is weighed again with the new amount.
  if (amount !== old.amount) { const key = checkId(h.id, today), got = d.amounts[key]; if (got !== undefined && amount) { const checks = new Set(d.checks); if (got >= amount) checks.add(key); else checks.delete(key); d.checks = checks; } }
}
/** Writes how much was done. Reaching the amount ticks the habit, falling below it takes the tick away. */
export function putAmount(d: Data, h: Habit, day: Day, n: number, want: number) {
  const key = checkId(h.id, day), checks = new Set(d.checks), amounts = { ...d.amounts }; if (n > 0) amounts[key] = n; else delete amounts[key]; if (n >= want) checks.add(key); else checks.delete(key); d.amounts = amounts; d.checks = checks;
}
/** "part": some habits done. "rest": a day off that was not fully done anyway. "none": nothing was planned. */
export type DayState = "lit" | "part" | "unlit" | "rest" | "none";

/** Answers every question about habits and windows from one snapshot of the data. */
export class HabitBook {
  readonly habits: Habit[];
  private plans = new Map<string, Schedule[]>(); private off = new Map<Day, OffKind>(); private skips: Set<string>; private memo = new Map<Day, { due: number; done: number; sum: number; flex: boolean }>();
  constructor(habits: Habit[], schedules: Schedule[], readonly checks: Set<string>, offDays: DayOff[] = [], private amounts: Record<string, number> = {}, skips: string[] = []) {
    this.skips = new Set(skips); for (const o of offDays) this.off.set(o.date, o.kind);
    this.habits = [...habits].sort((a, b) => a.sort - b.sort);
    for (const s of [...schedules].sort((a, b) => (a.from < b.from ? -1 : 1))) { const list = this.plans.get(s.habitId); if (list) list.push(s); else this.plans.set(s.habitId, [s]); }
  }
  static of = (d: Data) => new HabitBook(d.habits, d.schedules, d.checks, d.offDays, d.amounts, d.skips);
  isDone = (h: Habit, d: Day) => this.checks.has(checkId(h.id, d));
  /** What was put in so far, for a habit with an amount. */
  amount = (h: Habit, d: Day) => this.amounts[checkId(h.id, d)] ?? 0;
  /** How far one habit got on one day, 0 to 1. */
  part(h: Habit, d: Day) { if (this.isDone(h, d)) return 1; const want = this.plan(h, d)?.amount; return want ? Math.min(0.99, this.amount(h, d) / want) : 0; }
  isSkipped(h: Habit, d: Day) { const s = this.plan(h, d); return !!s && this.skips.has(skipId(h.id, s.every, d)); }
  alive = (h: Habit, d: Day) => d >= h.createdOn && !(h.archivedOn && d >= h.archivedOn);
  /** The plan in force on that date, so later edits never rewrite history. */
  plan(h: Habit, d: Day): Schedule | null { if (!this.alive(h, d)) return null; let found: Schedule | null = null; for (const s of this.plans.get(h.id) ?? []) if (s.from <= d) found = s; return found; }
  isScheduled(h: Habit, d: Day) { const s = this.plan(h, d); return s?.every === "day" && (s.days & (1 << weekday(d))) !== 0; }
  /** Daily habits planned for this date. They decide how bright its window is. */
  on = (d: Day) => this.habits.filter((h) => this.isScheduled(h, d));
  weekly = (d: Day) => this.habits.filter((h) => this.plan(h, d)?.every === "week");
  monthly = (d: Day) => this.habits.filter((h) => this.plan(h, d)?.every === "month");
  dayOff = (d: Day) => this.off.get(d) ?? null;
  private sum(d: Day) {
    let m = this.memo.get(d); if (m) return m; m = { due: 0, done: 0, sum: 0, flex: false };
    for (const h of this.habits) { const s = this.plan(h, d); if (!s) continue; if (s.every === "day") { if (s.days & (1 << weekday(d))) { const p = this.part(h, d); if (p < 1 && this.isSkipped(h, d)) continue; m.due++; m.sum += p; if (p === 1) m.done++; } } else if (this.isDone(h, d)) m.flex = true; }
    this.memo.set(d, m); return m;
  }
  counts = (d: Day) => { const { due, done } = this.sum(d); return { due, done }; };
  /** Share of the day's habits that are done, 0 to 1. A day without daily habits lights up when a weekly or monthly one was done. */
  share(d: Day) { const m = this.sum(d); return m.due ? (m.done === m.due ? 1 : m.sum / m.due) : m.flex ? 1 : 0; }
  state(d: Day): DayState { const s = this.share(d); if (s === 1) return "lit"; if (this.off.has(d)) return "rest"; return !this.sum(d).due ? "none" : s ? "part" : "unlit"; }
  timesInWeek = (h: Habit, d: Day) => weekOf(d).filter((x) => this.isDone(h, x)).length;
  timesInMonth = (h: Habit, d: Day) => daysOfMonth(monthKey(d)).filter((x) => this.isDone(h, x)).length;
  /** Done and wanted in the current week or month. */
  period(h: Habit, d: Day) { const s = this.plan(h, d); const week = s?.every !== "month"; return { done: week ? this.timesInWeek(h, d) : this.timesInMonth(h, d), times: s?.times ?? 1, word: week ? "week" : "month" } as const; }

  litInMonth(year: number, m: number, today: Day) { let n = 0; for (let i = 1; i <= daysInMonth(year, m); i++) { const d = makeDay(year, m, i); if (d <= today && this.state(d) === "lit") n++; } return n; }
  /** The month with most lit windows so far, null while the city is dark. */
  brightest(year: number, today: Day) { const all = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, lit: this.litInMonth(year, i + 1, today) })), best = all.reduce((a, b) => (b.lit > a.lit ? b : a)); return best.lit ? best : null; }
  litInYear(year: number, today: Day) { let n = 0; for (let m = 1; m <= 12; m++) n += this.litInMonth(year, m, today); return n; }
  /** Days that were lit right after a planned day that was not: coming back counts, streaks do not. */
  comebacks(year: number, today: Day) {
    let n = 0, dark = false;
    for (let d = makeDay(year, 1, 1); d <= today && d.startsWith(String(year)); d = addDays(d, 1)) { const s = this.state(d); if (s === "lit") { if (dark) n++; dark = false; } else if ((s === "part" || s === "unlit") && d !== today) dark = true; }
    return n;
  }
  /** Weekday (Monday = 0) that is lit most often, null before the first lit day. */
  bestWeekday(year: number, today: Day) {
    const lit = Array(7).fill(0) as number[], all = Array(7).fill(0) as number[];
    for (let d = makeDay(year, 1, 1); d <= today && d.startsWith(String(year)); d = addDays(d, 1)) { const s = this.state(d), w = weekday(d); if (s === "none" || s === "rest" || (d === today && s !== "lit")) continue; all[w]!++; if (s === "lit") lit[w]!++; }
    const share = lit.map((n, i) => (all[i] ? n / all[i]! : 0)), top = Math.max(...share); return top ? share.indexOf(top) : null;
  }
  /** How often a habit was done when it was planned, between two dates. The running day, week or month counts only once it is complete, days off only when done. Null when nothing was planned. */
  rate(h: Habit, from: Day, to: Day, today: Day): { done: number; due: number } | null {
    let done = 0, due = 0; const end = to < today ? to : today, start = from > h.createdOn ? from : h.createdOn;
    const weeks = new Set<string>(), months = new Set<string>();
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const s = this.plan(h, d); if (!s) continue;
      if (s.every === "day") { if (!(s.days & (1 << weekday(d)))) continue; const ok = this.isDone(h, d); if (!ok && (d === today || this.off.has(d) || this.isSkipped(h, d))) continue; due++; if (ok) done++; continue; }
      const week = s.every === "week", key = week ? mondayOf(d) : monthKey(d), seen = week ? weeks : months; if (seen.has(key)) continue; seen.add(key);
      const ok = (week ? this.timesInWeek(h, d) : this.timesInMonth(h, d)) >= s.times, last = week ? addDays(key, 6) : addDays(shiftMonth(key, 1) + "-01", -1), first = week ? key : key + "-01";
      if (!ok && (last >= today || first < h.createdOn || this.isSkipped(h, d))) continue; due++; if (ok) done++;
    }
    return due ? { done, due } : null;
  }
  percent(h: Habit, today: Day) { const r = this.rate(h, h.createdOn, today, today); return r ? Math.round((r.done / r.due) * 100) : null; }
}
