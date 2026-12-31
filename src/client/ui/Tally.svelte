<script lang="ts">
  import { hexOf } from "../../shared/colors";
  import { countOn, goalMet, num, putCount, says, tidy, unitOf } from "../../shared/counters";
  import type { Counter } from "../../shared/types";
  import { hold } from "../hold";
  import { counterMenu } from "../menus";
  import { store } from "../store.svelte";
  import { ui } from "../ui.svelte";
  import Icon from "./Icon.svelte";
  import Step from "./Step.svelte";
  // One thing that is counted: what it is, how much of it, and plus and minus.
  let { counter: c, day }: { counter: Counter; day: string } = $props();
  let n = $derived(countOn(store.data.counts, c.id, day)), t = $derived(says(c, n)), open = $derived(ui.row === c.id + day), later = $derived(day > store.today), pips = $derived(c.goal > 0 && c.goal <= 14 && c.step === 1 && Number.isInteger(c.goal)), over = $derived(c.most && c.goal > 0 && n > c.goal), full = $derived(!c.most && goalMet(c, n));
  const put = (v: number) => store.act((d) => putCount(d, c.id, day, v)), set = (v: Partial<Counter>) => store.act((d) => { const x = d.counters.find((y) => y.id === c.id); if (x) Object.assign(x, v); });
  let one = $derived(unitOf(c.unit, 1));
</script>
<div class="row" use:hold={counterMenu(c)} style:--c={hexOf(c.color)}>
  <span class="ic"><Icon name={c.icon} size={24} /></span>
  <button class="grow" aria-expanded={open} aria-label="{c.name}, {t.main}{t.more ? `, ${t.more}` : ''}. Change" onclick={() => (ui.row = open ? "" : c.id + day)}><b>{c.name}</b><small class="num" class:late={over}>{t.main}{#if full}<Icon name="check" size={14} />{:else}<Icon name={open ? "up" : "down"} size={14} />{/if}</small>{#if t.more}<small class="num">{t.more}</small>{/if}</button>
  <button class="btn" aria-label="{c.name}: {num(c.step)} {unitOf(c.unit, c.step)} less" disabled={n <= 0 || later} onclick={() => put(tidy(n - c.step))}><Icon name="minus" size={20} /></button><button class="btn" aria-label="{c.name}: {num(c.step)} {unitOf(c.unit, c.step)} more" disabled={later} onclick={() => put(n + c.step)}><Icon name="plus" size={20} /></button>
  <span class="fill" class:glass0={c.ml > 0} aria-hidden="true">{#if pips}{#each { length: Math.min(20, Math.max(c.goal, Math.ceil(n))) } as _, i}<i class:on={i < n} class:over={c.most && i >= c.goal}></i>{/each}{:else if c.goal}<i class="line" class:over><u style:width="{Math.min(100, (n / c.goal) * 100)}%"></u></i>{/if}</span>
</div>
{#if open}<div class="more">
  {#if !later}<Step label={day === store.today ? "Today" : "That day"} name="{c.name}, amount" value={n} unit={c.unit} step={c.step} onset={put} />{/if}
  <Step label={c.most ? "At most a day" : "Goal for a day"} name="{c.name}, goal" value={c.goal} unit={c.unit} step={c.step} onset={(v) => set({ goal: v })} />
  {#if c.ml}<Step label="One {one}" name="Size of one {one}" value={c.ml} unit="ml" min={25} max={2000} step={50} onset={(v) => set({ ml: v })} />{:else if !pips}<Step label="One tap adds" name="{c.name}, one tap" value={c.step} unit={c.unit} min={0.25} step={c.step >= 100 ? 100 : c.step >= 1 ? 1 : 0.25} onset={(v) => set({ step: v })} />{/if}
  <div class="foot"><small class="dim">{c.goal ? "The goal is for every day." : "No goal, only counting."}</small><button class="link" onclick={() => ui.show({ kind: "counter", id: c.id })}>All settings</button></div>
</div>{/if}
<style>
  .row { flex-wrap: wrap; gap: 8px 10px; padding: 12px 12px 14px 16px; } .ic { color: color-mix(in srgb, var(--c) 82%, var(--text)); line-height: 0; margin-right: 4px; } .grow { display: grid; justify-items: start; min-height: 44px; } .grow small { color: var(--text2); line-height: 18px; display: inline-flex; align-items: center; gap: 3px; } .grow .late { color: var(--late); } .btn { width: 46px; min-height: 46px; padding: 0; }
  .fill { flex: 1 0 100%; display: flex; gap: 4px; padding: 0 4px 0 38px; } .fill:empty { display: none; } .fill i { flex: 1; height: 8px; border-radius: 3px; box-shadow: inset 0 0 0 1.5px var(--off); transition: background .3s, box-shadow .3s; } .glass0 i { height: 26px; max-width: 30px; border-radius: 3px 3px 7px 7px; } .fill .on, u { background: color-mix(in srgb, var(--c) 78%, var(--raise)); box-shadow: none; } .fill .over { box-shadow: inset 0 0 0 1.5px var(--late); } .fill .line { height: 6px; background: var(--fill); box-shadow: none; overflow: hidden; } u { display: block; height: 100%; border-radius: 3px; transition: width .6s var(--settle); } .over u { background: var(--late); }
</style>
