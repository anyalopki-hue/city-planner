<script lang="ts">
  import { num, tidy } from "../../shared/counters";
  import Icon from "./Icon.svelte";
  // One number: a tap on minus or plus, or typed by hand.
  let { label, value, unit = "", min = 0, max = 1_000_000, step = 1, name = label, onset }: { label: string; value: number; unit?: string; min?: number; max?: number; step?: number; /** Spoken name when the label alone is not clear. */ name?: string; onset: (v: number) => void } = $props();
  const fit = (v: number) => Math.min(max, Math.max(min, tidy(v)));
  /** Plus and minus stop at round places: 7 with a step of 5 goes to 10. */
  const go = (by: 1 | -1) => { const k = value / step, near = by > 0 ? Math.floor(k + 1e-6) + 1 : Math.ceil(k - 1e-6) - 1; onset(fit(near * step)); };
  function typed(e: Event & { currentTarget: HTMLInputElement }) { const v = parseFloat(e.currentTarget.value.replace(/\s/g, "").replace(/,(?=\d{3}\b)/g, "").replace(",", ".")); if (Number.isFinite(v)) onset(fit(v)); e.currentTarget.value = num(value); }
</script>
<div class="step"><span class="l">{label}</span>
  <div class="set" role="group" aria-label={name}><button type="button" class="icon" aria-label="Less: {name}" disabled={value <= min} onclick={() => go(-1)}><Icon name="minus" size={20} /></button>
    <label><input inputmode="decimal" aria-label="{name}{unit ? `, ${unit}` : ''}" value={num(value)} style:width="{Math.max(1, num(value).length) + 0.6}ch" onfocus={(e) => e.currentTarget.select()} onchange={typed} onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }} />{#if unit}<small class="dim">{unit}</small>{/if}</label>
    <button type="button" class="icon" aria-label="More: {name}" disabled={value >= max} onclick={() => go(1)}><Icon name="plus" size={20} /></button></div></div>
<style>
  .step { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; } .l { font-size: 15px; } .set { display: flex; align-items: center; background: var(--fill); border-radius: 14px; flex: none; } label { display: flex; align-items: baseline; justify-content: center; gap: 4px; min-width: 62px; cursor: text; } input { height: 44px; padding: 0; background: none; text-align: center; font-size: 17px; font-weight: 600; font-variant-numeric: tabular-nums; border-radius: 4px; max-width: 9ch; } input:focus { box-shadow: none; text-decoration: underline; text-decoration-color: var(--accent-ink); text-underline-offset: 4px; }
</style>
