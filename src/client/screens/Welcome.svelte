<script lang="ts">
  import { store } from "../store.svelte";
  import { about, TEMPLATES, useTemplate } from "../templates";
  import Icon from "../ui/Icon.svelte";
  import Lamp from "../ui/Lamp.svelte";
  // The window on this screen is the idea of the whole app: choose habits, and its panes light up.
  let picked = $state<string[]>([]), file = $state<HTMLInputElement>(), bad = $state("");
  const flip = (n: string) => (picked = picked.includes(n) ? picked.filter((x) => x !== n) : [...picked, n]);
  function start() {
    const list = TEMPLATES.filter((t) => picked.includes(t.name)); store.start("own");
    if (list.length) store.act((d) => list.forEach((t) => useTemplate(d, store.today, t)));
  }
  async function restore(e: Event & { currentTarget: HTMLInputElement }) { const f = e.currentTarget.files?.[0]; if (f) bad = store.importText(await f.text()); }
</script>
<main>
  <header><div class="win" aria-hidden="true">{#each { length: 6 } as _, i}<i class:on={i < picked.length}></i>{/each}</div><h1>City Planner</h1><p>Every day of your year is a window in a city. Do what you planned, and the window lights up.</p></header>
  <section><h2>Choose your first habits</h2><p class="dim">Two or three are enough. You can change them any time.</p>
    {#each [["day", "Every day"], ["week", "Some days a week"], ["month", "Now and then in a month"]] as const as [k, name] (k)}<h3>{name}</h3><ul class="group">{#each TEMPLATES.filter((t) => t.every === k && t.first) as t (t.name)}<li><button class="row" aria-label={t.name} aria-pressed={picked.includes(t.name)} onclick={() => flip(t.name)}><span class="dim ic"><Icon name={t.icon} size={24} /></span><span class="grow"><b>{t.name}</b></span>{#if about(t)}<small class="dim">{about(t)}</small>{/if}<Lamp on={picked.includes(t.name)} /></button></li>{/each}</ul>{/each}</section>
  <div class="go"><button class="btn main wide" onclick={start}>{picked.length ? `Start with ${picked.length} ${picked.length === 1 ? "habit" : "habits"}` : "Start empty"}</button><div class="two"><button class="btn" onclick={() => store.start("example")}>Look at an example</button><button class="btn" onclick={() => file?.click()}>Open a backup</button></div><input bind:this={file} type="file" accept=".json,application/json" hidden onchange={restore} />{#if bad}<p class="err" role="alert">{bad}</p>{/if}
    <p class="dim mid">{store.keeps ? "Your planner stays in this browser, on this device. Nothing is sent anywhere." : "This browser does not let the page keep data. You can try everything, but it will be gone when you close the page."}</p></div>
</main>
<style>
  main { max-width: 560px; margin: 0 auto; padding: calc(var(--safe-t) + 48px) 20px calc(32px + var(--safe-b)); display: grid; gap: 36px; } header { display: grid; gap: 12px; justify-items: start; } header p { font-size: 20px; line-height: 1.35; } h1 { font-size: 44px; margin-top: 12px; }
  .win { width: 92px; height: 116px; padding: 6px; border-radius: 6px; background: #6a5a48; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; box-shadow: 0 18px 36px -18px rgb(40 30 20 / .5); } .win i { border-radius: 1.5px; background: linear-gradient(160deg, #56616a, #333b42); transition: background .5s; } .win .on { background: linear-gradient(#ffdca8, #f0b264); }
  h3 { margin-top: 8px; } .ic { line-height: 0; } .go { display: grid; gap: 12px; } .go .two .btn { padding: 0 8px; } .go p { text-align: center; }
</style>
