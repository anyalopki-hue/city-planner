import { addDays, dayOf, daysBetween, daysInMonth, monthOf, toNum, weekday, yearOf } from "./dates";
import { toMin } from "./fit";
import type { CalEvent, Day } from "./types";

/** Does the event fall on this date? The 31st moves to the last day of a shorter month, February 29 to the 28th. */
export function occurs(e: CalEvent, d: Day) {
  if (e.skip?.includes(d)) return false; if (d === e.date) return true; if (!e.repeat || d < e.date) return false;
  if (e.repeat === "week") return weekday(d) === weekday(e.date);
  const day = Math.min(dayOf(e.date), daysInMonth(yearOf(d), monthOf(d))); return dayOf(d) === day && (e.repeat === "month" || monthOf(d) === monthOf(e.date));
}
export const eventsOn = (list: CalEvent[], d: Day) => list.filter((e) => occurs(e, d)).sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
/** Minutes since the epoch day, so that reminders the evening before midnight work too. */
export const stamp = (d: Day, time: string) => toNum(d) * 1440 + toMin(time);

/** Moves an event to another date and time. One day of a repeating event leaves the row and stands on its own; `all` moves the whole row. */
export function moveEvent(list: CalEvent[], id: string, from: Day, to: Day, time: string, all: boolean, copyId: string): CalEvent[] {
  const e = list.find((x) => x.id === id); if (!e) return list; if (!e.repeat) return list.map((x) => (x.id === id ? { ...x, date: to, time } : x));
  if (all) { const by = daysBetween(from, to), row = { ...e, date: addDays(e.date, by), time }; if (e.skip) row.skip = e.skip.map((d) => addDays(d, by)); return list.map((x) => (x.id === id ? row : x)); }
  const { skip, ...rest } = e; return [...list.map((x) => (x.id === id ? { ...x, skip: [...(skip ?? []), from] } : x)), { ...rest, id: copyId, date: to, time, repeat: "" }];
}

const esc = (s: string) => s.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
const flat = (d: Day, t: string) => d.replaceAll("-", "") + "T" + t.replace(":", "") + "00";
/** A calendar file any calendar app opens. Times stay local to wherever the phone is. */
export function icsOf(e: Pick<CalEvent, "id" | "title" | "date" | "time" | "minutes" | "remindMin" | "repeat" | "skip">, daily = false) {
  const end = toMin(e.time) + e.minutes, over = Math.floor(end / 1440), endDay = over ? new Date((toNum(e.date) + over) * 86_400_000).toISOString().slice(0, 10) : e.date, hh = (n: number) => String(n).padStart(2, "0"), endTime = `${hh(Math.floor((end % 1440) / 60))}:${hh(end % 60)}`;
  const rule = daily ? "RRULE:FREQ=DAILY" : e.repeat ? `RRULE:FREQ=${{ week: "WEEKLY", month: "MONTHLY", year: "YEARLY" }[e.repeat]}` : "";
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//City Planner//EN", "BEGIN:VEVENT", `UID:${e.id}@city-planner`, `DTSTAMP:${flat(e.date, "00:00")}Z`, `DTSTART:${flat(e.date, e.time)}`, `DTEND:${flat(endDay, endTime)}`, rule, e.skip?.length ? `EXDATE:${e.skip.map((d) => flat(d, e.time)).join(",")}` : "", `SUMMARY:${esc(e.title)}`, ...(e.remindMin === null ? [] : ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${e.remindMin}M`, "END:VALARM"]), "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n") + "\r\n";
}
