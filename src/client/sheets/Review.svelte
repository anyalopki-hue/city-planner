<script lang="ts">
  import { addDays, daysOfMonth, MONTHS, mondayOf, monthKey, nearDate, shiftMonth, shortDate, weekOf, WEEKDAYS } from "../../shared/dates";
  import { cashFlow, money, used } from "../../shared/money";
  import { num, unitOf } from "../../shared/counters";
  import { review } from "../../shared/review";
  import { MOODS, store } from "../store.svelte";
  import Icon from "../ui/Icon.svelte";
  import Lamp from "../ui/Lamp.svelte";
  import Seg from "../ui/Seg.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { onclose }: { onclose: () => void } = $props();
  let kind = $state<"week" | "month">("week"), at = $state(store.day > store.today ? store.today : store.day), days = $derived(kind === "week" ? weekOf(at) : daysOfMonth(monthKey(at))), r = $derived(review(store.data, store.book, days[0]!, days.at(-1)!, store.today));
  function step(by: number) { if (kind === "week") at = addDays(mondayOf(at), 7 * by); else at = shiftMonth(monthKey(at), by) + "-01"; if (at > store.today) at = store.today; }
  let last = $derived(days.at(-1)! >= store.today), name = $derived(kind === "week" ? `${shortDate(days[0]!)} to ${shortDate(days[6]!)}` : `${MONTHS[+at.slice(5, 7) - 1]} ${at.slice(0, 4)}`), feel = $derived(MOODS.map((m, i) => ({ ...m, n: r.notes.filter((x) => x.mood === i).length })).filter((m) => m.n)), lines = $derived(r.notes.filter((n) => n.line));
  let flows = $derived(kind === "month" ? used(store.data.txns, [], []).map((c) => ({ c, f: cashFlow(store.data.txns, c, monthKey(at)) })).filter((x) => x.f.income || x.f.spent) : []), empty = $derived(!r.planned && !r.lit && !r.tasksAll && !r.steps.length && !r.notes.length && !r.counters.length && !flows.length);
</script>
<Sheet title="Review" {onclose}>{#snippet children()}
  <div class="bar2"><Seg label="Period" options={[["week", "Week"], ["month", "Month"]]} value={kind} onpick={(v: typeof kind) => (kind = v)} /><div class="tools"><button class="icon" aria-label="Previous {kind}" onclick={() => step(-1)}><Icon name="left" /></button><button class="icon" aria-label="Next {kind}" disabled={last} onclick={() => step(1)}><Icon name="right" /></button></div></div>
  <section><h3>{name}</h3>{#if empty}<p class="dim">Nothing was planned or written in this {kind}.</p>{:else}<p class="big">{r.planned ? `${r.lit} of ${Math.max(r.planned, r.lit)} ${Math.max(r.planned, r.lit) === 1 ? "window" : "windows"} lit` : `${r.lit} ${r.lit === 1 ? "window" : "windows"} lit`}</p>{/if}
    <div class="lamps" class:month={kind === "month"} aria-hidden="true">{#each days as d, i (d)}{@const s = store.book.state(d)}<span class:far={d > store.today}>{#if kind === "week"}<small class="dim">{WEEKDAYS[i]!.slice(0, 1)}</small>{/if}<Lamp on={s === "lit"} part={s === "part" ? store.book.share(d) : 0} size={kind === "week" ? 28 : 20} tick={false} /></span>{/each}</div></section>
  {#if r.habits.length}<section><h3>Habits</h3><ul>{#each r.habits as { habit, rate } (habit.id)}<li class="hab"><span>{habit.name}</span><b class="num">{rate!.done} of {rate!.due}</b><span class="bar"><i style:width="{(rate!.done / rate!.due) * 100}%"></i></span></li>{/each}</ul></section>{/if}
  {#if r.tasksAll || r.steps.length || r.rest}<section><h3>Also</h3>{#if r.tasksAll}<p>{r.tasksDone} of {r.tasksAll} {r.tasksAll === 1 ? "task" : "tasks"} done</p>{/if}{#if r.steps.length}<p>Goal steps: {r.steps.map((s) => s.title).join(", ")}</p>{/if}{#if r.rest}<p>{r.rest} {r.rest === 1 ? "day" : "days"} off</p>{/if}</section>{/if}
  {#if r.counters.length}<section><h3>Counted</h3>{#each r.counters as { counter: c, days: n, total, good } (c.id)}<p>{c.name}: {num(total / n)} {unitOf(c.unit, total / n)} on an average day{c.goal ? `, goal kept on ${good} of ${n} ${n === 1 ? "day" : "days"}` : ""}</p>{/each}</section>{/if}
  {#each flows as { c, f } (c)}<section><h3>Money in {c}</h3><p>{money(f.income, c)} in, {money(f.spent, c)} out, {money(f.left, c)} left</p></section>{/each}
  {#if feel.length}<section><h3>How it felt</h3><p>{feel.map((m) => `${m.name} ${m.n}`).join(", ")}</p></section>{/if}
  {#if r.tags.length}<section><h3>What shaped it</h3><p>{r.tags.map(([t, n]) => `${t} ${n}`).join(", ")}</p></section>{/if}
  {#if lines.length}<section><h3>Your lines</h3><ul class="lines">{#each lines as n (n.date)}<li><small class="dim">{nearDate(n.date, store.today)}</small><span>{n.line}</span></li>{/each}</ul></section>{/if}
{/snippet}</Sheet>
<style>.bar2 { display: flex; justify-content: space-between; align-items: center; } .big { font-size: 28px; line-height: 1.15; font-weight: 660; letter-spacing: -.024em; } .lamps { display: grid; grid-template-columns: repeat(7, 1fr); margin-top: 6px; } .lamps span { display: grid; justify-items: center; gap: 5px; } .month { grid-template-columns: repeat(11, 1fr); gap: 8px 0; } .far { opacity: .4; } .hab { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; padding: 7px 0; } .hab b { font-weight: 550; } .hab .bar { grid-column: 1 / -1; } .lines li { display: grid; grid-template-columns: 84px 1fr; gap: 10px; padding: 5px 0; align-items: baseline; }</style>
