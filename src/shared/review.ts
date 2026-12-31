import { addDays, daysBetween } from "./dates";
import { goalMet } from "./counters";
import type { HabitBook } from "./habits";
import type { Data, Day, Habit } from "./types";

/** What really happened between two dates, both included. Nothing after today is counted. */
export function review(data: Data, book: HabitBook, from: Day, to: Day, today: Day) {
  const end = to < today ? to : today, within = (d: Day | null) => !!d && d >= from && d <= end; let lit = 0, part = 0, rest = 0, planned = 0;
  for (let d = from; d <= end; d = addDays(d, 1)) { const s = book.state(d); if (s === "lit") lit++; else if (s === "part") part++; else if (s === "rest") rest++; if (s !== "none" && s !== "rest" && !(d === today && s !== "lit")) planned++; }
  const habits = book.habits.map((h: Habit) => ({ habit: h, rate: book.rate(h, from, to, today) })).filter((r) => r.rate);
  const tasks = data.tasks.filter((t) => within(t.date)), notes = data.notes.filter((n) => within(n.date) && (n.line || n.mood >= 0 || n.tags.length));
  const counters = [...data.counters].sort((a, b) => a.sort - b.sort).map((c) => { const rows = data.counts.filter((x) => x.counterId === c.id && within(x.date)); return { counter: c, days: rows.length, total: rows.reduce((n, x) => n + x.n, 0), good: rows.filter((x) => goalMet(c, x.n)).length }; }).filter((x) => x.days);
  const tags = new Map<string, number>(); for (const n of notes) for (const t of n.tags) tags.set(t, (tags.get(t) ?? 0) + 1);
  return { days: end < from ? 0 : daysBetween(from, end) + 1, lit, part, rest, planned, habits, tasksDone: tasks.filter((t) => t.done).length, tasksAll: tasks.length, steps: data.steps.filter((s) => within(s.doneOn)), counters, notes, tags: [...tags].sort((a, b) => b[1] - a[1]) };
}
