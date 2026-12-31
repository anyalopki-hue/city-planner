/** A calendar date where the user is, "YYYY-MM-DD". */
export type Day = string;
export type Currency = "USD" | "GEL" | "RUB";

export interface Habit { id: string; name: string; icon: string; /** A place in COLORS; without one the icon stays grey. */ color?: string; sort: number; createdOn: Day; archivedOn: Day | null; remindAt: string | null }
/** How often a habit is planned, from this date until the next plan of the same habit. Past days keep the plan they had. */
export interface Schedule { id: string; habitId: string; from: Day; every: "day" | "week" | "month"; /** Weekday bitmask for daily habits, Monday = 1, Sunday = 64. */ days: number; /** Times a week or a month, on any days. */ times: number; /** How much makes it done, like 20 with the unit "min". Without it a tick is enough. */ amount?: number; unit?: string }
/** Something counted through the day. Water is one of them. */
export interface Counter { id: string; name: string; icon: string; color?: string; unit: string; /** 0 means it is only counted. */ goal: number; /** What one tap adds. */ step: number; /** The goal is a limit: less is fine. */ most: boolean; /** Size of one glass in millilitres, 0 for everything that is not a drink. */ ml: number; sort: number }
export interface Count { counterId: string; date: Day; n: number }
export interface Task { id: string; date: Day; sort: number; title: string; done: boolean; minutes: number; /** Start time once it has a place in the day. */ at: string | null }
export type Repeat = "" | "week" | "month" | "year";
export interface CalEvent { id: string; title: string; date: Day; time: string; minutes: number; remindMin: number | null; repeat: Repeat; color?: string; /** Dates of a repeating event that were left out. */ skip?: Day[] }
export type MonumentKind = "tower" | "rotunda" | "arch" | "lighthouse";
export interface Goal { id: string; title: string; sort: number; form: MonumentKind; createdOn: Day; deadline: Day | null }
/** A step with a parent is a smaller part of that step. */
export interface Step { id: string; goalId: string; parentId: string | null; title: string; sort: number; doneOn: Day | null }
/** A day that may stay dark without counting as missed. */
export type OffKind = "rest" | "sick" | "holiday";
export interface DayOff { date: Day; kind: OffKind }
export interface Letter { id: string; text: string; writtenOn: Day; opensOn: Day; read: boolean }
/** One line about a day; mood is a place in MOODS or -1, tags are what shaped the day. */
export interface Note { date: Day; mood: number; line: string; tags: string[] }
/** Amounts are whole numbers of the smallest unit: cents, tetri, kopecks. */
export interface Txn { id: string; currency: Currency; date: Day; title: string; amount: number; kind: "in" | "out"; /** Set when a regular payment made this entry. */ billId?: string }
/** A payment that comes back every month on the same day; paidIn lists the months already paid, "YYYY-MM". */
export interface Bill { id: string; currency: Currency; title: string; amount: number; day: number; from: string; paidIn: string[] }
export interface SavingsGoal { id: string; currency: Currency; name: string; target: number; deadline: Day | null }
/** Money put aside, or taken back when the amount is negative. */
export interface SavingsEntry { id: string; goalId: string; amount: number; date: Day }
/** Someone close who shared the light of one day with a short code. Nothing else about them is known. */
export interface Neighbour { id: string; name: string; light: number; date: Day }
export const BLOCKS = ["habits", "tasks", "schedule", "counters", "mood", "off"] as const;
export type Block = (typeof BLOCKS)[number];
export const TAGS = ["Sleep", "Work", "Friends", "Sport"];
export interface Data {
  habits: Habit[]; schedules: Schedule[]; /** Done habits as "habitId|date". */ checks: Set<string>; /** What was done so far for habits with an amount, by "habitId|date". */ amounts: Record<string, number>; /** Left out on purpose, as "habitId|date"; for a week or a month the date is its first day. */ skips: string[]; counters: Counter[]; counts: Count[]; tasks: Task[]; events: CalEvent[];
  goals: Goal[]; steps: Step[]; txns: Txn[]; savingsGoals: SavingsGoal[]; savingsEntries: SavingsEntry[];
  offDays: DayOff[]; letters: Letter[]; notes: Note[]; bills: Bill[]; neighbours: Neighbour[];
  settings: { evening: { on: boolean; time: string }; dayFrom: string; dayTo: string; /** The Today screen: blocks from top to bottom, and the ones put away. */ blocks: Block[]; hidden: Block[]; tags: string[]; presets: Record<Currency, number[]> };
}
export const EVERY_DAY = 127;
