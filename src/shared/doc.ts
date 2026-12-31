import { isColor } from "./colors";
import { isDay } from "./dates";
import { checkId } from "./habits";
import { CURRENCIES } from "./money";
import { COUNTERS, WATER_ID } from "./counters";
import { BLOCKS, type Count, type Data, EVERY_DAY, TAGS } from "./types";

/** The saved file. Raise VERSION together with a new step in `upgrade`. */
export const VERSION = 2, APP = "city-planner";
type Raw = Record<string, unknown>;
export const emptyData = (): Data => ({
  habits: [], schedules: [], checks: new Set(), amounts: {}, skips: [], counters: [{ ...COUNTERS[0]!, sort: 0 }], counts: [], tasks: [], events: [], goals: [], steps: [], txns: [], savingsGoals: [], savingsEntries: [], offDays: [], letters: [], notes: [], bills: [], neighbours: [],
  settings: { evening: { on: false, time: "21:00" }, dayFrom: "09:00", dayTo: "22:00", blocks: [...BLOCKS], hidden: [], tags: [...TAGS], presets: { USD: [2000, 5000, 10000], GEL: [5000, 10000, 20000], RUB: [100000, 300000, 500000] } },
});
/** Done habits are written as one list of dates per habit, which keeps years of history small. */
export function pack(data: Data, savedAt: string) {
  const checks: Record<string, string[]> = {}; for (const c of [...data.checks].sort()) { const i = c.lastIndexOf("|"); (checks[c.slice(0, i)] ??= []).push(c.slice(i + 1)); }
  return { app: APP, version: VERSION, savedAt, data: { ...data, checks } };
}
export class Unreadable extends Error {}
/** Files of the first version kept one row for every glass of water. Each day becomes one number, nothing is lost. */
function upgrade(d: Raw, version: number): Raw {
  if (version >= 2) return d; const s = (d.settings ?? {}) as Raw, goal = Number.isSafeInteger(s.waterGoal) && (s.waterGoal as number) > 0 && (s.waterGoal as number) <= 20 ? (s.waterGoal as number) : COUNTERS[0]!.goal, days = new Map<unknown, number>();
  const rows = Array.isArray(d.water) ? (d.water as Raw[]) : [], lost: Raw[] = [], seen = new Set<unknown>(); for (const w of rows) if (w && isDay(w.date) && !seen.has(w.id)) { seen.add(w.id); days.set(w.date, (days.get(w.date) ?? 0) + 1); } else lost.push({});
  return { ...d, counters: [{ ...COUNTERS[0]!, goal, sort: 0 }], counts: [...[...days].map(([date, n]): Count => ({ counterId: WATER_ID, date: date as string, n })), ...lost], notes: Array.isArray(d.notes) ? (d.notes as Raw[]).map((n) => ({ tags: [], ...n })) : d.notes };
}

