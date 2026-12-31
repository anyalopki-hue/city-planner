<script lang="ts">
  import { shortDate } from "../../shared/dates";
  import { icsOf } from "../../shared/events";
  import { toMin, toTime } from "../../shared/fit";
  import type { CalEvent, Repeat } from "../../shared/types";
  import { store, uid } from "../store.svelte";
  import { framed, give, submit, ui } from "../ui.svelte";
  import { COLORS, colorOf } from "../../shared/colors";
  import Palette from "../ui/Palette.svelte";
  import Seg from "../ui/Seg.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { event: e, day, time, onclose }: { event: CalEvent | null; day: string; time?: string; onclose: () => void } = $props();
  // svelte-ignore state_referenced_locally
  const start = e?.time ?? time ?? (day === store.today ? toTime(Math.min(1380, (Math.floor(toMin(store.clock) / 60) + 1) * 60)) : "10:00");
  // svelte-ignore state_referenced_locally
  let title = $state(e?.title ?? ""), date = $state(e?.date ?? day), at = $state(start), until = $state(toTime((toMin(start) + (e?.minutes ?? 60)) % 1440)), repeat = $state<Repeat>(e?.repeat ?? ""), color = $state(e?.color ?? ""), remind = $state(String(e ? e.remindMin ?? "" : 10)), bad = $state("");
  // Moving the start moves the end with it.
  function from(v: string) { if (!v || !at || !until) return void (at = v); const len = (toMin(until) - toMin(at) + 1440) % 1440; at = v; until = toTime((toMin(v) + len) % 1440); }
  const read = () => ({ title: title.trim(), date, time: at, minutes: (toMin(until) - toMin(at) + 1440) % 1440 || 1440, repeat, remindMin: remind === "" ? null : +remind, ...(color ? { color } : {}), ...(e?.skip && date === e.date && repeat === e.repeat ? { skip: [...e.skip] } : {}) });
  function save(close: () => void) { if (!title.trim()) return void (bad = "Give the event a name."); if (!date || !at || !until) return void (bad = "Choose a date and times."); const v = read(); store.act((d) => { const x = e && d.events.find((y) => y.id === e.id); if (x) { delete x.skip; Object.assign(x, v); } else d.events.push({ id: uid(), ...v }); }, e ? "Event saved" : "Event added"); if (!repeat && store.screen === "Calendar") store.day = date; close(); }
</script>
<Sheet title={e ? "Edit event" : "New event"} {onclose}>{#snippet children(close)}<form onsubmit={submit(() => save(close))}>
  <!-- svelte-ignore a11y_autofocus --><label class="field">Name<input bind:value={title} maxlength="120" autofocus={!e} placeholder="Dinner with a friend" /></label>
  <label class="field">{repeat ? "First day" : "Day"}<input type="date" bind:value={date} /></label>
  <div class="two"><label class="field">Starts<input type="time" value={at} onchange={(x) => from(x.currentTarget.value)} /></label><label class="field">Ends{at && until && toMin(until) < toMin(at) ? " the next day" : ""}<input type="time" bind:value={until} /></label></div>
  <section><h3>Repeats</h3><Seg full label="Repeats" options={[["", "Never"], ["week", "Weekly"], ["month", "Monthly"], ["year", "Yearly"]]} value={repeat} onpick={(v: Repeat) => (repeat = v)} />{#if e?.repeat}<p class="dim mid">Changes apply to every repeat since {shortDate(e.date)}.</p>{/if}</section>
  <label class="field">Reminder<select bind:value={remind}><option value="">None</option><option value="0">When it starts</option><option value="10">10 minutes before</option><option value="30">30 minutes before</option><option value="60">1 hour before</option><option value="1440">1 day before</option></select></label>
  {#if remind !== ""}<p class="dim mid">City Planner reminds you while it is open.{#if !framed}{" "}For a reminder at any time, <button type="button" class="in" onclick={() => { if (title.trim() && date && at && until) void give("event.ics", "text/calendar", icsOf({ id: e?.id ?? uid(), ...read() })); else bad = "Name the event first."; }}>add it to your calendar app</button>.{/if}</p>{/if}
  <section><h3>Colour</h3><Palette value={color || COLORS.find((c) => c.hex === colorOf({ title }))?.id} onpick={(v) => (color = v)} /></section>
  {#if bad}<p class="err" role="alert">{bad}</p>{/if}<button class="btn main wide">{e ? "Save" : "Add event"}</button>
  {#if e}<button type="button" class="btn warn" onclick={() => { store.act((d) => { d.events = d.events.filter((x) => x.id !== e.id); }, "Event deleted"); ui.close(); }}>{e.repeat ? "Delete all repeats" : "Delete event"}</button>{/if}
</form>{/snippet}</Sheet>
<style>form { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); } .in { color: var(--accent-ink); font-weight: 550; text-decoration: underline; text-underline-offset: 3px; }</style>
