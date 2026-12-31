<script lang="ts">
  import { nearDate } from "../../shared/dates";
  import { readLight, writeLight } from "../../shared/light";
  import { store, uid } from "../store.svelte";
  import { copy, submit } from "../ui.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { onclose }: { onclose: () => void } = $props();
  let name = $state(store.prefs.name), text = $state(""), bad = $state(""), done = $state(false), mine = $derived(name.trim() ? writeLight({ name, date: store.today, light: store.book.share(store.today) }) : "");
  async function send() { store.set("name", name.trim()); if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ text: mine }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } } done = await copy(mine); if (!done) bad = "Copying is blocked here. Select the code and copy it by hand."; }
  function add(close: () => void) {
    const l = readLight(text); if (!l) return void (bad = "This is not a light code. It starts with LIGHT-."); if (l.date > store.today && l.date.slice(0, 4) > String(+store.today.slice(0, 4) + 1)) return void (bad = "The date in this code is wrong.");
    const was = store.data.neighbours.find((n) => n.name.toLowerCase() === l.name.toLowerCase()); if (was && was.date > l.date) return void (bad = `You already have a newer light from ${l.name}.`); if (!was && store.data.neighbours.length >= 6) return void (bad = "All six houses are taken. Remove someone first.");
    store.act((d) => { const x = d.neighbours.find((n) => n.id === was?.id); if (x) Object.assign(x, l); else d.neighbours.push({ id: uid(), ...l }); }, `${l.name}: light from ${nearDate(l.date, store.today).toLowerCase()}`); close();
  }
</script>
<Sheet title="Swap light codes" {onclose}>{#snippet children(close)}
  <section><h3>Your light today</h3><label class="field">Name others will see<input bind:value={name} maxlength="24" /></label>{#if mine}<code>{mine}</code><button class="btn main" onclick={send}>{done ? "Copied" : "Share the code"}</button>{/if}<p class="dim mid">The code holds only this name, today’s date and how bright your window is: {Math.round(store.book.share(store.today) * 100)}%. You send it yourself, City Planner has no server.</p></section>
  <form onsubmit={submit(() => add(close))}><label class="field">A code you got<input bind:value={text} placeholder="LIGHT-…" autocapitalize="off" autocomplete="off" spellcheck="false" /></label><button class="btn" disabled={!text.trim()}>Light their window</button></form>{#if bad}<p class="err" role="alert">{bad}</p>{/if}
{/snippet}</Sheet>
<style>form { display: grid; gap: 10px; } code { font: 500 15px/1.4 ui-monospace, monospace; padding: 12px 14px; border-radius: 12px; background: var(--fill); overflow-wrap: anywhere; user-select: all; -webkit-user-select: all; }</style>
