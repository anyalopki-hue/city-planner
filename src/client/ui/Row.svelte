<script lang="ts">
  import { hexOf } from "../../shared/colors";
  import { num, unitOf } from "../../shared/counters";
  import { putAmount, replan } from "../../shared/habits";
  import type { Habit, Schedule } from "../../shared/types";
  import { hold } from "../hold";
  import { habitMenu } from "../menus";
  import { store, uid } from "../store.svelte";
  import { ui } from "../ui.svelte";
  import { stage } from "../world/stage.svelte";
  import Icon from "./Icon.svelte";
  import Lamp from "./Lamp.svelte";
  import Step from "./Step.svelte";
  // One habit. A tap anywhere marks it done; its numbers open right below and can be changed there.
  let { habit, day }: { habit: Habit; day: string } = $props();
  let book = $derived(store.book), on = $derived(book.isDone(habit, day)), plan = $derived(book.plan(habit, day)), n = $derived(book.period(habit, day)), later = $derived(day > store.today), got = $derived(book.amount(habit, day)), want = $derived(plan?.amount ?? 0), unit = $derived(plan?.unit ?? ""), skipped = $derived(!on && book.isSkipped(habit, day)), open = $derived(ui.row === habit.id + day), often = $derived(!!plan && plan.every !== "day");
  let much = $derived(want ? (later ? `${num(want)} ${unitOf(unit, want)}` : `${num(on ? Math.max(got, want) : got)} of ${num(want)} ${unitOf(unit, want)}`) : ""), meta = $derived([often ? `${n.done} of ${n.times} this ${n.word}` : "", much].filter(Boolean).join(", "));
  let pace = $derived(want <= 12 ? 1 : want <= 60 ? 5 : want <= 200 ? 10 : Math.max(1, Math.round(want / 20)));
  const cheer = () => { const c = store.book.counts(day); if (c.due && c.done === c.due && store.book.isScheduled(habit, day)) setTimeout(() => stage.world?.celebrate(), 500); };
  function tap() { const was = on; store.toggle(habit, day, was ? `${habit.name}: not done` : `${habit.name}: done`); if (!was) cheer(); }
  function put(v: number) { const was = on; store.act((d) => putAmount(d, habit, day, v, want)); if (!was) cheer(); }
  const change = (next: Partial<Schedule>) => store.act((d) => replan(d, habit, store.today, next, uid()));
</script>
<div class="row" class:on class:later use:hold={habitMenu(habit, day)} style:--c={hexOf(habit.color)}>
  <span class="ic"><Icon name={habit.icon} size={24} /></span>
  <span class="grow"><b>{habit.name}</b>{#if skipped}<small class="dim">Skipped, not missed</small>{:else if meta}<button class="chip num" aria-expanded={open} aria-label="{meta}. Change {habit.name}" onclick={() => (ui.row = open ? "" : habit.id + day)}>{meta}<Icon name={open ? "up" : "down"} size={14} /></button>{:else if later}<small class="dim">Planned</small>{:else if habit.remindAt && !on}<small class="dim num">{habit.remindAt}</small>{/if}</span>
  <button class="do" aria-pressed={on} aria-label={habit.name} disabled={later} onclick={tap}><Lamp {on} part={on ? 0 : book.part(habit, day)} /></button>
</div>
{#if open && plan && !skipped}<div class="more">
  {#if want && !later}<Step label={day === store.today ? "Done today" : "Done that day"} name="{habit.name}, done" value={on ? Math.max(got, want) : got} {unit} step={pace} onset={put} />{/if}
  {#if want}<Step label="Goal for one time" name="{habit.name}, goal" value={want} {unit} min={1} step={pace} onset={(v) => change({ amount: v })} />{/if}
  {#if often}<Step label="Times a {plan.every}" name="{habit.name}, times a {plan.every}" value={plan.times} min={1} max={plan.every === "week" ? 7 : 28} onset={(v) => change({ times: Math.round(v) })} />{/if}
  <div class="foot"><small class="dim">{often && !want ? `From this ${plan.every} on. Earlier ones stay as they were.` : "A new goal counts from today."}</small><button class="link" onclick={() => ui.show({ kind: "habit", id: habit.id })}>All settings</button></div>
</div>{/if}
<style>
  .row { min-height: 64px; } .grow { display: grid; gap: 1px; justify-items: start; } .ic { color: color-mix(in srgb, var(--c) 82%, var(--text)); line-height: 0; } .on b, .later b { color: var(--text2); }
  .do::after { content: ""; position: absolute; inset: 0; } .do:disabled { opacity: .45; } .chip { position: relative; z-index: 1; display: inline-flex; align-items: center; gap: 3px; font-size: 13px; line-height: 20px; letter-spacing: 0; color: var(--text2); } .chip::before { content: ""; position: absolute; inset: -8px -12px -16px -10px; } .chip[aria-expanded="true"] { color: var(--accent-ink); }
  .row:active { background: color-mix(in srgb, var(--fill) 55%, transparent); }
</style>
