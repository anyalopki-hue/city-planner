import { describe, expect, it } from "vitest";
import { exampleData } from "../../src/client/example";
import { addDays, clockIn, daysInYear, isDay, mondayOf, nearDate, todayIn, weekday } from "../../src/shared/dates";
import { emptyData, pack, unpack } from "../../src/shared/doc";
import { eventsOn, icsOf, moveEvent, occurs } from "../../src/shared/events";
import { fitTasks, gaps, toMin, toTime } from "../../src/shared/fit";
import { deadlineText, finishedOn, history, isDone, progress } from "../../src/shared/goals";
import { checkId, HabitBook, putAmount, replan, skipId } from "../../src/shared/habits";
import { billsOf, cashFlow, earnings, money, parseMoney, savingsPlan, sources, yearFlow } from "../../src/shared/money";
import { readLight, writeLight } from "../../src/shared/light";
import { goalMet, putCount, says } from "../../src/shared/counters";
import { fallOf, skyFor } from "../../src/client/world/sky";
import { review } from "../../src/shared/review";
import type { CalEvent, Data, Step, Txn } from "../../src/shared/types";

const T = "2027-03-18";
/** Two daily habits since January 1, one weekly (3 times), one monthly (2 times). */
function base(): Data { const d = emptyData(); for (const [id, every, times] of [["a", "day", 1], ["b", "day", 1], ["w", "week", 3], ["m", "month", 2]] as const) { d.habits.push({ id, name: id, icon: "walk", sort: d.habits.length, createdOn: "2027-01-01", archivedOn: null, remindAt: null }); d.schedules.push({ id: "s" + id, habitId: id, from: "2027-01-01", every, days: every === "day" ? 127 : 0, times }); } return d; }
const tick = (d: Data, id: string, ...days: string[]) => { for (const x of days) d.checks.add(checkId(id, x)); return d; }, of = HabitBook.of;

