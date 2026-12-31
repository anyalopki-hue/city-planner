import { clockIn, todayIn, yearOf } from "../shared/dates";
import { emptyData, pack, Unreadable, unpack } from "../shared/doc";
import { checkId, HabitBook, putAmount, skipId } from "../shared/habits";
import type { Currency, Data, Day, Habit, Note, OffKind } from "../shared/types";
import type { City } from "./world/world";
import { exampleData } from "./example";

export const SCREENS = ["Today", "Calendar", "Goals", "Money", "Year"] as const;
export type Screen = (typeof SCREENS)[number];
/** Five words for a day. Their colours are used only when the year is coloured by mood. */
export const MOODS = [{ name: "Great", color: "#ffc27a" }, { name: "Good", color: "#e39a78" }, { name: "Calm", color: "#8fb8a6" }, { name: "Tired", color: "#a3a8b8" }, { name: "Hard", color: "#6f93a8" }] as const;

const KEY = { own: "city-planner/own", example: "city-planner/example", spare: "city-planner/own.previous", broken: "city-planner/own.unreadable", first: "city-planner/own.v1", shown: "city-planner/example.v1", prefs: "city-planner/prefs" };
export interface Prefs { mode: "" | "own" | "example"; theme: "auto" | "light" | "dark"; light: "auto" | "day" | "dusk" | "night"; look: string; city: City; currency: Currency; still: boolean; motion: "auto" | "less"; /** What falls over the city. */ seasons: "on" | "off"; /** What stands behind the page. */ back: "city" | "cloth" | "plain"; name: string; /** Hints that were already understood, as one text. */ knows: string }
const PREFS: Prefs = { mode: "", theme: "auto", light: "auto", look: "limestone", city: "newyork", currency: "USD", still: false, motion: "auto", seasons: "on", back: "city", name: "", knows: "" };

/** Storage may be missing or full: then the app keeps working and says so. */
const disk = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  drop(k: string) { try { localStorage.removeItem(k); } catch { /* nothing is stored anyway */ } },
};
const fromHash = () => SCREENS.find((s) => s.toLowerCase() === location.hash.slice(1)) ?? "Today";
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
export const uid = () => crypto.randomUUID?.() ?? "id-" + Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("");
const quiet = matchMedia("(prefers-reduced-motion: reduce)"), shade = matchMedia("(prefers-color-scheme: dark)");

class Store {
  prefs = $state<Prefs>({ ...PREFS });
  data = $state<Data>(emptyData());
  tz = $state(zone()); clock = $state(clockIn(zone())); today = $state<Day>(todayIn(zone())); day = $state<Day>(todayIn(zone()));
  screen = $state<Screen>(fromHash());
  goalId = $state(""); savingsId = $state("");
  yearView = $state<"city" | "monuments" | "shore">("city"); moneyView = $state<"savings" | "earnings" | "payments">("savings");
  toast = $state<{ id: number; text: string; undo: boolean; stay: boolean } | null>(null);
  /** False when the browser refuses to keep anything: private mode, a full disk, a sandbox. */
  keeps = $state(true); /** Told once after a damaged file was found. */ trouble = $state(""); savedAt = $state("");
  systemCalm = $state(quiet.matches); systemDark = $state(shade.matches);
  calm = $derived(this.prefs.motion === "less" || this.systemCalm); dark = $derived(this.prefs.theme === "auto" ? this.systemDark : this.prefs.theme === "dark");

  book = $derived(HabitBook.of(this.data)); year = $derived(yearOf(this.day)); progress = $derived(this.book.counts(this.day));
  currency = $derived(this.prefs.currency); example = $derived(this.prefs.mode === "example");
  savings = $derived(this.data.savingsGoals.find((g) => g.id === this.savingsId && g.currency === this.currency) ?? this.data.savingsGoals.find((g) => g.currency === this.currency));
  goals = $derived([...this.data.goals].sort((a, b) => a.sort - b.sort)); goal = $derived(this.goals.find((g) => g.id === this.goalId) ?? this.goals[0]);
  arrived = $derived(this.data.letters.filter((l) => !l.read && l.opensOn <= this.today));
  savedIn = (id: string) => this.data.savingsEntries.reduce((n, e) => (e.goalId === id ? n + e.amount : n), 0);

