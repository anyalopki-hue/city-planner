<script lang="ts">
  import { fade, fly } from "svelte/transition";
  import { addDays, monthOf } from "../shared/dates";
  import { eventsOn, stamp } from "../shared/events";
  import { toMin } from "../shared/fit";
  import { calm, SCREENS, store } from "./store.svelte";
  import { ui } from "./ui.svelte";
  import { type Sky, skyFor } from "./world/sky";
  import { stage } from "./world/stage.svelte";
  import Calendar from "./screens/Calendar.svelte";
  import Goals from "./screens/Goals.svelte";
  import Money from "./screens/Money.svelte";
  import Today from "./screens/Today.svelte";
  import Year from "./screens/Year.svelte";
  import Sheets from "./sheets/Sheets.svelte";
  import Welcome from "./screens/Welcome.svelte";
  import Backdrop from "./ui/Backdrop.svelte";
  import Icon from "./ui/Icon.svelte";
  import Menu from "./ui/Menu.svelte";
  import Scene from "./ui/Scene.svelte";

  const ICON = { Today: "sun", Calendar: "calendar", Goals: "flag", Money: "wallet", Year: "city" } as const;
  let backed = $state(false), width = $state(innerWidth), y = $state(0), vh = $state(innerHeight), wide = $derived(width >= 1000);
  // Light outside follows the clock, or stays where the user put it. In the dark theme it is never brighter than dusk.
  let sky = $derived.by((): Sky => { const s = skyFor(store.prefs.light, toMin(store.clock), store.dark); return stage.fest ? { ...s, tone: Math.max(0.92, s.tone) } : s; }), tone = $derived(sky.tone);
  let ink = $derived(tone > 0.25 ? "#f6f4f0" : "#1d1c1a"), tint = $derived<[number, number, number, number]>(tone > 0.75 ? [0.14, 0.15, 0.16, 0.42] : tone > 0.25 ? [0.2, 0.21, 0.22, 0.4] : [0.98, 0.975, 0.96, 0.42]);
  let height = $derived(wide ? (store.screen === "Year" ? Math.round(Math.min(620, vh * 0.62)) : vh) : store.screen === "Calendar" ? Math.round(Math.min(360, Math.max(220, vh * 0.36))) : vh < 480 ? Math.round(vh * 0.58) : Math.round(Math.min(480, Math.max(300, vh * (store.screen === "Goals" ? 0.5 : 0.47)))));
  let over = $derived(wide && store.screen === "Year" && y > height * 0.4), top = $derived(wide ? 84 : store.screen === "Year" ? 112 : 104);
  const View = $derived({ Today, Calendar, Goals, Money, Year }[store.screen]);
  let nav = $state<HTMLElement>(), knob = $state({ x: 0, w: 0 });
  const place = () => { const b = nav?.querySelector<HTMLElement>("[aria-current]"); if (b) knob = { x: b.offsetLeft, w: b.offsetWidth }; };
  $effect(() => { void store.screen; void width; place(); }); $effect(() => { void document.fonts?.ready.then(place); });
  $effect(() => { const r = document.documentElement; r.classList.toggle("dark", store.dark); r.classList.toggle("calm", calm()); document.querySelector('meta[name="theme-color"]')?.setAttribute("content", store.dark ? "#141516" : "#f3f1ed"); });
  // The welcome page is long. The planner, and a change between the example and your own, starts at the top.
  let opened = store.prefs.mode; $effect(() => { const m = store.prefs.mode; if (m !== opened) { opened = m; scrollTo(0, 0); } });
  $effect(() => { if (store.trouble) { store.say(store.trouble, false, true); store.trouble = ""; } });

  // Reminders while the app is open. Each one shows once.
  const told = new Set<string>();
  $effect(() => {
    if (!store.prefs.mode) return; const now = stamp(store.today, store.clock);
    for (const d of [store.today, addDays(store.today, 1)]) for (const e of eventsOn(store.data.events, d)) { if (e.remindMin === null) continue; const at = stamp(d, e.time) - e.remindMin, id = e.id + d; if (now >= at && now < at + 3 && !told.has(id)) { told.add(id); store.say(e.remindMin ? `${e.title} at ${e.time}` : `${e.title}: starting now`, false, true); } }
    for (const h of store.book.habits) { if (!h.remindAt || !store.book.plan(h, store.today) || store.book.isDone(h, store.today) || store.book.isSkipped(h, store.today)) continue; const s = store.book.plan(h, store.today)!; if (s.every === "day" ? !store.book.isScheduled(h, store.today) : store.book.period(h, store.today).done >= s.times) continue; const at = stamp(store.today, h.remindAt), id = h.id + store.today; if (now >= at && now < at + 3 && !told.has(id)) { told.add(id); store.say(`Time for: ${h.name}`, false, true); } }
  });
  $effect(() => { const { on, time } = store.data.settings.evening, id = "evening" + store.today, late = stamp(store.today, store.clock) - stamp(store.today, time), { due, done } = store.book.counts(store.today); if (!store.prefs.mode || !on || late < 0 || late > 3 || told.has(id) || done >= due || store.book.dayOff(store.today)) return; told.add(id); store.say(`${due - done} of ${due} habits are left for today.`, false, true); });
  function pick(day: string | null) {
    if (store.screen === "Today") { if (day && day !== store.day && !stage.close) store.day = day; else stage.close = !stage.close; }
    else if (store.screen === "Calendar") { if (day && day !== store.day) { store.day = day; stage.close = true; } else stage.close = !stage.close; }
    else if (stage.month) { if (day && monthOf(day) === stage.month) ui.show({ kind: "day", day }); else stage.month = null; }
    else if (day) { if (wide) ui.show({ kind: "day", day }); else stage.month = monthOf(day); }
  }
  function keys(e: KeyboardEvent) {
    const t = e.target as HTMLElement; if (ui.sheet || ui.menu || t.closest("input, textarea, select") || !store.prefs.mode) return;
    if ((e.metaKey || e.ctrlKey) && e.key === "z" && store.canUndo) { e.preventDefault(); store.undo(); } else if (((e.metaKey || e.ctrlKey) && e.key === "k") || e.key === "/") { e.preventDefault(); ui.show({ kind: "search" }); } else if (e.metaKey || e.ctrlKey || e.altKey) return;
    else if (e.key === "n") { e.preventDefault(); ui.show({ kind: "add" }); } else if (SCREENS[+e.key - 1]) store.go(SCREENS[+e.key - 1]!);
  }
