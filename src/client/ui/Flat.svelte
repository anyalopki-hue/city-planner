<script lang="ts">
  import { MONTHS, monthKey, monthOf, yearOf } from "../../shared/dates";
  import { leaves, progress } from "../../shared/goals";
  import { billsOf, earnings, savedPercent } from "../../shared/money";
  import { store } from "../store.svelte";
  import { stage } from "../world/stage.svelte";
  import type { Place } from "../world/world";
  import Facade from "./Facade.svelte";
  // The same facts without 3D: drawn fronts whose windows are the real data.
  let { place, top }: { place: Place; top: number } = $props();
  interface House { name: string; cols: number; cells: number[] }
  let month = $derived(monthKey(store.day <= store.today ? store.day : store.today));
  // A narrow screen has room for four fronts; the whole year follows below the picture.
  let width = $state(innerWidth), shown = $derived.by(() => { const n = width < 700 ? 4 : 12, at = Math.min(12 - n, Math.max(0, monthOf(store.day) - 3)); return Array.from({ length: n }, (_, i) => at + i); });
  let houses = $derived.by((): House[] => {
    const { data } = store;
    if (place === "Goals") return store.goal ? [{ name: "", cols: 1, cells: leaves(data.steps, store.goal.id).map((s) => +!!s.doneOn) }] : [];
    if (place === "Savings") { const g = store.savings, p = g ? savedPercent(g, store.savedIn(g.id)) : 0; return g ? [{ name: `${p}%`, cols: 4, cells: Array.from({ length: 40 }, (_, i) => +(i < Math.floor(p * 0.4))) }] : []; }
    if (place === "Earnings") { const e = earnings(data.txns, store.currency, month), max = Math.max(1, ...e.map((x) => x.amount)); return e.map((x) => ({ name: MONTHS[+x.key.slice(5) - 1]!.slice(0, 3), cols: 2, cells: Array(x.amount ? Math.max(2, Math.round((x.amount / max) * 10) * 2) : 0).fill(1) as number[] })); }
    if (place === "Bills") return [{ name: "", cols: 4, cells: billsOf(data.bills, store.currency, month, store.today).rows.map((r) => +r.paid) }];
    if (place === "Shore") return data.neighbours.slice(0, 6).map((n) => ({ name: n.name, cols: 2, cells: Array(4).fill(n.light) as number[] }));
    if (place === "Monuments") return store.goals.filter((g) => progress(data.steps, g.id).complete).map((g) => ({ name: g.title, cols: 2, cells: Array(12).fill(1) as number[] })); return [];
  });
</script>
<svelte:window bind:innerWidth={width} />
<div class="flat" style:padding-top="{top}px">
  {#if place === "Year"}{#each shown as i (i)}{@const m = MONTHS[i]!}<figure class="month"><Facade year={yearOf(store.day)} month={i + 1} /><figcaption>{m.slice(0, 3)}</figcaption></figure>{/each}
  {:else if place === "Today" || place === "Window" || place === "Month"}<figure class="one"><Facade year={yearOf(store.day)} month={stage.month ?? monthOf(store.day)} close /></figure>
  {:else}{#each houses as h, k (k)}<figure><div class="wall" style:--n={h.cols} class:wide={h.cols === 1}>{#each h.cells as l}<i style:--l="{l * 100}%"></i>{/each}</div>{#if h.name}<figcaption>{h.name}</figcaption>{/if}</figure>{/each}{/if}
</div>
<style>
  .flat { position: absolute; inset: 0; display: flex; justify-content: center; align-items: flex-end; gap: 10px; padding: 0 16px 16px; } figure { display: grid; justify-items: center; gap: 6px; max-height: 100%; } .one { height: 100%; width: min(100%, 420px); } .month { flex: 1; height: 72%; max-width: 90px; grid-template-rows: minmax(0, 1fr) auto; }
  figcaption { font-size: 13px; font-weight: 600; padding: 2px 8px; border-radius: 8px; background: var(--raise); } .wall { display: grid; grid-template-columns: repeat(var(--n), minmax(18px, 30px)); direction: rtl; transform: rotate(180deg); gap: 6px; padding: 10px; background: var(--raise); border-radius: 2px; } .wall:empty { display: none; } .wide { grid-template-columns: 120px; } .wide i { height: clamp(14px, 3.4svh, 30px); } i { height: clamp(10px, 2.2svh, 22px); border-radius: 2px; background: color-mix(in srgb, var(--accent) var(--l), color-mix(in srgb, var(--text) 14%, var(--raise))); }
  @media (max-width: 999px) { .month { flex: 1 0 24px; } .flat { gap: 8px; } }
</style>