  private past: Data[] = []; private timer = 0; private toastId = 0; private wrote = "";
  constructor() {
    this.keeps = disk.set("city-planner/probe", "1"); disk.drop("city-planner/probe");
    try { const p = JSON.parse(disk.get(KEY.prefs) ?? "{}") as Partial<Prefs>; for (const k of Object.keys(PREFS) as (keyof Prefs)[]) if (typeof p[k] === typeof PREFS[k]) (this.prefs[k] as unknown) = p[k]; } catch { /* settings fall back to their defaults */ }
    if (this.prefs.mode) this.open(this.prefs.mode);
    addEventListener("storage", (e) => { if (e.key === KEY.prefs && e.newValue) { try { const next = JSON.parse(e.newValue) as Prefs, other = next.mode !== this.prefs.mode; this.prefs = { ...PREFS, ...next }; if (other && next.mode) this.open(next.mode); } catch { /* ignore a half-written value */ } } else if (this.prefs.mode && e.key === KEY[this.prefs.mode] && e.newValue && e.newValue !== this.wrote) { this.past = []; this.open(this.prefs.mode); } });
    const flush = () => this.flush(); addEventListener("pagehide", flush); document.addEventListener("visibilitychange", () => { if (document.hidden) flush(); else this.tick(); }); addEventListener("pageshow", () => this.tick()); addEventListener("focus", () => this.tick());
    addEventListener("hashchange", () => { this.screen = fromHash(); }); quiet.addEventListener("change", (e) => (this.systemCalm = e.matches)); shade.addEventListener("change", (e) => (this.systemDark = e.matches));
    const next = () => { this.tick(); setTimeout(next, 60_000 - (Date.now() % 60_000) + 40); }; setTimeout(next, 60_000 - (Date.now() % 60_000) + 40);
  }
  /** Follows the real clock: midnight, travel to another time zone, waking up from sleep. */
  tick(now = new Date()) { const tz = zone(), today = todayIn(tz, now); this.tz = tz; this.clock = clockIn(tz, now); if (today !== this.today) { if (this.day === this.today) this.day = today; this.today = today; } }

  // ————— keeping —————
  private open(mode: "own" | "example") {
    const text = disk.get(KEY[mode]);
    if (!text) { this.data = mode === "example" ? exampleData(this.today) : this.rescue() ?? emptyData(); this.write(); return; }
    try { const raw = JSON.parse(text) as { version?: number }; if (mode === "own" && raw.version === 1 && !disk.get(KEY.first)) disk.set(KEY.first, text); /* the file of the first version is kept untouched */ if (mode === "example" && raw.version === 1) { disk.set(KEY.shown, text); this.data = exampleData(this.today); this.write(); return; } /* a newer example takes its place, the old one is kept too */ const { data, savedAt, dropped } = unpack(raw); this.data = data; this.savedAt = savedAt; this.wrote = text; if (dropped && mode === "own") { disk.set(KEY.broken, text); this.trouble = `${dropped} damaged ${dropped === 1 ? "entry was" : "entries were"} left out. The original file is kept.`; } }
    catch { if (mode === "example") { this.data = exampleData(this.today); this.write(); return; } disk.set(KEY.broken, text); const spare = this.rescue(); this.data = spare ?? emptyData(); this.trouble = spare ? "The last save could not be read, so City Planner opened the copy from the day before. The damaged file is kept." : "The saved planner could not be read. The damaged file is kept, and you can export it in Settings."; this.write(); }
  }
  private rescue(): Data | null { const t = disk.get(KEY.spare); if (!t) return null; try { return unpack(JSON.parse(t)).data; } catch { return null; } }
  private write() {
    if (!this.prefs.mode) return; const at = new Date().toISOString(), key = KEY[this.prefs.mode], text = JSON.stringify(pack(plain(this.data), at));
    // The first save of a new day keeps yesterday's file as a second copy.
    if (this.prefs.mode === "own") { const old = disk.get(key); if (old && this.savedAt && todayIn(this.tz, new Date(this.savedAt)) !== this.today) disk.set(KEY.spare, old); }
    this.keeps = disk.set(key, text); if (this.keeps) { this.wrote = text; this.savedAt = at; }
  }
  private soon() { clearTimeout(this.timer); this.timer = window.setTimeout(() => { this.timer = 0; this.write(); }, 250); }
  flush() { if (this.timer) { clearTimeout(this.timer); this.timer = 0; this.write(); } }
  set<K extends keyof Prefs>(k: K, v: Prefs[K]) { this.prefs[k] = v; disk.set(KEY.prefs, JSON.stringify(this.prefs)); }

