<script lang="ts">
  import { untrack } from "svelte";
  import { calm, SCREENS, store } from "../store.svelte";
  import { Backdrop, type Back } from "../world/backdrop";
  import type { Sky } from "../world/sky";
  import { stage } from "../world/stage.svelte";
  let { sky, y, shown = $bindable(false) }: { sky: Sky; /** How far the page is scrolled. */ y: number; /** True once the picture stands behind the page. */ shown?: boolean } = $props();
  let canvas = $state<HTMLCanvasElement>(), b = $state.raw<Backdrop | null>(null), round = $state(0), W = $state(0), H = $state(0);
  const kind = $derived<Back>(store.prefs.back === "cloth" ? "cloth" : "city");
  /** The building material also colours what is behind the page. Dark and light theme. */
  const WALL: Record<string, [string, string]> = { limestone: ["#524d47", "#f1eee7"], brick: ["#583d35", "#f3e9e3"], copper: ["#3e524c", "#e9efeb"], slate: ["#454e58", "#eaedf0"] }, CLOTH: Record<string, [string, string]> = { limestone: ["#5c554c", "#f2ede4"], brick: ["#673f34", "#f2e4dc"], copper: ["#3a5951", "#e1ebe6"], slate: ["#46525f", "#e5eaee"] };
  const tint = $derived.by(() => { const c = (kind === "city" ? WALL : CLOTH)[store.prefs.look] ?? WALL.limestone!, h = c[store.dark ? 0 : 1]; return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number]; });
  /** What is done on the chosen day lights the city: a few windows are always on. */
  const done = $derived(store.progress.due ? store.progress.done / store.progress.due : 0), share = $derived(stage.fest || stage.preview ? 0.85 : 0.07 + 0.36 * done);
  $effect(() => {
    void round; const el = canvas; if (!el) return; let x: Backdrop; try { x = new Backdrop(el); } catch { return; } x.onready = () => (shown = true);
    const lost = (e: Event) => { e.preventDefault(); x.dispose(); shown = false; }, back = () => { if (round < 3) round++; };
    const touch = (e: PointerEvent) => { x.stir(); if ((e.target as Element).closest(".page")) { const q = el.getBoundingClientRect(); x.touch(e.clientX - q.left, e.clientY - q.top); } }, stir = () => x.stir(), seen = () => { if (!document.hidden) x.stir(); };
    el.addEventListener("webglcontextlost", lost); el.addEventListener("webglcontextrestored", back); addEventListener("pointerdown", touch, { passive: true }); addEventListener("pointermove", stir, { passive: true }); addEventListener("keydown", stir); document.addEventListener("visibilitychange", seen);
    b = x; return () => { b = null; shown = false; x.dispose(); el.removeEventListener("webglcontextlost", lost); el.removeEventListener("webglcontextrestored", back); removeEventListener("pointerdown", touch); removeEventListener("pointermove", stir); removeEventListener("keydown", stir); document.removeEventListener("visibilitychange", seen); };
  });
  $effect(() => { if (b && W && H) b.resize(W, H, devicePixelRatio); });
  $effect(() => { const x = b, look = { kind, dark: store.dark, tint, az: sky.az, up: sky.up, share, still: calm() || store.prefs.still }; if (!x || !W) return; try { x.set(look); } catch (e) { console.warn(e); x.dispose(); shown = false; } });
  $effect(() => b?.scroll(y)); $effect(() => b?.section(SCREENS.indexOf(store.screen)));
  // More done than a moment ago on the same day: a wave runs through.
  let before = { day: "", done: 0 }; $effect(() => { const now = { day: store.day, done: store.progress.done }; untrack(() => { if (now.day === before.day && now.done > before.done) b?.wave(); before = now; }); });
</script>
{#key round}<div class="back" class:shown aria-hidden="true" bind:clientWidth={W} bind:clientHeight={H}><canvas bind:this={canvas}></canvas></div>{/key}
<style>
  .back { position: fixed; z-index: 0; inset: 0 0 auto; height: 100vh; height: 100lvh; pointer-events: none; opacity: 0; transition: opacity .7s; } .shown { opacity: 1; } canvas { display: block; width: 100%; height: 100%; }
  @media (min-width: 1000px) { .back { left: calc(100vw - var(--panel)); } :global(.app[data-screen="Year"]) .back { left: 0; } }
</style>
