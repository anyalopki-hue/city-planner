<script lang="ts">
  import { addDays } from "../../shared/dates";
  import { store } from "../store.svelte";
  import { submit, ui } from "../ui.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { id, onclose }: { id: string; onclose: () => void } = $props();
  // svelte-ignore state_referenced_locally
  const t = store.data.tasks.find((x) => x.id === id); const LONG = [15, 30, 45, 60, 90, 120];
  let title = $state(t?.title ?? ""), date = $state(t?.date ?? store.day), at = $state(t?.at ?? ""), minutes = $state(t?.minutes ?? 30), bad = $state("");
  function save(close: () => void) { if (!title.trim()) return void (bad = "Give the task a name."); if (!date) return void (bad = "Choose a date."); store.act((d) => { const x = d.tasks.find((y) => y.id === id); if (!x) return; if (x.date !== date) x.sort = Math.max(-1, ...d.tasks.filter((y) => y.date === date).map((y) => y.sort)) + 1; Object.assign(x, { title: title.trim(), date, at: at || null, minutes }); }, "Task saved"); close(); }
  function shift(by: number) { const list = store.data.tasks.filter((x) => x.date === t!.date).sort((a, b) => a.sort - b.sort), i = list.findIndex((x) => x.id === id), o = list[i + by]; if (o) store.act((d) => { const a = d.tasks.find((x) => x.id === id)!, b = d.tasks.find((x) => x.id === o.id)!; [a.sort, b.sort] = [b.sort, a.sort]; }); }
  let place = $derived.by(() => { const list = store.data.tasks.filter((x) => x.date === t?.date).sort((a, b) => a.sort - b.sort); return { i: list.findIndex((x) => x.id === id), n: list.length }; });
  const long = (m: number) => (m < 60 ? `${m} min` : m === 90 ? "1 h 30" : `${m / 60} h`);
</script>
<Sheet title="Task" {onclose}>{#snippet children(close)}<form onsubmit={submit(() => save(close))}>
  <label class="field">Name<input bind:value={title} maxlength="120" /></label>
  <section><h3>How long</h3><div class="long">{#each LONG as m (m)}<button type="button" class="btn" aria-pressed={minutes === m} onclick={() => (minutes = m)}>{long(m)}</button>{/each}</div></section>
  <div class="two"><label class="field">Day<input type="date" bind:value={date} /></label><label class="field">Time, if any<input type="time" bind:value={at} /></label></div>
  <div class="chips">{#if date !== store.today}<button type="button" class="btn" onclick={() => (date = store.today)}>Today</button>{/if}{#if date !== addDays(store.today, 1)}<button type="button" class="btn" onclick={() => (date = addDays(store.today, 1))}>Tomorrow</button>{/if}{#if at}<button type="button" class="btn" onclick={() => (at = "")}>No time</button>{/if}{#if place.n > 1}<button type="button" class="btn" disabled={!place.i} onclick={() => shift(-1)}>Move up</button><button type="button" class="btn" disabled={place.i === place.n - 1} onclick={() => shift(1)}>Move down</button>{/if}</div>
  {#if bad}<p class="err" role="alert">{bad}</p>{/if}<button class="btn main wide">Save</button>
  <button type="button" class="btn warn" onclick={() => { store.act((d) => { d.tasks = d.tasks.filter((x) => x.id !== id); }, "Task deleted"); ui.close(); }}>Delete task</button>
</form>{/snippet}</Sheet>
<style>form { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); } .long { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }</style>
