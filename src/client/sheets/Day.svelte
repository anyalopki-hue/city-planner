<script lang="ts">
  import { longDate, WEEKDAYS, weekday, yearOf } from "../../shared/dates";
  import { eventsOn } from "../../shared/events";
  import { countOn, num, unitOf } from "../../shared/counters";
  import { counters } from "../menus";
  import { MOODS, store } from "../store.svelte";
  import { ui } from "../ui.svelte";
  import Lamp from "../ui/Lamp.svelte";
  import Row from "../ui/Row.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { day, onclose }: { day: string; onclose: () => void } = $props();
  let book = $derived(store.book), s = $derived(book.state(day)), c = $derived(book.counts(day)), habits = $derived([...book.on(day), ...[...book.weekly(day), ...book.monthly(day)].filter((h) => book.isDone(h, day))]), tasks = $derived(store.data.tasks.filter((t) => t.date === day)), events = $derived(eventsOn(store.data.events, day)), note = $derived(store.data.notes.find((n) => n.date === day)), tallies = $derived(counters().map((c) => ({ c, n: countOn(store.data.counts, c.id, day) })).filter((x) => x.n));
  let says = $derived(day > store.today ? "Still ahead" : { lit: "All done, the window is lit", part: `${c.done} of ${c.due} done`, unlit: "Nothing done, the window is dark", rest: "Day off, nothing is missed", none: "Nothing was planned" }[s]);
</script>
<Sheet title={longDate(day)} {onclose}>{#snippet children()}
  <div class="sum"><Lamp on={s === "lit"} part={s === "part" ? book.share(day) : 0} size={56} tick={false} /><div><b>{WEEKDAYS[weekday(day)]}, {yearOf(day)}</b><p class="dim">{says}</p></div></div>
  {#if habits.length}<ul class="group">{#each habits as h (h.id)}<li><Row habit={h} {day} /></li>{/each}</ul>{/if}
  {#if tasks.length}<p>{tasks.filter((t) => t.done).length} of {tasks.length} {tasks.length === 1 ? "task" : "tasks"} done: {tasks.map((t) => t.title).join(", ")}.</p>{/if}{#if events.length}<p>{events.map((e) => `${e.time} ${e.title}`).join(", ")}.</p>{/if}
  {#if tallies.length}<p>{tallies.map(({ c, n }) => `${c.name}: ${num(n)} ${unitOf(c.unit, n)}`).join(", ")}.</p>{/if}
  {#if note}<p class="dim">{[note.mood >= 0 ? MOODS[note.mood]!.name : "", note.tags.join(", "), note.line].filter(Boolean).join(". ")}</p>{/if}
  <button class="btn main wide" onclick={() => { store.day = day; ui.close(); store.go("Today"); }}>Open this day</button>
{/snippet}</Sheet>
<style>.sum { display: flex; align-items: center; gap: 18px; } .sum b { font-size: 20px; font-weight: 620; }</style>
