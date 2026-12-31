import { type Data, type Day, EVERY_DAY, type Habit, type Schedule } from "../shared/types";
import { uid } from "./store.svelte";

/** Ready-made habits. `first` marks the few shown on the very first screen. */
export interface Template { name: string; icon: string; color: string; every: "day" | "week" | "month"; times: number; amount?: number; unit?: string; first?: boolean }
export const TEMPLATES: Template[] = [
  { name: "Walk", icon: "walk", color: "moss", every: "day", times: 1, amount: 20, unit: "min", first: true }, { name: "Read", icon: "book", color: "clay", every: "day", times: 1, amount: 10, unit: "pages", first: true }, { name: "Cook at home", icon: "pan", color: "sand", every: "day", times: 1, first: true }, { name: "Phone away by 22:00", icon: "moon", color: "plum", every: "day", times: 1, first: true },
  { name: "Stretch", icon: "sun", color: "sand", every: "day", times: 1, amount: 5, unit: "min" }, { name: "Write three lines", icon: "pencil", color: "stone", every: "day", times: 1 }, { name: "Practise a language", icon: "book", color: "lake", every: "day", times: 1, amount: 15, unit: "min" }, { name: "Tidy up", icon: "home", color: "sea", every: "day", times: 1, amount: 10, unit: "min" },
  { name: "Work out", icon: "gym", color: "lake", every: "week", times: 3, first: true }, { name: "Call someone close", icon: "heart", color: "rose", every: "week", times: 1, first: true }, { name: "Play music", icon: "music", color: "plum", every: "week", times: 2 }, { name: "Go outside the city", icon: "leaf", color: "moss", every: "week", times: 1 },
  { name: "Go over my money", icon: "wallet", color: "sea", every: "month", times: 1, first: true }, { name: "Visit family", icon: "home", color: "rose", every: "month", times: 2, first: true }, { name: "Finish a book", icon: "book", color: "clay", every: "month", times: 1 },
];
export function addHabit(d: Data, today: Day, h: Pick<Habit, "name" | "icon" | "color" | "remindAt">, s: Pick<Schedule, "every" | "days" | "times" | "amount" | "unit">) {
  const id = uid(), { amount, unit, ...rest } = s; d.habits.push({ id, ...h, sort: Math.max(-1, ...d.habits.map((x) => x.sort)) + 1, createdOn: today, archivedOn: null }); d.schedules.push({ id: uid(), habitId: id, from: today, ...rest, ...(amount ? { amount, unit: unit || "times" } : {}) });
}
export const useTemplate = (d: Data, today: Day, t: Template) => addHabit(d, today, { name: t.name, icon: t.icon, color: t.color, remindAt: null }, { every: t.every, days: t.every === "day" ? EVERY_DAY : 0, times: t.times, amount: t.amount, unit: t.unit });
/** "20 min", "3 a week" or nothing. */
export const about = (t: Template) => (t.amount ? `${t.amount} ${t.unit}` : t.every === "day" ? "" : `${t.times} a ${t.every}`);
