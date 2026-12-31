import { daysBetween } from "./dates";
import type { Day, Goal, Step } from "./types";

const bySort = (a: Step, b: Step) => a.sort - b.sort;
export const stepsOf = (steps: Step[], goalId: string) => steps.filter((s) => s.goalId === goalId && !s.parentId).sort(bySort);
export const partsOf = (steps: Step[], id: string) => steps.filter((s) => s.parentId === id).sort(bySort);
/** A step that was split is done when all its parts are. */
export const isDone = (steps: Step[], s: Step) => { const p = partsOf(steps, s.id); return p.length ? p.every((x) => x.doneOn) : !!s.doneOn; };
/** Everything that can be ticked: steps without parts, and parts. */
export const leaves = (steps: Step[], goalId: string) => stepsOf(steps, goalId).flatMap((s) => { const p = partsOf(steps, s.id); return p.length ? p : [s]; });
export interface Progress { done: number; total: number; percent: number; next: Step | null; complete: boolean }
export function progress(steps: Step[], goalId: string): Progress { const all = leaves(steps, goalId), done = all.filter((s) => s.doneOn).length; return { done, total: all.length, percent: all.length ? Math.floor((done / all.length) * 100) : 0, next: all.find((s) => !s.doneOn) ?? null, complete: all.length > 0 && done === all.length }; }
/** The day the last step was done, once all are. */
export const finishedOn = (steps: Step[], goalId: string) => { const all = leaves(steps, goalId); return all.length && all.every((s) => s.doneOn) ? all.map((s) => s.doneOn!).sort().at(-1)! : null; };
/** What was done and when, newest first. */
export const history = (steps: Step[], goalId: string) => leaves(steps, goalId).filter((s) => s.doneOn).sort((a, b) => (a.doneOn! < b.doneOn! ? 1 : a.doneOn! > b.doneOn! ? -1 : b.sort - a.sort));
export function deadlineText(g: Goal, today: Day, complete: boolean) { if (!g.deadline || complete) return null; const n = daysBetween(today, g.deadline); return { late: n < 0, text: n === 0 ? "Due today" : n < 0 ? `${-n} ${n === -1 ? "day" : "days"} past the date` : n < 60 ? `${n} ${n === 1 ? "day" : "days"} left` : `${Math.round(n / 7)} weeks left` }; }
