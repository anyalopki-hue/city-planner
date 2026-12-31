<script lang="ts">
  import { WEEKDAYS } from "../../shared/dates";
  import { icsOf } from "../../shared/events";
  import { EVERY_DAY } from "../../shared/types";
  import { replan } from "../../shared/habits";
  import { dropHabit } from "../menus";
  import { store, uid } from "../store.svelte";
  import { addHabit } from "../templates";
  import { framed, give, submit, ui } from "../ui.svelte";
  import Icon, { HABIT_ICONS } from "../ui/Icon.svelte";
  import Palette from "../ui/Palette.svelte";
  import Seg from "../ui/Seg.svelte";
  import Sheet from "../ui/Sheet.svelte";
  import Step from "../ui/Step.svelte";
  let { id, onclose }: { id: string | null; onclose: () => void } = $props();
  // svelte-ignore state_referenced_locally
  const was = store.data.habits.find((h) => h.id === id), plan = was ? store.book.plan(was, store.today) : null;
  let name = $state(was?.name ?? ""), icon = $state(was?.icon ?? "sun"), color = $state(was?.color ?? "stone"), much = $state(!!plan?.amount), amount = $state(plan?.amount ?? 20), unit = $state(plan?.unit ?? "min"), every = $state<"day" | "week" | "month">(plan?.every ?? "day"), days = $state(plan?.every === "day" ? plan.days : EVERY_DAY), times = $state(plan && plan.every !== "day" ? plan.times : 3), at = $state(was?.remindAt ?? ""), bad = $state("");
  const UNITS = ["min", "pages", "km", "times"];
  let most = $derived(every === "week" ? 7 : 28);
  $effect(() => { if (times > most) times = most; });
  function save(close: () => void) {
    const n = name.trim(); if (!n) return void (bad = "Give the habit a name."); if (every === "day" && !days) return void (bad = "Choose at least one day."); if (much && !unit.trim()) return void (bad = "Say what is counted: minutes, pages, kilometres.");
    const look = { name: n, icon, color, remindAt: at || null }, p = { every, days: every === "day" ? days : 0, times: every === "day" ? 1 : times, amount: much ? amount : undefined, unit: much ? unit.trim() : undefined };
    store.act((d) => { const h = d.habits.find((x) => x.id === id); if (!h) return addHabit(d, store.today, look, p); Object.assign(h, look); replan(d, h, store.today, p, uid()); }, was ? "Habit saved" : `${n} added`); close();
  }
  function away() { store.act((d) => { const h = d.habits.find((x) => x.id === id); if (h) h.archivedOn = store.today; }, `${was!.name} put away. Its history stays.`); ui.close(); }
  function drop() { dropHabit(was!); ui.close(); }
  const file = () => give("habit-reminder.ics", "text/calendar", icsOf({ id: id ?? uid(), title: name.trim() || "Habit", date: store.today, time: at, minutes: 15, remindMin: 0, repeat: "" }, true));
</script>
<Sheet title={was ? "Edit habit" : "New habit"} {onclose}>{#snippet children(close)}<form onsubmit={submit(() => save(close))}>
  <!-- svelte-ignore a11y_autofocus --><label class="field">Name<input bind:value={name} maxlength="60" autofocus={!was} placeholder="Walk" /></label>
  <Palette value={color} onpick={(v) => (color = v)} />
  <div class="icons" role="group" aria-label="Icon">{#each HABIT_ICONS as i (i)}<button type="button" aria-label="Icon: {i}" aria-pressed={icon === i} onclick={() => (icon = i)}><Icon name={i} size={24} /></button>{/each}</div>
  <section><h3>How often</h3><Seg full label="How often" options={[["day", "Days"], ["week", "Weekly"], ["month", "Monthly"]]} value={every} onpick={(v: typeof every) => { every = v; if (v !== "day" && !plan) times = v === "week" ? 3 : 1; }} />
    {#if every === "day"}<div class="days" role="group" aria-label="Weekdays">{#each WEEKDAYS as w, i (w)}<button type="button" aria-label={w} aria-pressed={!!(days & (1 << i))} onclick={() => (days ^= 1 << i)}>{w.slice(0, 2)}</button>{/each}</div>
    {:else}<div class="step"><button type="button" class="btn" aria-label="Fewer" disabled={times <= 1} onclick={() => times--}>−</button><p aria-live="polite"><b class="num">{times}</b> {times === 1 ? "time" : "times"} a {every}, on any days</p><button type="button" class="btn" aria-label="More" disabled={times >= most} onclick={() => times++}>+</button></div>{/if}
    {#if was}<p class="dim mid">A new plan counts from today, a new number of times for this whole {every === "month" ? "month" : "week"}. Earlier days stay as they were.</p>{/if}</section>
  <section><h3>What makes it done</h3><Seg full label="What makes it done" options={[["tick", "Just a tick"], ["much", "An amount"]]} value={much ? "much" : "tick"} onpick={(v: string) => (much = v === "much")} />
    {#if much}<Step label="Each time" value={amount} {unit} min={0.25} step={amount >= 10 ? 5 : 1} onset={(v) => (amount = v)} /><div class="units" role="group" aria-label="Counted in">{#each UNITS as u (u)}<button type="button" class="btn" aria-pressed={unit === u} onclick={() => (unit = u)}>{u}</button>{/each}<input bind:value={unit} maxlength="16" aria-label="Other unit" placeholder="Other" /></div>{/if}</section>
  <section><h3>Reminder</h3><div class="at"><input type="time" bind:value={at} aria-label="Reminder time" />{#if at}<button type="button" class="btn" onclick={() => (at = "")}>None</button>{/if}</div>{#if at}<p class="dim mid">City Planner reminds you while it is open.{#if !framed}{" "}For a reminder at any time, <button type="button" class="in" onclick={file}>add it to your calendar app</button>.{/if}</p>{/if}</section>
  {#if bad}<p class="err" role="alert">{bad}</p>{/if}<button class="btn main wide">{was ? "Save" : "Add habit"}</button>
  {#if was}<div class="two"><button type="button" class="btn" onclick={away}>Put away</button><button type="button" class="btn warn" onclick={drop}>Delete with history</button></div>{/if}
</form>{/snippet}</Sheet>
<style>
  form { display: grid; gap: 22px; grid-template-columns: minmax(0, 1fr); } .icons { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; } .icons button { height: 48px; display: grid; place-items: center; border-radius: 12px; color: var(--text2); } .icons [aria-pressed="true"], .days [aria-pressed="true"] { background: var(--text); color: var(--ground); }
  .units { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; } .units .btn { padding: 0; } .units input { grid-column: 1 / -1; } .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; } .days button { height: 46px; border-radius: 12px; background: var(--fill); text-align: center; font-size: 15px; font-weight: 550; color: var(--text2); } .step { display: flex; align-items: center; justify-content: space-between; } .step .btn { width: 52px; font-size: 22px; padding: 0; } .step b { font-size: 22px; } .at { display: flex; gap: 8px; } .at input { flex: 1; } .at .btn { min-height: 48px; } .in { color: var(--accent-ink); font-weight: 550; text-decoration: underline; text-underline-offset: 3px; } .two .btn { padding: 0 8px; }
</style>