</script>
<svelte:window bind:innerWidth={width} bind:innerHeight={vh} bind:scrollY={y} onkeydown={keys} />
{#if !store.prefs.mode}<Welcome />{:else}
<div class="app" class:liquid={!!stage.world} class:backed={backed && store.prefs.back !== "plain"} data-screen={store.screen} style:--stage="{height}px" style:--sky-ink={ink}>
  {#if store.prefs.back !== "plain"}<Backdrop {sky} {y} bind:shown={backed} />{/if}
  <Scene {sky} {tint} {top} onpick={pick} />
  <nav class="glass" class:own={!wide || over} class:over aria-label="Main" bind:this={nav}><i style:transform="translateX({knob.x}px)" style:width="{knob.w}px"></i>
    {#each SCREENS as s (s)}<button aria-current={store.screen === s ? "page" : undefined} onclick={() => { if (store.screen === s) { if (s === "Today") store.day = store.today; scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); } else { stage.month = null; stage.close = false; store.go(s); } }}>{#if !wide}<Icon name={ICON[s]} size={23} />{/if}{s}</button>{/each}</nav>
  {#if !wide}<button class="plus glass own" aria-label="Add" onclick={() => ui.show({ kind: "add" })}><Icon name="plus" size={24} /></button>{/if}
  {#key store.screen}<main in:fade={{ duration: calm() ? 0 : 240 }}><View /></main>{/key}
  <Sheets />
  {#key ui.menu}{#if ui.menu}<Menu menu={ui.menu} />{/if}{/key}
</div>{/if}
{#if store.toast}{#key store.toast.id}<div class="toast" role="status" in:fly={{ y: 16, duration: calm() ? 0 : 260 }} out:fade={{ duration: calm() ? 0 : 140 }}><span>{store.toast.text}</span>{#if store.toast.undo && store.canUndo}<button onclick={() => store.undo()}>Undo</button>{:else if store.toast.stay}<button onclick={() => (store.toast = null)}>OK</button>{/if}</div>{/key}{/if}
<style>
  .app { position: relative; display: flow-root; min-height: 100dvh; isolation: isolate; overflow-x: clip; }
  nav { position: fixed; z-index: 20; top: 20px; left: 32px; display: flex; padding: 4px; border-radius: 24px; color: var(--sky-ink); } nav.over { color: var(--text); }
  nav i { position: absolute; left: 0; top: 4px; bottom: 4px; border-radius: 20px; background: color-mix(in srgb, currentColor 14%, transparent); transition: transform .55s var(--spring), width .4s var(--settle); }
  nav button { position: relative; height: 40px; padding: 0 clamp(9px, 1.15vw, 17px); font-size: 15px; font-weight: 550; border-radius: 20px; } nav [aria-current] { font-weight: 650; }
  .toast { position: fixed; z-index: 90; left: 50%; bottom: 32px; translate: -50% 0; display: flex; align-items: center; gap: 4px; min-height: 48px; padding: 0 20px; border-radius: 16px; background: #2a2a29; color: #f6f4f0; font-size: 15px; font-weight: 500; width: max-content; max-width: min(520px, calc(100vw - 32px)); box-shadow: 0 16px 40px -12px rgb(0 0 0 / .5); } .toast span { padding: 12px 0; } .toast button { height: 48px; padding: 0 16px; margin-right: -16px; font-weight: 650; color: #f2b97a; }
  @media (max-width: 999px) {
    nav { top: auto; bottom: calc(10px + var(--safe-b)); left: 12px; right: 76px; max-width: 460px; border-radius: 30px; color: var(--text); } nav i { border-radius: 26px; }
    nav button { flex: 1; display: grid; justify-items: center; align-content: center; gap: 2px; height: 50px; padding: 0; font-size: 11px; line-height: 13px; letter-spacing: 0; border-radius: 26px; }
    .plus { position: fixed; z-index: 20; right: 12px; bottom: calc(10px + var(--safe-b)); width: 58px; height: 58px; border-radius: 29px; display: grid; place-items: center; transition: transform .5s var(--spring); } .plus:active { transform: scale(.92); } .toast { bottom: calc(80px + var(--safe-b)); }
  }
  @media (min-width: 700px) and (max-width: 999px) { nav { left: calc(50% - 264px); right: auto; width: 460px; } .plus { right: calc(50% - 264px); } }
</style>
