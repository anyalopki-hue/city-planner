import { daysBetween, daysInMonth, makeDay, monthKey, shiftMonth } from "./dates";
import type { Bill, Currency, Day, SavingsGoal, Txn } from "./types";

export const CURRENCIES: Currency[] = ["USD", "GEL", "RUB"];
const SIGN: Record<Currency, string> = { USD: "$", GEL: "₾", RUB: "₽" };

export function money(minor: number, c: Currency) {
  const abs = Math.abs(minor), whole = Math.floor(abs / 100), rest = abs % 100;
  return (minor < 0 ? "-" : "") + SIGN[c] + whole.toLocaleString("en-US") + (rest ? "." + String(rest).padStart(2, "0") : "");
}

/** "1 200,50" and "1,200.50" both read as 120050. Null when it is not a positive amount. */
export function parseMoney(text: string): number | null {
  let t = text.replace(/[\s$₾₽]/g, "");
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(t)) t = t.replace(/,/g, "");
  const m = /^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(t);
  if (!m) return null;
  const v = +m[1]! * 100 + +(m[2] ?? "").padEnd(2, "0");
  return v > 0 ? v : null;
}

export type Plan = { status: "reached" } | { status: "free"; left: number } | { status: "past"; left: number } | { status: "open"; left: number; weekly: number };

/** Weekly amount in minor units, rounded up to a whole unit. Under a week left, it is all that remains. */
export function savingsPlan(goal: SavingsGoal, saved: number, today: Day): Plan {
  const left = goal.target - saved;
  if (left <= 0) return { status: "reached" };
  if (!goal.deadline) return { status: "free", left };
  const days = daysBetween(today, goal.deadline);
  if (days < 0) return { status: "past", left };
  return { status: "open", left, weekly: Math.ceil((left * 7) / (Math.max(days, 7) * 100)) * 100 };
}
export const savedPercent = (goal: SavingsGoal, saved: number) =>
  goal.target > 0 ? Math.min(100, Math.max(0, Math.floor((saved / goal.target) * 100))) : 0;

export interface FlowRow { name: string; amount: number; percent: number | null; rest?: boolean }
export interface Flow { income: number; spent: number; left: number; rows: FlowRow[] }

/** One month in one currency: the 4 largest categories, everything else as "The rest". */
export function cashFlow(txns: Txn[], currency: Currency, month: string): Flow {
  let income = 0, spent = 0;
  const by = new Map<string, { name: string; amount: number }>();
  for (const t of txns) {
    if (t.currency !== currency || !t.date.startsWith(month)) continue;
    if (t.kind === "in") { income += t.amount; continue; }
    spent += t.amount;
    const key = t.title.trim().toLowerCase(), row = by.get(key);
    row ? (row.amount += t.amount) : by.set(key, { name: t.title.trim(), amount: t.amount });
  }
  const all = [...by.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));
  const rows: FlowRow[] = all.slice(0, 4).map((r) => ({ ...r, percent: null }));
  const rest = all.slice(4).reduce((n, r) => n + r.amount, 0);
  if (rest) rows.push({ name: "The rest", amount: rest, percent: null, rest: true });
  if (income) for (const r of rows) r.percent = Math.round((r.amount / income) * 100);
  return { income, spent, left: income - spent, rows };
}
export const balance = (txns: Txn[], c: Currency) =>
  txns.reduce((n, t) => (t.currency !== c ? n : n + (t.kind === "in" ? t.amount : -t.amount)), 0);
/** What came in during the given month and the months before it, oldest first. */
export function earnings(txns: Txn[], c: Currency, month: string, count = 6) {
  return Array.from({ length: count }, (_, i) => shiftMonth(month, i - count + 1)).map((key) => ({ key, amount: txns.reduce((n, t) => (t.kind === "in" && t.currency === c && t.date.startsWith(key) ? n + t.amount : n), 0) }));
}
/** Sources of income in one month, largest first. */
export function sources(txns: Txn[], c: Currency, month: string) {
  const by = new Map<string, { name: string; amount: number }>();
  for (const t of txns) if (t.kind === "in" && t.currency === c && t.date.startsWith(month)) { const k = t.title.trim().toLowerCase(), r = by.get(k); r ? (r.amount += t.amount) : by.set(k, { name: t.title.trim(), amount: t.amount }); }
  return [...by.values()].sort((a, b) => b.amount - a.amount);
}
/** Regular payments of a month in date order. The 31st falls on the last day of a shorter month. Months before the payment began are left out. */
export function billsOf(bills: Bill[], c: Currency, month: string, today: Day) {
  const y = +month.slice(0, 4), m = +month.slice(5);
  const rows = bills.filter((b) => b.currency === c && (b.from <= month || b.paidIn.includes(month))).map((bill) => { const date = makeDay(y, m, Math.min(bill.day, daysInMonth(y, m))), paid = bill.paidIn.includes(month); return { bill, date, paid, late: !paid && date < today }; }).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.bill.title.localeCompare(b.bill.title)));
  return { rows, left: rows.reduce((n, r) => (r.paid ? n : n + r.bill.amount), 0), current: month === monthKey(today) };
}
/** Income and spending of each month of a year in one currency. */
export function yearFlow(txns: Txn[], c: Currency, year: number) {
  const months = Array.from({ length: 12 }, (_, i) => ({ key: `${year}-${String(i + 1).padStart(2, "0")}`, income: 0, spent: 0 }));
  for (const t of txns) if (t.currency === c && +t.date.slice(0, 4) === year) { const m = months[+t.date.slice(5, 7) - 1]!; if (t.kind === "in") m.income += t.amount; else m.spent += t.amount; }
  return { months, income: months.reduce((n, m) => n + m.income, 0), spent: months.reduce((n, m) => n + m.spent, 0) };
}
/** Currencies that have any entry, so a total never mixes them. */
export const used = (txns: Txn[], bills: Bill[], goals: SavingsGoal[]) => CURRENCIES.filter((c) => [...txns, ...bills, ...goals].some((x) => x.currency === c));
