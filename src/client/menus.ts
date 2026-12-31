import { addDays, nearDate } from "../shared/dates";
import { moveEvent } from "../shared/events";
import type { Block, CalEvent, Counter, Day, Habit, Task } from "../shared/types";
import type { Held } from "./hold";
import { store, uid } from "./store.svelte";
import { type Choice, ui } from "./ui.svelte";

/** Swaps the order of two neighbours in a sorted list. */
export function swap<T extends { id: string; sort: number }>(list: T[], id: string, by: number, find: (id: string) => T | undefined) { const i = list.findIndex((x) => x.id === id), a = list[i], b = list[i + by]; if (!a || !b) return; const x = find(a.id)!, y = find(b.id)!; [x.sort, y.sort] = [y.sort, x.sort]; }
const upDown = (n: number, i: number, go: (by: number) => void): Choice[] => [{ name: "Move up", icon: "up", off: i <= 0, run: () => go(-1) }, { name: "Move down", icon: "down", off: i < 0 || i >= n - 1, run: () => go(1) }];

/** Stays in one group: daily habits move among daily ones. */
export function habitMenu(h: Habit, day: Day): Held {
  return { title: h.name, items: () => {
    const book = store.book, every = book.plan(h, day)?.every ?? "day", peers = book.habits.filter((x) => !x.archivedOn && book.plan(x, day)?.every === every), i = peers.findIndex((x) => x.id === h.id), off = book.isSkipped(h, day);
    return [{ name: "Edit", icon: "pencil", run: () => ui.show({ kind: "habit", id: h.id }) }, ...upDown(peers.length, i, (by) => store.act((d) => swap(peers, h.id, by, (id) => d.habits.find((x) => x.id === id)))),
      { name: off ? "Take it back in" : every === "day" ? (day === store.today ? "Skip today" : "Skip this day") : `Skip this ${every}`, icon: "skip", off: !off && book.isDone(h, day), run: () => store.skip(h, day) },
      { name: "Put away, keep history", icon: "archive", run: () => store.act((d) => { const x = d.habits.find((y) => y.id === h.id); if (x) x.archivedOn = store.today; }, `${h.name} put away. Its history stays.`) },
      { name: "Delete with history", icon: "trash", warn: true, run: () => dropHabit(h) }];
  } };
}
export function dropHabit(h: Habit) { store.act((d) => { const mine = (k: string) => k.startsWith(h.id + "|"); d.habits = d.habits.filter((x) => x.id !== h.id); d.schedules = d.schedules.filter((s) => s.habitId !== h.id); d.checks = new Set([...d.checks].filter((c) => !mine(c))); d.skips = d.skips.filter((c) => !mine(c)); d.amounts = Object.fromEntries(Object.entries(d.amounts).filter(([k]) => !mine(k))); }, `${h.name} deleted`); }

export function moveTask(id: string, to: Day) { store.act((d) => { const t = d.tasks.find((x) => x.id === id); if (!t || t.date === to) return; t.sort = Math.max(-1, ...d.tasks.filter((x) => x.date === to).map((x) => x.sort)) + 1; t.date = to; t.at = null; }, `Moved to ${nearDate(to, store.today)}`); }
export function taskMenu(t: Task): Held {
  return { title: t.title, items: () => { const next = addDays(t.date < store.today ? addDays(store.today, -1) : t.date, 1); return [{ name: "Edit", icon: "pencil", run: () => ui.show({ kind: "task", id: t.id }) }, { name: `Move to ${nearDate(next, store.today)}`, icon: "next", run: () => moveTask(t.id, next) }, { name: "Skip a week", icon: "skip", run: () => moveTask(t.id, addDays(next, 6)) }, { name: "Delete", icon: "trash", warn: true, run: () => store.act((d) => { d.tasks = d.tasks.filter((x) => x.id !== t.id); }, "Task deleted") }]; } };
}
/** Moves an event. A repeating one asks first: this day only, or all of them. */
export function shiftEvent(e: CalEvent, from: Day, to: Day, time: string, at: { x: number; y: number }) {
  if (from === to && time === e.time) return; const go = (all: boolean) => store.act((d) => { d.events = moveEvent(d.events, e.id, from, to, time, all, uid()); }, `${e.title} moved to ${nearDate(to, store.today)}, ${time}`);
  if (!e.repeat) return go(true); ui.menu = { title: `Move ${e.title}`, ...at, items: [{ name: "Only this one", icon: "calendar", run: () => go(false) }, { name: "All repeats", icon: "rows", run: () => go(true) }] };
}
export function eventMenu(e: CalEvent, day: Day, at: () => { x: number; y: number }): Held {
  return { title: e.title, items: () => [{ name: "Edit", icon: "pencil", run: () => ui.show({ kind: "event", event: e, day }) }, { name: "Move to the next day", icon: "next", run: () => shiftEvent(e, day, addDays(day, 1), e.time, at()) },
    ...(e.repeat ? [{ name: "Skip this one", icon: "skip", run: () => store.act((d) => { const x = d.events.find((y) => y.id === e.id); if (x) x.skip = [...(x.skip ?? []), day]; }, `${e.title} skipped on ${nearDate(day, store.today)}`) }] : []),
    { name: e.repeat ? "Delete all repeats" : "Delete", icon: "trash", warn: true, run: () => store.act((d) => { d.events = d.events.filter((x) => x.id !== e.id); }, "Event deleted") }] };
}
export const counters = () => [...store.data.counters].sort((a, b) => a.sort - b.sort);
export function dropCounter(c: Counter) { store.act((d) => { d.counters = d.counters.filter((x) => x.id !== c.id); d.counts = d.counts.filter((x) => x.counterId !== c.id); }, `${c.name} deleted with its history`); }
export function counterMenu(c: Counter): Held {
  return { title: c.name, items: () => { const list = counters(), i = list.findIndex((x) => x.id === c.id); return [{ name: "Edit", icon: "pencil", run: () => ui.show({ kind: "counter", id: c.id }) }, ...upDown(list.length, i, (by) => store.act((d) => swap(list, c.id, by, (id) => d.counters.find((x) => x.id === id)))), { name: "Delete with history", icon: "trash", warn: true, run: () => dropCounter(c) }]; } };
}
export const BLOCK_NAMES: Record<Block, string> = { habits: "Habits", tasks: "Tasks", schedule: "Schedule", counters: "Counters", mood: "How was your day?", off: "Day off" };
export function moveBlock(b: Block, by: number) { store.act((d) => { const s = d.settings, seen = s.blocks.filter((x) => !s.hidden.includes(x)), o = seen[seen.indexOf(b) + by]; if (!o) return; const list = [...s.blocks], i = list.indexOf(b), j = list.indexOf(o); [list[i], list[j]] = [list[j]!, list[i]!]; s.blocks = list; }); }
export function hideBlock(b: Block, hide: boolean) { store.act((d) => { d.settings.hidden = hide ? [...d.settings.hidden, b] : d.settings.hidden.filter((x) => x !== b); }, hide ? `${BLOCK_NAMES[b]} is hidden. Its data stays.` : ""); }
export function blockMenu(b: Block): Held {
  return { title: BLOCK_NAMES[b], items: () => { const s = store.data.settings, seen = s.blocks.filter((x) => !s.hidden.includes(x)); return [...upDown(seen.length, seen.indexOf(b), (by) => moveBlock(b, by)), { name: "Hide from Today", icon: "hide", run: () => hideBlock(b, true) }, { name: "Arrange this screen", icon: "rows", run: () => ui.show({ kind: "arrange" }) }]; } };
}
