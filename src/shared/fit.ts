/** Finds room for tasks between the events of one day. All times are minutes after midnight. */
export interface Busy { start: number; minutes: number }
export interface Wish { id: string; minutes: number }
export interface Placed { id: string; start: number; minutes: number }

export const toMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
export const toTime = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

/** Free gaps of at least 15 minutes, with a short pause kept on both sides of every event. */
export function gaps(busy: Busy[], from: number, to: number, pause = 10) {
  const out: { start: number; end: number }[] = [];
  let at = from;
  for (const b of [...busy].sort((a, z) => a.start - z.start)) {
    const end = Math.min(to, b.start - pause);
    if (end - at >= 15) out.push({ start: at, end });
    at = Math.max(at, b.start + b.minutes + pause);
  }
  if (to - at >= 15) out.push({ start: at, end: to });
  return out;
}

/** Puts tasks, in the user's own order, into the earliest gap that holds them whole. Starts fall on quarter hours. */
export function fitTasks(wishes: Wish[], busy: Busy[], from: number, to: number) {
  const placed: Placed[] = [], left: string[] = [], taken = [...busy];
  for (const w of wishes) {
    const spot = gaps(taken, from, to).map((g) => ({ start: Math.ceil(g.start / 15) * 15, end: g.end })).find((g) => g.end - g.start >= w.minutes);
    if (!spot) { left.push(w.id); continue; }
    placed.push({ id: w.id, start: spot.start, minutes: w.minutes });
    taken.push({ start: spot.start, minutes: w.minutes });
  }
  return { placed, left };
}
