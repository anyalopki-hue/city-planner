<script lang="ts">
  import { addDays, dayOf, daysInMonth, longDate, makeDay, monthKey, shiftMonth, yearOf } from "../../shared/dates";
  import { store, uid } from "../store.svelte";
  import { submit, ui } from "../ui.svelte";
  import Icon from "../ui/Icon.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { onclose }: { onclose: () => void } = $props();
  const later = (n: number) => { const k = shiftMonth(monthKey(store.today), n), y = +k.slice(0, 4), m = +k.slice(5); return makeDay(y, m, Math.min(dayOf(store.today), daysInMonth(y, m))); };
  const SOON = [["In a month", later(1)], ["In half a year", later(6)], ["In a year", later(12)]] as const;
  let text = $state(""), on = $state<string>(SOON[1][1]), bad = $state(""), all = $derived([...store.data.letters].sort((a, b) => (a.opensOn < b.opensOn ? -1 : 1)));
  function seal(close: () => void) { if (!text.trim()) return void (bad = "Write a few words first."); if (!on || on <= store.today) return void (bad = "Choose a day in the future."); store.act((d) => void d.letters.push({ id: uid(), text: text.trim(), writtenOn: store.today, opensOn: on, read: false }), `Sealed until ${longDate(on)}`); close(); }
  const full = (d: string) => `${longDate(d)}, ${yearOf(d)}`;
</script>
<Sheet title="Letter to the future" {onclose}>{#snippet children(close)}<form onsubmit={submit(() => seal(close))}>
  <label class="field">Dear me<textarea bind:value={text} maxlength="4000" rows="6" placeholder="What do you want to remember?"></textarea></label>
  <section><h3>Opens on</h3><div class="soon">{#each SOON as [name, d] (d)}<button type="button" class="btn" aria-pressed={on === d} onclick={() => (on = d)}>{name}</button>{/each}</div><input type="date" bind:value={on} min={addDays(store.today, 1)} aria-label="Opens on" /></section>
  {#if bad}<p class="err" role="alert">{bad}</p>{/if}<button class="btn main wide">Seal the letter</button><p class="dim mid">On that day it waits for you on Today. Until then its window shows a small envelope in Year.</p>
</form>
  {#if all.length}<section><h3>Your letters</h3><ul class="group">{#each all as l (l.id)}<li><div class="row">{#if l.opensOn <= store.today}<button class="grow" onclick={() => ui.show({ kind: "letter", letter: l })}><b>{full(l.opensOn)}</b><small class="dim">{l.read ? "Read" : "Ready to open"}</small></button>{:else}<span class="grow"><b>{full(l.opensOn)}</b><small class="dim">Sealed</small></span>{/if}<button class="icon dim" aria-label="Delete the letter for {full(l.opensOn)}" onclick={() => store.act((d) => { d.letters = d.letters.filter((x) => x.id !== l.id); }, "Letter deleted")}><Icon name="trash" size={19} /></button></div></li>{/each}</ul></section>{/if}
{/snippet}</Sheet>
<style>form { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); } .soon { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; } .soon .btn { padding: 0 4px; font-size: 15px; } .grow { display: grid; }</style>
