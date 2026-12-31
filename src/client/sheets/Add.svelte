<script lang="ts">
  import { nearDate } from "../../shared/dates";
  import { store, uid } from "../store.svelte";
  import { submit, ui, type Open } from "../ui.svelte";
  import Icon from "../ui/Icon.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { onclose }: { onclose: () => void } = $props();
  let text = $state(""), day = $derived(store.day < store.today ? store.today : store.day);
  function task() { const title = text.trim(); if (!title) return; const date = day, sort = Math.max(-1, ...store.data.tasks.filter((t) => t.date === date).map((t) => t.sort)) + 1; store.act((d) => void d.tasks.push({ id: uid(), date, sort, title, done: false, minutes: 30, at: null }), `Task added for ${nearDate(date, store.today).toLowerCase().replace(/^\w{3} \d/, (x) => x[0]!.toUpperCase() + x.slice(1))}`); text = ""; }
  let rows = $derived<[string, string, string, Open][]>([["calendar", "Event", "With a time and a reminder", { kind: "event", event: null, day }], ["sun", "Habit", "Daily, weekly or monthly", { kind: "habit", id: null }], ["flag", "Goal", "Built step by step", { kind: "goal", goal: null }], ["coins", "Income", "What came in", { kind: "txn", txn: null, way: "in" }], ["wallet", "Spending", "What went out", { kind: "txn", txn: null, way: "out" }], ["mail", "Letter to the future", "Sealed until a day you choose", { kind: "write" }]]);
</script>
<Sheet title="Add" {onclose}>{#snippet children()}
  <form class="new" onsubmit={submit(task)}><!-- svelte-ignore a11y_autofocus --><input bind:value={text} placeholder="Task for {nearDate(day, store.today).toLowerCase()}" aria-label="New task" autofocus maxlength="120" enterkeyhint="done" /><button class="btn main" disabled={!text.trim()}>Add</button></form>
  <ul class="group">{#each rows as [icon, name, sub, to] (name)}<li><button class="row" onclick={() => ui.show(to)}><span class="dim ic"><Icon name={icon} size={24} /></span><span class="grow"><b>{name}</b><small class="dim">{sub}</small></span></button></li>{/each}</ul>
{/snippet}</Sheet>
<style>.new { display: grid; grid-template-columns: 1fr auto; gap: 8px; } .new .btn { min-height: 48px; } .ic { line-height: 0; } .grow { display: grid; }</style>