/** Reads a saved file or a backup. Rows that make no sense are left out and counted, never guessed. */
export function unpack(raw: unknown): { data: Data; savedAt: string; dropped: number } {
  const doc = raw as Raw; if (!doc || typeof doc !== "object" || doc.app !== APP || !doc.data || typeof doc.data !== "object") throw new Unreadable("This is not a City Planner backup.");
  if (typeof doc.version !== "number" || doc.version > VERSION) throw new Unreadable("This backup comes from a newer version of City Planner.");
  const d = upgrade(doc.data as Raw, doc.version), out = emptyData(); let dropped = 0;
  const str = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 4000, int = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v), num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v), time = (v: unknown): v is string => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v), month = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v), one = <T>(list: readonly T[], v: unknown): v is T => list.includes(v as T), or = (ok: (v: unknown) => boolean) => (v: unknown) => v === null || ok(v), bool = (v: unknown) => typeof v === "boolean", plus = (v: unknown) => num(v) && v > 0 && v <= 1_000_000, words = (v: unknown) => Array.isArray(v) && v.length <= 60 && v.every((x) => str(x) && x.length <= 60), cur = (v: unknown) => one(CURRENCIES, v);
  /** Takes the listed fields of each row when all of them are right. */
  const rows = <T>(name: keyof Data, shape: Record<string, (v: unknown) => boolean>, more: Record<string, (v: unknown) => boolean> = {}): T[] => {
    const seen = new Set<unknown>(), list = d[name]; if (list === undefined) return []; if (!Array.isArray(list)) { dropped++; return []; }
    return list.filter((r: Raw) => { const ok = !!r && typeof r === "object" && Object.entries(shape).every(([k, f]) => f(r[k])) && !(r.id !== undefined && seen.has(r.id)); if (ok) seen.add(r.id ?? {}); else dropped++; return ok; }).map((r: Raw) => Object.fromEntries([...Object.keys(shape), ...Object.keys(more).filter((k) => r[k] !== undefined && more[k]!(r[k]))].map((k) => [k, r[k]])) as T);
  };
  out.habits = rows("habits", { id: str, name: str, icon: str, sort: num, createdOn: isDay, archivedOn: or(isDay), remindAt: or(time) }, { color: isColor });
  const known = new Set(out.habits.map((h) => h.id)), habit = (v: unknown) => known.has(v as string);
  out.schedules = rows("schedules", { id: str, habitId: habit, from: isDay, every: (v) => one(["day", "week", "month"], v), days: (v) => int(v) && v >= 0 && v <= EVERY_DAY, times: (v) => int(v) && v >= 1 && v <= 31 }, { amount: plus, unit: str });
  for (const [id, days] of Object.entries((d.checks ?? {}) as Record<string, unknown>)) for (const day of Array.isArray(days) ? days : []) if (known.has(id) && isDay(day)) out.checks.add(checkId(id, day)); else dropped++;
  const mine = (key: string) => { const i = key.lastIndexOf("|"); return known.has(key.slice(0, i)) && isDay(key.slice(i + 1)); };
  for (const [key, n] of Object.entries((d.amounts ?? {}) as Raw)) if (mine(key) && plus(n)) out.amounts[key] = n as number; else dropped++;
  for (const key of Array.isArray(d.skips) ? d.skips : []) if (typeof key === "string" && mine(key)) out.skips.push(key); else dropped++;
  if (Array.isArray(d.counters)) out.counters = rows("counters", { id: str, name: str, icon: str, unit: str, goal: (v) => num(v) && v >= 0 && v <= 1_000_000, step: plus, most: bool, ml: (v) => num(v) && v >= 0 && v <= 5000, sort: num }, { color: isColor });
  const counter = new Set(out.counters.map((c) => c.id)), once = new Set<string>(); out.counts = rows<Count>("counts", { counterId: (v) => counter.has(v as string), date: isDay, n: plus }).filter((c) => { const k = c.counterId + c.date; if (once.has(k)) { dropped++; return false; } once.add(k); return true; });
  out.tasks = rows("tasks", { id: str, date: isDay, sort: num, title: str, done: bool, minutes: (v) => int(v) && v > 0 && v <= 1440, at: or(time) });
  out.events = rows("events", { id: str, title: str, date: isDay, time, minutes: (v) => int(v) && v > 0 && v <= 10080, remindMin: or(int), repeat: (v) => one(["", "week", "month", "year"], v) }, { color: isColor, skip: (v) => Array.isArray(v) && v.every(isDay) });
  out.goals = rows("goals", { id: str, title: str, sort: num, form: (v) => one(["tower", "rotunda", "arch", "lighthouse"], v), createdOn: isDay, deadline: or(isDay) });
  const goal = new Set(out.goals.map((g) => g.id)); out.steps = rows("steps", { id: str, goalId: (v) => goal.has(v as string), parentId: or(str), title: str, sort: num, doneOn: or(isDay) }); const step = new Set(out.steps.map((s) => s.id)); out.steps = out.steps.filter((s) => !s.parentId || step.has(s.parentId) || (dropped++, false));
  out.txns = rows("txns", { id: str, currency: cur, date: isDay, title: str, amount: (v) => int(v) && v > 0, kind: (v) => one(["in", "out"], v) }, { billId: str });
  out.bills = rows("bills", { id: str, currency: cur, title: str, amount: (v) => int(v) && v > 0, day: (v) => int(v) && v >= 1 && v <= 31, from: month, paidIn: (v) => Array.isArray(v) && v.every(month) });
  out.savingsGoals = rows("savingsGoals", { id: str, currency: cur, name: str, target: (v) => int(v) && v > 0, deadline: or(isDay) }); const pot = new Set(out.savingsGoals.map((g) => g.id)); out.savingsEntries = rows("savingsEntries", { id: str, goalId: (v) => pot.has(v as string), amount: (v) => int(v) && v !== 0, date: isDay });
  out.offDays = rows("offDays", { date: isDay, kind: (v) => one(["rest", "sick", "holiday"], v) }); out.letters = rows("letters", { id: str, text: str, writtenOn: isDay, opensOn: isDay, read: bool }); out.notes = rows("notes", { date: isDay, mood: (v) => int(v) && v >= -1 && v <= 4, line: (v) => typeof v === "string", tags: words }); out.neighbours = rows("neighbours", { id: str, name: str, light: (v) => num(v) && v >= 0 && v <= 1, date: isDay });
  const s = (d.settings ?? {}) as Raw, e = s.evening as Raw | undefined; if (e && bool(e.on) && time(e.time)) out.settings.evening = { on: e.on as boolean, time: e.time }; if (time(s.dayFrom) && time(s.dayTo) && s.dayFrom < s.dayTo) { out.settings.dayFrom = s.dayFrom; out.settings.dayTo = s.dayTo; }
  if (words(s.tags)) out.settings.tags = [...new Set(s.tags as string[])]; if (Array.isArray(s.blocks)) { const had = s.blocks.filter((b, i, l) => one(BLOCKS, b) && l.indexOf(b) === i); out.settings.blocks = [...had, ...BLOCKS.filter((b) => !had.includes(b))]; } if (Array.isArray(s.hidden)) out.settings.hidden = BLOCKS.filter((b) => (s.hidden as unknown[]).includes(b));
  const pr = s.presets as Record<string, unknown> | undefined; for (const c of CURRENCIES) { const p = pr?.[c]; if (Array.isArray(p) && p.length === 3 && p.every((v) => int(v) && v > 0)) out.settings.presets[c] = p; }
  return { data: out, savedAt: typeof doc.savedAt === "string" ? doc.savedAt : "", dropped };
}
