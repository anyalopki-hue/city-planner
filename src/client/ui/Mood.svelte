<script lang="ts">
  import { calm, MOODS, store } from "../store.svelte";
  import { Figures } from "../world/figures";
  import Icon from "./Icon.svelte";
  import { submit } from "../ui.svelte";
  import { hold } from "../hold";
  let { day }: { day: string } = $props();
  let canvas = $state<HTMLCanvasElement>(), figures = $state.raw<Figures | null>(null), flat = $state(store.prefs.still), adding = $state(false), text = $state("");
  let note = $derived(store.data.notes.find((n) => n.date === day)), mood = $derived(note?.mood ?? -1), tags = $derived(note?.tags ?? []), all = $derived([...new Set([...store.data.settings.tags, ...tags])]);
  const DRAWN = ["M12 3.500a6 7.500 0 1 0 .01 0M8.500 21.500h7", "M12 5a7.500 7.500 0 1 0 .01 0", "M12 11.500a9.500 4.200 0 1 0 .01 0", "M3 19.500c0-3 2.500-3 4.500-4.500 1.500-1.200 1.500-5 5.500-5 4.500 0 4.500 4 5.500 6 .8 1.500 2.500 1.500 2.500 3.500-3 1-15 1-18 0Z", "M5 19.500 4 13l3.500-6 6-1.500 5.500 4L20.500 16l-3 3.500H5ZM7.500 7l3 5 8.500-2.500M10.500 12 9 19.500"];
  $effect(() => { if (!canvas) return; let f: Figures; try { f = new Figures(canvas, MOODS.map((m) => m.color), calm()); } catch { flat = true; return; } figures = f; return () => { figures = null; f.dispose(); }; });
  let was = "";
  $effect(() => { figures?.pick(mood, was !== day); was = day; }); $effect(() => figures?.dark(store.dark));
  const flip = (t: string) => store.note(day, { tags: tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t] });
  function add() { const t = text.trim().slice(0, 24); text = ""; adding = false; if (!t) return; const same = all.find((x) => x.toLowerCase() === t.toLowerCase()); if (!same) store.act((d) => void d.settings.tags.push(t)); if (!tags.includes(same ?? t)) flip(same ?? t); }
  const drop = (t: string) => ({ title: t, items: () => [{ name: "Remove from the list", icon: "trash", warn: true, run: () => store.act((d) => { d.settings.tags = d.settings.tags.filter((x) => x !== t); }, `${t} removed from the list. Days that have it keep it.`) }] });
</script>
<div class="moods slab" role="group" aria-label="How was your day?">{#if !flat}<canvas bind:this={canvas} aria-hidden="true"></canvas>{/if}
  {#each MOODS as m, i (m.name)}<button aria-pressed={mood === i} onclick={() => store.note(day, { mood: mood === i ? -1 : i })}>{#if flat}<svg viewBox="0 0 24 24" aria-hidden="true" style:--t={m.color}><path d={DRAWN[i]} /></svg>{:else}<i></i>{/if}<span>{m.name}</span></button>{/each}</div>
<h3>What shaped it?</h3>
<div class="chips" role="group" aria-label="What shaped it?">{#each all as t (t)}<button class="btn" aria-pressed={tags.includes(t)} onclick={() => flip(t)} use:hold={drop(t)}>{t}</button>{/each}
  {#if adding}<form onsubmit={submit(add)}><!-- svelte-ignore a11y_autofocus --><input bind:value={text} autofocus maxlength="24" placeholder="Family" aria-label="New tag" enterkeyhint="done" onblur={add} /></form>{:else}<button class="btn" aria-label="Add a tag" onclick={() => (adding = true)}><Icon name="plus" size={18} /></button>{/if}</div>
<input value={note?.line ?? ""} onchange={(e) => store.note(day, { line: e.currentTarget.value.trim() })} placeholder="One line about the day" aria-label="One line about the day" maxlength="200" enterkeyhint="done" />
<style>
  :global(.app.backed) .moods.slab { padding: 0; margin: 0; } .moods { position: relative; display: grid; grid-template-columns: repeat(5, 1fr); margin: 0 -8px; } canvas { position: absolute; left: 0; top: 0; width: 100%; height: 104px; pointer-events: none; } .moods button { display: grid; justify-items: center; grid-template-rows: 100px auto; padding-bottom: 8px; font-size: 15px; font-weight: 500; color: var(--text2); transition: color .2s; } .moods [aria-pressed="true"] { color: var(--text); font-weight: 680; }
  svg { align-self: end; width: 58px; fill: var(--fill); stroke: var(--text2); stroke-width: 1; stroke-linejoin: round; margin-bottom: 16px; transition: fill .3s; } [aria-pressed="true"] svg { fill: var(--t); stroke: var(--text); } h3 { margin-top: 2px; } .chips { gap: 6px; } .chips .btn { padding: 0 11px; font-size: 15px; min-width: 44px; } form input { width: 128px; height: 44px; }
</style>