  // ————— changing —————
  /** Every change goes through here: it can be undone, and it is saved. */
  act(fn: (d: Data) => void, text = "") { this.past.push(plain(this.data)); if (this.past.length > 30) this.past.shift(); fn(this.data); this.soon(); if (text) this.say(text, true); }
  undo() { const p = this.past.pop(); if (!p) return; this.data = p; this.toast = null; this.soon(); }
  get canUndo() { return this.past.length > 0; }
  /** A short message. Reminders stay for a few minutes or until they are closed. */
  say(text: string, undo = false, stay = false) { const id = ++this.toastId; this.toast = { id, text, undo, stay }; setTimeout(() => this.toast?.id === id && (this.toast = null), stay ? 300_000 : undo ? 6000 : 4000); }
  go(s: Screen) { this.screen = s; history.replaceState(null, "", "#" + s.toLowerCase()); scrollTo({ top: 0 }); }

  toggle(h: Habit, date: Day, text = "") { const id = checkId(h.id, date), want = this.book.plan(h, date)?.amount, on = this.data.checks.has(id); this.act((d) => { if (want) return putAmount(d, h, date, on ? 0 : want, want); const next = new Set(d.checks); if (!next.delete(id)) next.add(id); d.checks = next; }, text); }
  /** Leaves a habit out of this day, week or month, or takes it back in. */
  skip(h: Habit, date: Day) { const plan = this.book.plan(h, date); if (!plan) return; const id = skipId(h.id, plan.every, date), was = this.data.skips.includes(id), span = plan.every === "day" ? (date === this.today ? "today" : "that day") : `this ${plan.every}`; this.act((d) => { d.skips = was ? d.skips.filter((x) => x !== id) : [...d.skips, id]; }, was ? `${h.name} is back` : `${h.name} skipped ${span}. It does not count as missed.`); }
  knows = (k: string) => this.prefs.knows.split(" ").includes(k);
  learn(k: string) { if (!this.knows(k)) this.set("knows", `${this.prefs.knows} ${k}`.trim()); }
  setOff(date: Day, kind: OffKind | "") { this.act((d) => { d.offDays = d.offDays.filter((o) => o.date !== date); if (kind) d.offDays.push({ date, kind }); }); }
  note(date: Day, v: Partial<Note>) { this.act((d) => { const was = d.notes.find((n) => n.date === date), next = { date, mood: -1, line: "", tags: [], ...(was ? $state.snapshot(was) : {}), ...v }; d.notes = d.notes.filter((n) => n.date !== date); if (next.mood >= 0 || next.line || next.tags.length) d.notes.push(next); }); }

  // ————— starting, leaving, backup —————
  start(mode: "own" | "example") { this.flush(); this.past = []; this.toast = null; this.set("mode", mode); this.open(mode); this.day = this.today; this.goalId = this.savingsId = ""; if (mode === "own") void navigator.storage?.persist?.().catch(() => false); }
  hasOwn = () => !!disk.get(KEY.own);
  exportText() { return JSON.stringify(pack(plain(this.data), new Date().toISOString()), null, 1); }
  damaged = () => disk.get(KEY.broken);
  /** Puts a backup in place of the current planner. One tap on Undo brings the old one back. */
  importText(text: string): string { let raw: unknown; try { raw = JSON.parse(text); } catch { return "This file is not a City Planner backup."; } try { const { data, dropped } = unpack(raw); if (this.prefs.mode !== "own") this.start("own"); this.act((d) => Object.assign(d, data), dropped ? `Backup opened. ${dropped} damaged ${dropped === 1 ? "entry was" : "entries were"} left out.` : "Backup opened."); return ""; } catch (e) { return e instanceof Unreadable ? e.message : "This file could not be read."; } }
  /** Empties the planner that is open now; the other one is not touched. */
  erase() { this.act((d) => Object.assign(d, emptyData()), "Planner emptied."); }
}
/** A plain copy. Done habits are never changed in place, so their set can be shared. */
function plain(d: Data): Data { const { checks, ...rest } = d; return { ...($state.snapshot(rest) as Omit<Data, "checks">), checks }; }
export const store = new Store();
export const calm = () => store.calm;