describe("dates", () => {
  it("handles leap years, weekdays and clock changes", () => {
    expect([daysInYear(2027), daysInYear(2028)]).toEqual([365, 366]); expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); expect(weekday(T)).toBe(3); expect(addDays("2027-03-27", 2)).toBe("2027-03-29"); expect(mondayOf("2027-01-01")).toBe("2026-12-28"); expect(["2027-02-29", "2028-02-29", "2027-13-01", "x"].map(isDay)).toEqual([false, true, false, false]);
  });
  it("changes the day at local midnight in every time zone", () => {
    expect(todayIn("Asia/Tbilisi", new Date("2026-12-31T19:59:59Z"))).toBe("2026-12-31"); expect(todayIn("Asia/Tbilisi", new Date("2026-12-31T20:00:00Z"))).toBe("2027-01-01"); expect(todayIn("America/New_York", new Date("2027-01-01T04:59:00Z"))).toBe("2026-12-31"); expect(clockIn("Asia/Tbilisi", new Date("2027-01-01T20:05:00Z"))).toBe("00:05");
    expect([nearDate(T, T), nearDate(addDays(T, 1), T), nearDate("2026-12-31", T)]).toEqual(["Today", "Tomorrow", "Dec 31, 2026"]);
  });
});
describe("habits", () => {
  it("lights a window only when every daily habit is done", () => {
    const d = tick(base(), "a", T); expect([of(d).state(T), of(d).share(T)]).toEqual(["part", 0.5]); tick(d, "b", T); expect([of(d).state(T), of(d).litInYear(2027, T)]).toEqual(["lit", 1]); expect(of(d).state(addDays(T, 1))).toBe("unlit"); expect(of(d).state("2026-12-31")).toBe("none");
  });
  it("counts a week from Monday, also across New Year", () => {
    const d = base(); for (const h of d.habits) h.createdOn = "2026-12-01"; for (const s of d.schedules) s.from = "2026-12-01"; tick(d, "w", "2026-12-28", "2026-12-31", "2027-01-02"); const w = d.habits[2]!, b = of(d); expect([b.timesInWeek(w, "2027-01-01"), b.timesInWeek(w, "2027-01-04"), b.timesInWeek(w, "2026-12-27")]).toEqual([3, 0, 0]); expect(b.rate(w, "2026-12-28", "2027-01-03", T)).toEqual({ done: 1, due: 1 });
  });
  it("counts a month to its last day and leaves the running one alone", () => {
    const d = tick(base(), "m", "2027-01-31", "2027-02-01", "2027-02-28", "2027-03-01"), m = d.habits[3]!, b = of(d); expect(["2027-01-05", "2027-02-10", T].map((x) => b.timesInMonth(m, x))).toEqual([1, 2, 1]); expect(b.rate(m, "2027-01-01", T, T)).toEqual({ done: 1, due: 2 }); expect(b.period(m, T)).toEqual({ done: 1, times: 2, word: "month" });
  });
  it("lets a weekly or monthly habit light a day without daily ones", () => { const d = base(); d.schedules = d.schedules.filter((s) => s.every !== "day"); expect(of(d).state(T)).toBe("none"); expect(of(tick(d, "w", T)).state(T)).toBe("lit"); });
  it("keeps the past when a plan changes or a habit is archived", () => {
    const d = tick(tick(base(), "a", "2027-03-01"), "b", "2027-03-01"); d.schedules.push({ id: "n", habitId: "a", from: T, every: "day", days: 1 << weekday(T), times: 1 }, { id: "k", habitId: "b", from: T, every: "week", days: 0, times: 2 }); const b = of(d); expect([b.state("2027-03-01"), b.on("2027-03-01").length, b.on(T).length, b.on(addDays(T, 1)).length, b.weekly(T).length]).toEqual(["lit", 2, 1, 0, 2]); d.habits[0]!.archivedOn = T; expect([of(d).on(T).length, of(d).on("2027-03-01").length]).toEqual([0, 2]);
  });
  it("never counts a day off as missed", () => { const d = base(); d.offDays = [{ date: "2027-03-02", kind: "sick" }]; for (let x = "2027-01-01"; x < T; x = addDays(x, 1)) if (x !== "2027-03-02") tick(d, "a", x); expect([of(d).state("2027-03-02"), of(d).percent(d.habits[0]!, T)]).toEqual(["rest", 100]); });
  it("counts comebacks, not streaks", () => { const d = base(); for (const x of ["2027-01-01", "2027-01-03", "2027-01-04", "2027-01-08"]) { tick(d, "a", x); tick(d, "b", x); } expect(of(d).comebacks(2027, T)).toBe(2); expect(of(emptyData()).bestWeekday(2027, T)).toBeNull(); });
});
describe("events", () => {
  const e: CalEvent = { id: "1", title: "Rent, flat; 2", date: "2027-01-31", time: "23:30", minutes: 60, remindMin: 15, repeat: "month" };
  it("repeats on the last day of a shorter month", () => { expect(["2027-02-28", "2027-03-31", "2027-04-30", "2027-04-29", "2026-12-31"].map((d) => occurs(e, d))).toEqual([true, true, true, false, false]); const leap = { ...e, date: "2028-02-29", repeat: "year" as const }; expect(["2029-02-28", "2032-02-29", "2032-02-28"].map((d) => occurs(leap, d))).toEqual([true, true, false]); expect(eventsOn([{ ...e, repeat: "week" }], "2027-02-07").length).toBe(1); });
  it("writes a calendar file that runs past midnight", () => { const s = icsOf(e); expect(s).toContain("DTSTART:20270131T233000"); expect(s).toContain("DTEND:20270201T003000"); expect(s).toContain("SUMMARY:Rent\\, flat\\; 2"); expect(s).toContain("TRIGGER:-PT15M"); });
});
describe("goals", () => {
  const s = (id: string, doneOn: string | null, parentId: string | null = null, sort = 0): Step => ({ id, goalId: "g", parentId, title: id, sort, doneOn });
  it("counts the parts of a split step instead of the step", () => { const list = [s("1", T, null, 0), s("2", null, null, 1), s("2a", "2027-03-01", "2", 0), s("2b", null, "2", 1), s("3", null, null, 2)]; expect(progress(list, "g")).toMatchObject({ done: 2, total: 4, percent: 50, next: { id: "2b" }, complete: false }); expect([isDone(list, list[1]!), finishedOn(list, "g")]).toEqual([false, null]); list[3]!.doneOn = T; list[4]!.doneOn = "2027-03-20"; expect([progress(list, "g").complete, finishedOn(list, "g"), history(list, "g")[0]!.id]).toEqual([true, "2027-03-20", "3"]); });
  it("speaks about a deadline plainly", () => { const g = { id: "g", title: "", sort: 0, form: "tower" as const, createdOn: T, deadline: addDays(T, 1) }; expect(deadlineText(g, T, false)).toEqual({ late: false, text: "1 day left" }); expect(deadlineText(g, addDays(T, 3), false)).toEqual({ late: true, text: "2 days past the date" }); expect(deadlineText(g, T, true)).toBeNull(); });
});
describe("free time", () => {
  const work = { start: toMin("10:00"), minutes: 420 }, call = { start: toMin("19:00"), minutes: 30 };
  it("places tasks around events with a pause, in order", () => { const r = fitTasks([{ id: "a", minutes: 15 }, { id: "b", minutes: 45 }, { id: "c", minutes: 60 }], [call, work], toMin("09:00"), toMin("22:00")); expect(r.placed.map((p) => p.id + toTime(p.start))).toEqual(["a09:00", "b17:15", "c19:45"]); expect(r.left).toEqual([]); });
  it("says what does not fit and survives overlapping events", () => { expect(fitTasks([{ id: "a", minutes: 90 }], [work], toMin("09:00"), toMin("18:00")).left).toEqual(["a"]); expect(gaps([{ start: 600, minutes: 120 }, { start: 630, minutes: 30 }], 540, 780, 0)).toEqual([{ start: 540, end: 600 }, { start: 720, end: 780 }]); });
});
describe("money", () => {
  const g = { id: "j", currency: "USD" as const, name: "Japan", target: 300_000, deadline: "2027-12-31" };
  const t = (title: string, amount: number, date: string, kind: "in" | "out" = "out", currency: "USD" | "GEL" = "USD"): Txn => ({ id: title + date, currency, date, title, amount: amount * 100, kind });
  const list = [t("Salary", 2400, "2027-03-01", "in"), t("Rent", 1100, "2027-03-02"), t("Groceries", 286, "2027-03-14"), t("Eating out", 124, "2027-03-13"), t("Transport", 90, "2027-03-05"), t("Gym", 35, "2027-03-03"), t("Salary", 2300, "2027-02-01", "in"), t("Design", 350, "2027-02-18", "in"), t("Salary", 9999, "2026-12-31", "in"), t("Lunch", 50, "2027-03-01", "out", "GEL")];
  it("rounds the weekly amount up", () => { expect(savingsPlan(g, 205_000, T)).toEqual({ status: "open", left: 95_000, weekly: 2400 }); expect(savingsPlan(g, 225_000, T)).toEqual({ status: "open", left: 75_000, weekly: 1900 }); expect(savingsPlan(g, 300_000, T).status).toBe("reached"); expect(savingsPlan(g, 205_000, "2028-01-01")).toEqual({ status: "past", left: 95_000 }); expect(savingsPlan({ ...g, deadline: null }, 100_000, T)).toEqual({ status: "free", left: 200_000 }); });
  it("matches the acceptance numbers and never mixes currencies", () => { const f = cashFlow(list, "USD", "2027-03"); expect([f.left, f.income, f.rows.map((r) => r.name)]).toEqual([76_500, 240_000, ["Rent", "Groceries", "Eating out", "Transport", "The rest"]]); expect(cashFlow([...list, t("Flights", 400, T), t("Side job", 500, T, "in")], "USD", "2027-03").left).toBe(86_500); expect(cashFlow(list, "GEL", "2027-03")).toMatchObject({ income: 0, spent: 5000, rows: [{ percent: null }] }); expect(yearFlow(list, "USD", 2027)).toMatchObject({ income: 505_000, spent: 163_500 }); });
  it("adds up earnings by month and by source", () => { expect(earnings(list, "USD", "2027-03", 4).map((e) => e.amount)).toEqual([999_900, 0, 265_000, 240_000]); expect(sources(list, "USD", "2027-02").map((r) => r.name)).toEqual(["Salary", "Design"]); });
  it("knows which regular payments are left", () => { const b = { id: "b", currency: "USD" as const, title: "Rent", amount: 100, day: 31, from: "2027-02", paidIn: ["2027-03"] }; expect(billsOf([b], "USD", "2027-02", T).rows[0]).toMatchObject({ date: "2027-02-28", late: true }); expect(billsOf([b], "USD", "2027-03", T).left).toBe(0); expect(billsOf([b], "USD", "2027-01", T).rows).toEqual([]); });
  it("formats and reads amounts", () => { expect([money(205_000, "USD"), money(1250, "GEL"), money(-5, "RUB")]).toEqual(["$2,050", "₾12.50", "-₽0.05"]); expect(["1,200.50", "1200,5", "400", "0", "abc", "-5"].map(parseMoney)).toEqual([120050, 120050, 40000, null, null, null]); });
});
describe("saved file", () => {
  it("comes back the same", () => { const d = exampleData(T), back = unpack(JSON.parse(JSON.stringify(pack(d, "x")))); expect(back.dropped).toBe(0); expect(back.data).toEqual(d); });
  it("leaves out rows that make no sense and says how many", () => { const p = JSON.parse(JSON.stringify(pack(exampleData(T), "x"))); p.data.txns[0].amount = "5"; p.data.tasks.push({ id: "z" }); p.data.checks.ghost = ["2027-01-01"]; p.data.checks.walk.push("2027-02-30"); p.data.habits.push({ ...p.data.habits[0] }); const r = unpack(p); expect([r.dropped, r.data.habits.length]).toEqual([5, 6]); });
  it("refuses other files and newer versions", () => { expect(() => unpack({ hello: 1 })).toThrow("not a City Planner backup"); expect(() => unpack({ app: "city-planner", version: 99, data: {} })).toThrow("newer version"); expect(() => unpack(null)).toThrow(); });
});
describe("review and example", () => {
  it("counts only what happened up to today", () => { const d = tick(tick(base(), "a", "2027-03-15", "2027-03-16"), "b", "2027-03-15"); d.tasks = [{ id: "1", date: "2027-03-16", sort: 0, title: "x", done: true, minutes: 30, at: null }, { id: "2", date: "2027-03-20", sort: 0, title: "y", done: false, minutes: 30, at: null }]; const r = review(d, of(d), "2027-03-15", "2027-03-21", T); expect([r.days, r.lit, r.part, r.planned, r.tasksDone, r.tasksAll]).toEqual([4, 1, 1, 3, 1, 1]); });
  it("example works on any date, also on January 1 and February 29", () => { for (const day of ["2027-01-01", "2028-02-29", "2026-12-30"]) { const d = exampleData(day); expect([...d.checks].every((c) => c.slice(-10) <= day)).toBe(true); expect(d.txns.every((x) => x.date <= day)).toBe(true); expect(d.habits.length).toBe(6); } });
});
describe("light codes", () => {
  it("carry a name, a date and one brightness, and nothing else", () => { const code = writeLight({ name: "Аня", date: T, light: 0.754 }); expect(code).toMatch(/^LIGHT-[A-Za-z0-9_-]+$/); expect(readLight(`look: ${code}, bye`)).toEqual({ name: "Аня", date: T, light: 0.75 }); });
  it("refuse anything that is not one", () => { const as = (x: unknown) => "LIGHT-" + btoa(JSON.stringify(x)).replace(/=+$/, ""); expect(["", "hello", "LIGHT-", "LIGHT-????", as(["A", "2027-02-30", 5]), as(["", T, 5]), as(["A", T, 101]), as({ a: 1 }), as(["A".repeat(25), T, 5])].map(readLight)).toEqual(Array(9).fill(null)); });
});
describe("a habit that was put away", () => {
  it("is not missed while it was away, and counts again once it is back", () => {
    const d = tick(base(), "a", "2027-03-10", "2027-03-15"); d.habits = d.habits.slice(0, 1); d.schedules = d.schedules.slice(0, 1); d.schedules.push({ id: "p", habitId: "a", from: "2027-03-11", every: "day", days: 0, times: 1 }, { id: "q", habitId: "a", from: "2027-03-15", every: "day", days: 127, times: 1 });
    expect(["2027-03-09", "2027-03-10", "2027-03-12", "2027-03-15", "2027-03-16"].map((x) => of(d).state(x))).toEqual(["unlit", "lit", "none", "lit", "unlit"]); expect(of(d).rate(d.habits[0]!, "2027-03-10", "2027-03-16", "2027-03-17")).toEqual({ done: 2, due: 3 });
  });
});
describe("habits with an amount", () => {
  const some = () => { const d = base(); d.schedules[0]!.amount = 20; d.schedules[0]!.unit = "min"; return d; };
  it("fills the window by how much was done and ticks at the amount", () => {
    const d = some(), a = d.habits[0]!; putAmount(d, a, T, 5, 20); expect([of(d).part(a, T), of(d).share(T), of(d).isDone(a, T), of(d).state(T)]).toEqual([0.25, 0.125, false, "part"]);
    putAmount(d, a, T, 25, 20); expect([of(d).part(a, T), of(d).amount(a, T), of(d).isDone(a, T)]).toEqual([1, 25, true]); putAmount(d, a, T, 0, 20); expect([of(d).isDone(a, T), d.amounts]).toEqual([false, {}]);
  });
  it("weighs today again when the amount changes and leaves earlier days alone", () => {
    const d = some(), a = d.habits[0]!; putAmount(d, a, "2027-03-17", 20, 20); putAmount(d, a, T, 20, 20); replan(d, a, T, { amount: 30 }, "n"); expect([of(d).isDone(a, T), of(d).isDone(a, "2027-03-17"), of(d).plan(a, "2027-03-17")!.amount, of(d).plan(a, T)!.amount]).toEqual([false, true, 20, 30]); replan(d, a, T, { amount: 10 }, "m"); expect([of(d).isDone(a, T), d.schedules.filter((s) => s.habitId === "a").length]).toEqual([true, 2]);
  });
});
describe("changing a plan in place", () => {
  it("counts a new number of times for the whole running week or month, not for earlier ones", () => {
    const d = tick(base(), "w", "2027-03-15"), w = d.habits[2]!, m = d.habits[3]!; replan(d, w, T, { times: 5 }, "n"); replan(d, m, T, { times: 4 }, "k"); const b = of(d);
    expect([b.plan(w, "2027-03-14")!.times, b.plan(w, "2027-03-15")!.times, b.period(w, T), b.plan(m, "2027-02-28")!.times, b.plan(m, "2027-03-01")!.times]).toEqual([3, 5, { done: 1, times: 5, word: "week" }, 2, 4]); const n = d.schedules.length; replan(d, w, T, { times: 5 }, "again"); expect(d.schedules.length).toBe(n);
  });
  it("does not reach back over another kind of plan in the same week", () => { const d = base(), a = d.habits[0]!; replan(d, a, "2027-03-17", { every: "week", days: 0, times: 2 }, "n"); replan(d, a, T, { times: 3 }, "k"); expect(["2027-03-16", "2027-03-17", T].map((x) => [of(d).plan(a, x)!.every, of(d).plan(a, x)!.times])).toEqual([["day", 1], ["week", 3], ["week", 3]]); });
  it("takes a skipped day, week or month out of the count", () => { const d = tick(base(), "a", T), b0 = d.habits[1]!; d.skips = [skipId("b", "day", T), skipId("w", "week", "2027-03-10")]; expect([of(d).state(T), of(d).isSkipped(b0, T), of(d).isSkipped(b0, addDays(T, 1))]).toEqual(["lit", true, false]); expect(of(d).rate(d.habits[2]!, "2027-03-08", "2027-03-14", T)).toBeNull(); });
});
describe("counters", () => {
  const water = emptyData().counters[0]!;
  it("say what is counted", () => { expect(says(water, 3)).toEqual({ main: "3 of 8 glasses", more: "750 ml of 2 L" }); expect(says({ ...water, goal: 0 }, 1)).toEqual({ main: "1 glass", more: "250 ml" }); expect(says({ ...water, unit: "cups", goal: 2, most: true, ml: 0 }, 1).main).toBe("1 of 2 cups at most"); });
  it("know a goal from a limit and keep one row a day", () => { expect([goalMet(water, 8), goalMet(water, 7), goalMet({ goal: 2, most: true }, 2), goalMet({ goal: 2, most: true }, 3), goalMet({ goal: 0, most: false }, 5)]).toEqual([true, false, true, false, false]); const d = emptyData(); putCount(d, "water", T, 2); putCount(d, "water", T, 3.005); expect(d.counts).toEqual([{ counterId: "water", date: T, n: 3.01 }]); putCount(d, "water", T, -1); expect(d.counts).toEqual([]); });
});
describe("moving events", () => {
  const e: CalEvent = { id: "1", title: "Swim", date: "2027-03-04", time: "18:00", minutes: 60, remindMin: null, repeat: "week" };
  it("moves one day out of a row, or the whole row", () => {
    const one = moveEvent([e], "1", T, "2027-03-19", "09:00", false, "2"); expect([T, "2027-03-19", "2027-03-25", "2027-03-26"].map((d) => eventsOn(one, d).map((x) => x.id + x.time))).toEqual([[], ["209:00"], ["118:00"], []]); expect(icsOf(one[0]!)).toContain("EXDATE:20270318T180000");
    const all = moveEvent(one, "1", "2027-03-25", "2027-03-26", "18:30", true, "3"); expect(["2027-03-05", "2027-03-19", "2027-03-26"].map((d) => eventsOn(all, d).map((x) => x.id))).toEqual([["1"], ["2"], ["1"]]);
  });
});
describe("a file from the first version", () => {
  it("keeps everything: glasses become a counter, notes stay", () => {
    const old = { app: "city-planner", version: 1, savedAt: "x", data: { ...JSON.parse(JSON.stringify(pack(base(), "x"))).data, water: [{ id: "1", date: T }, { id: "2", date: T }, { id: "3", date: "2027-03-17" }], notes: [{ date: T, mood: 1, line: "ok" }] } } as { data: Record<string, unknown> } & Record<string, unknown>;
    for (const k of ["amounts", "skips", "counters", "counts"]) delete old.data[k]; const s = { ...(old.data.settings as Record<string, unknown>), waterGoal: 6 } as Record<string, unknown>; for (const k of ["blocks", "hidden", "tags"]) delete s[k]; old.data.settings = s;
    const r = unpack(old); expect(r.dropped).toBe(0); expect(r.data.counts.map((c) => [c.counterId, c.date, c.n]).sort()).toEqual([["water", "2027-03-17", 1], ["water", T, 2]]); expect([r.data.counters[0]!.goal, r.data.notes, r.data.habits.length, r.data.settings.blocks.length]).toEqual([6, [{ date: T, mood: 1, line: "ok", tags: [] }], 4, 6]);
  });
});
describe("light and seasons", () => {
  it("moves the sun from left to right and never jumps", () => {
    const at = (h: number) => skyFor("auto", h * 60, false); expect([at(12).tone, at(3).tone, at(23).tone, skyFor("day", 0, false).tone]).toEqual([0, 1, 1, 0]); expect(at(9).az).toBeLessThan(-0.3); expect(Math.abs(at(13).az)).toBeLessThan(0.05); expect(at(16).az).toBeGreaterThan(0.3); expect(at(13).up).toBeGreaterThan(at(8).up);
    for (let m = 1; m < 1440; m++) expect(Math.abs(skyFor("auto", m, false).tone - skyFor("auto", m - 1, false).tone)).toBeLessThan(0.03); expect(skyFor("auto", 720, true).tone).toBe(0.5);
  });
  it("lets something fall in every season but summer", () => { expect([1, 4, 7, 10, 12].map(fallOf)).toEqual(["snow", "petals", "", "leaves", "snow"]); });
});
