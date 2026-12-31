<script lang="ts">
  import { COUNTERS } from "../../shared/counters";
  import type { Counter } from "../../shared/types";
  import { dropCounter } from "../menus";
  import { store, uid } from "../store.svelte";
  import { submit, ui } from "../ui.svelte";
  import Icon, { HABIT_ICONS } from "../ui/Icon.svelte";
  import Palette from "../ui/Palette.svelte";
  import Seg from "../ui/Seg.svelte";
  import Sheet from "../ui/Sheet.svelte";
  import Step from "../ui/Step.svelte";
  let { id, onclose }: { id: string | null; onclose: () => void } = $props();
  // svelte-ignore state_referenced_locally
  const was = store.data.counters.find((c) => c.id === id);
  let c = $state<Omit<Counter, "sort">>(was ? { ...$state.snapshot(was) } : { id: "", name: "", icon: "spark", color: "stone", unit: "times", goal: 1, step: 1, most: false, ml: 0 }), bad = $state(""), own = $state(!!was);
  let free = $derived(COUNTERS.filter((x) => !store.data.counters.some((y) => y.id === x.id)));
  const add = (x: Omit<Counter, "sort">) => store.act((d) => void d.counters.push({ ...x, sort: Math.max(-1, ...d.counters.map((y) => y.sort)) + 1 }), `${x.name} added`);
  function save(close: () => void) { const name = c.name.trim(), unit = c.unit.trim(); if (!name) return void (bad = "Give the counter a name."); if (!unit) return void (bad = "Say what is counted: cups, steps, hours."); const v = { ...$state.snapshot(c), name, unit }; if (was) store.act((d) => { const x = d.counters.find((y) => y.id === id); if (x) Object.assign(x, v); }, "Counter saved"); else add({ ...v, id: uid() }); close(); }
</script>
<Sheet title={was ? "Edit counter" : "New counter"} {onclose}>{#snippet children(close)}
  {#if !was && free.length}<ul class="group">{#each free as x (x.id)}<li><button class="row" onclick={() => { add(x); close(); }}><span class="dim ic"><Icon name={x.icon} size={24} /></span><span class="grow"><b>{x.name}</b><small class="dim">{x.goal.toLocaleString("en-US")} {x.goal === 1 ? x.unit.replace(/s$/, "") : x.unit} a day{x.most ? " at most" : ""}</small></span><span class="dim ic"><Icon name="plus" size={20} /></span></button></li>{/each}</ul>{/if}
  {#if !own}<button class="btn" onclick={() => (own = true)}>Count something else</button>{:else}<form onsubmit={submit(() => save(close))}>
    <div class="two"><label class="field">Name<input bind:value={c.name} maxlength="40" placeholder="Fruit" /></label><label class="field">Counted in<input bind:value={c.unit} maxlength="20" placeholder="pieces" /></label></div>
    <Palette value={c.color} onpick={(v) => (c.color = v)} />
    <div class="icons" role="group" aria-label="Icon">{#each HABIT_ICONS as i (i)}<button type="button" aria-label="Icon: {i}" aria-pressed={c.icon === i} onclick={() => (c.icon = i)}><Icon name={i} size={24} /></button>{/each}</div>
    <section><Seg full label="Goal" options={[["least", "At least"], ["most", "At most"]]} value={c.most ? "most" : "least"} onpick={(v: string) => (c.most = v === "most")} />
      <Step label="Goal for a day" value={c.goal} unit={c.unit} step={c.step} onset={(v) => (c.goal = v)} /><Step label="One tap adds" value={c.step} unit={c.unit} min={0.25} step={c.step >= 100 ? 100 : c.step >= 1 ? 1 : 0.25} onset={(v) => (c.step = v)} /><Step label="Size of one, for drinks" value={c.ml} unit="ml" max={2000} step={50} onset={(v) => (c.ml = v)} /></section>
    {#if bad}<p class="err" role="alert">{bad}</p>{/if}<button class="btn main wide">{was ? "Save" : "Add counter"}</button>{#if was}<button type="button" class="btn warn" onclick={() => { dropCounter(was); ui.close(); }}>Delete with history</button>{/if}
  </form>{/if}
{/snippet}</Sheet>
<style>form { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); } .grow { display: grid; } .ic { line-height: 0; } .icons { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; } .icons button { height: 46px; display: grid; place-items: center; border-radius: 12px; color: var(--text2); } .icons [aria-pressed="true"] { background: var(--text); color: var(--ground); }</style>
