<script lang="ts">
  import { untrack } from "svelte";
  import { dayIndex, MONTHS, monthKey, monthOf, nearDate, yearOf } from "../../shared/dates";
  import { progress } from "../../shared/goals";
  import { billsOf, earnings, money, savedPercent } from "../../shared/money";
  import { calm, MOODS, store } from "../store.svelte";
  import type { Pane } from "../world/glass";
  import { LOOKS } from "../world/looks";
  import { onStage, pin, pins, stage } from "../world/stage.svelte";
  import type { Sky } from "../world/sky";
  import type { Glow, Place, World } from "../world/world";
  import Flat from "./Flat.svelte";
  import Icon from "./Icon.svelte";
  let { sky, tint, top, onpick }: { sky: Sky; tint: [number, number, number, number]; /** Space kept free for the title or the menu. */ top: number; onpick: (day: string | null) => void } = $props();
  let canvas = $state<HTMLCanvasElement>(), W = $state(0), H = $state(0), VH = $state(innerHeight), awake = $state(false), broken = $state(false), round = $state(0);
  const place = $derived<Place>(store.screen === "Today" ? (stage.close ? "Window" : "Today") : store.screen === "Calendar" ? (stage.close ? "Window" : "Month") : store.screen === "Goals" ? "Goals" : store.screen === "Money" ? ({ savings: "Savings", earnings: "Earnings", payments: "Bills" } as const)[store.moneyView] : store.yearView === "monuments" ? "Monuments" : store.yearView === "shore" ? "Shore" : stage.month ? "Month" : "Year");
  const tone = $derived(sky.tone), flat = $derived(store.prefs.still || broken), look = $derived(LOOKS.find((l) => l.id === store.prefs.look) ?? LOOKS[0]!), year = $derived(yearOf(store.day));
  // While the year plays, the camera walks along with it.
  const facing = $derived(stage.month ?? monthOf(stage.playing ?? store.day));

  // Every glass surface over the picture is handed to the canvas, which bends the city inside it.
  const GLASS = ".glass:not(.dry, .own)";
  const touched = new WeakMap<Element, { x: number; y: number; t: number }>(), seenAt = new WeakMap<Element, { t: number; r: number }>();
  function panes(): Pane[] {
    const c = canvas!.getBoundingClientRect(), now = performance.now(), out: Pane[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(GLASS)) {
      const q = el.getBoundingClientRect(); if (!q.width || q.top - c.top > H || q.bottom < c.top) continue;
      let k = seenAt.get(el); if (!k) seenAt.set(el, (k = { t: now, r: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 }));
      const hit = touched.get(el), age = hit ? (now - hit.t) / 1000 : 9; if (now - k.t < 400 || age < 1) stage.world?.wake();
      out.push({ x: q.left - c.left, y: q.top - c.top, w: q.width, h: q.height, r: Math.min(k.r, q.height / 2), show: calm() ? 1 : Math.min(1, (now - k.t) / 380), tint, touch: hit && age < 1 ? { x: q.left - c.left + hit.x, y: q.top - c.top + hit.y, age } : undefined });
    }
    return out;
  }
  // The 3D part is a file of its own. The planner is usable before it arrives and without it.
  $effect(() => {
    void round; const el = canvas, city = store.prefs.city, still = calm(); if (!el || flat) return; let w: World | undefined, id = 0, seen = true, gone = false; awake = false;
    const lost = () => { if (gone) return; if (round < 2) round++; else broken = true; };
    void import("../world/world").then(({ World }) => {
      if (gone) return; try { w = untrack(() => new World(el, look, city, still)); } catch { broken = true; return; }
      w.panes = panes; w.tracked = pins; w.onready = () => (awake = true); stage.world = w; el.addEventListener("webglcontextlost", lost);
      const loop = (t: number) => { id = requestAnimationFrame(loop); if (w!.failed) { broken = true; return; } w!.frame(t, seen && H > 0); }; id = requestAnimationFrame(loop);
    }, () => { if (!gone) broken = true; });
    const watch = new IntersectionObserver(([e]) => { seen = e!.isIntersecting; w?.wake(); }); watch.observe(el);
    const lean = (e: PointerEvent) => { if (e.pointerType === "mouse" && !still) w?.lean(e.clientX / innerWidth); }, press = (e: PointerEvent) => { const g = (e.target as Element).closest?.(GLASS); if (!g || still) return; const q = g.getBoundingClientRect(); touched.set(g, { x: e.clientX - q.left, y: e.clientY - q.top, t: performance.now() }); w?.wake(); };
    const stir = () => w?.stir(), SIGNS = ["pointermove", "pointerdown", "scroll", "keydown", "visibilitychange"]; for (const k of SIGNS) document.addEventListener(k, stir, { passive: true });
    addEventListener("pointermove", lean, { passive: true }); addEventListener("pointerdown", press, { passive: true });
    return () => { gone = true; cancelAnimationFrame(id); watch.disconnect(); for (const k of SIGNS) document.removeEventListener(k, stir); removeEventListener("pointermove", lean); removeEventListener("pointerdown", press); el.removeEventListener("webglcontextlost", lost); stage.world = null; w?.dispose(); };
  });
  $effect(() => stage.world?.resize(W, H, VH));
  $effect(() => stage.world?.setLook(sky, look));
  $effect(() => stage.world?.setSeason(city ? facing : monthOf(store.today), store.prefs.seasons === "on"));
  $effect(() => { void tint; stage.world?.wake(); });
  let first = true;
  $effect(() => {
    const w = stage.world, { preview, playing, moods } = stage, { book, today, day } = store, y = year; if (!w) { first = true; return; }
    // Part of the day done: some panes glow. All done: the window shines. A day off keeps a quiet light.
    const glow = (d: string): Glow => {
      const mark = d === day && !playing && !preview, panes = Math.min(8, Math.max(1, book.counts(d).due)); if (preview) return { level: 1, panes }; if (d > (playing ?? today)) return { level: 0, panes, mark };
      if (moods) { const m = store.data.notes.find((n) => n.date === d)?.mood ?? -1; return m < 0 ? { level: 0, panes, mark } : { level: 1, panes: 1, color: MOODS[m]!.color, mark }; }
      const s = book.share(d); return s < 1 && book.dayOff(d) ? { level: 0.6, panes: 1, color: "#b9c9d4", mark } : { level: s, panes, mark };
    };
    w.setDays(y, glow, preview ? (d) => dayIndex(d) * 0.004 : first ? (d) => 0.2 + dayIndex(d) * 0.003 : undefined); first = false;
  });
  let pg = $derived(store.goal ? progress(store.data.steps, store.goal.id) : null), pct = $derived(store.savings ? savedPercent(store.savings, store.savedIn(store.savings.id)) : 0), month = $derived(monthKey(store.day <= store.today ? store.day : store.today));
  let income = $derived(earnings(store.data.txns, store.currency, month)), built = $derived(store.goals.filter((g) => progress(store.data.steps, g.id).complete)), due = $derived(billsOf(store.data.bills, store.currency, month, store.today).rows);
  $effect(() => stage.world?.setGoal(store.goal?.form ?? "tower", pg?.done ?? 0, pg?.total ?? 0));
  $effect(() => stage.world?.setSaved(pct / 100));
  $effect(() => stage.world?.setEarnings(income.map((e) => e.amount)));
  $effect(() => stage.world?.setBills(due.map((r) => r.paid)));
  $effect(() => stage.world?.setNeighbours(store.data.neighbours.map((n) => n.light)));
  $effect(() => void stage.world?.setMonuments(built.map((g) => g.form)));
  $effect(() => {
    const w = stage.world, m = facing, d = store.day; if (!w || !W || !H) return; const bottom = place === "Year" || place === "Shore" || place === "Monuments" ? 40 : 14, over = place === "Earnings" || place === "Savings" ? 26 : 0;
    w.look(place, { x: 0, y: top + over, w: W, h: Math.max(80, H - top - over - bottom) }, m, d);
  });
  $effect(() => { void store.screen; return () => { stage.close = false; }; });
  $effect(() => { void place; stage.hold(); untrack(() => stage.set(0)); });
  const letters = $derived(store.data.letters.filter((l) => !l.read && yearOf(l.opensOn) === year)), city = $derived(place === "Today" || place === "Window" || place === "Month" || place === "Year");
  const short = (n: number) => (n >= 100_000_000 ? `${Math.round(n / 100_000_000)}M` : n >= 1_000_000 ? `${Math.round(n / 100_000)}K` : n >= 100_000 ? `${(n / 100_000).toFixed(1)}K` : String(Math.round(n / 100)));
  function tap(x: number, y: number) { if (city) onpick(stage.world?.pick(year, x, y) ?? null); }
</script>
<svelte:window onresize={() => (VH = innerHeight)} />
<div class="scene" aria-hidden="true" bind:clientWidth={W} bind:clientHeight={H} style:background={tone > 0.75 ? "linear-gradient(#101419, #3d4348)" : tone > 0.25 ? "linear-gradient(#5a656e, #e8d5c0)" : "linear-gradient(#98a8b3, #eeebe5)"}>
  {#if flat}<Flat {place} {top} />{:else}
    {#key `${store.prefs.city}${calm()}${round}`}<canvas bind:this={canvas} class:awake></canvas>{/key}
    {#if awake}
      {#if place === "Today" || store.screen === "Calendar"}<span class="pin" use:pin={(w) => w.point("day", store.day)}><b class="tag day">{nearDate(store.day, store.today)}</b></span>{/if}
      {#if place === "Year"}{#each MONTHS as m, i (m)}<span class="pin" use:pin={(w) => w.point("month", i + 1)}><b class="tag">{m.slice(0, 3)}</b></span>{/each}{#each letters as l (l.id)}<span class="pin" use:pin={(w) => w.point("day", l.opensOn)}><b class="tag mail"><Icon name="mail" size={13} /></b></span>{/each}{/if}
      {#if place === "Goals" && pg?.total}<span class="pin" use:pin={(w) => w.point("floor", pg!.done / pg!.total)}><b class="tag side">{pg.percent}%</b></span>{/if}
      {#if place === "Savings" && store.savings}<span class="pin" use:pin={(w) => w.point("save", pct / 100)}><b class="tag side">{pct}%</b></span>{/if}
      {#if place === "Earnings"}{#each income as e, i (e.key)}<span class="pin" use:pin={(w) => w.point("earn", i)}><b class="tag up">{MONTHS[+e.key.slice(5) - 1]!.slice(0, 3)}{#if e.amount}<small>{money(0, store.currency)[0]}{short(e.amount)}</small>{/if}</b></span>{/each}{/if}
      {#if place === "Shore"}{#each store.data.neighbours.slice(0, 6) as n, i (n.id)}<span class="pin" use:pin={(w) => w.point("house", i)}><b class="tag">{n.name}</b></span>{/each}{/if}
      {#if place === "Monuments"}{#each built as g, i (g.id)}<span class="pin" use:pin={(w) => w.point("plot", i)}><b class="tag">{g.title}</b></span>{/each}{/if}
    {/if}
  {/if}
  <div class="haze" style:height="{top + 44}px" style:--haze={tone > 0.75 ? "16 20 25" : tone > 0.25 ? "74 82 90" : "206 213 216"}></div>
</div>
<div class="touch" aria-hidden="true" use:onStage={tap}></div>
<style>
  /* City haze behind the title, so it stays readable when a tower stands there. */
  .haze { position: absolute; inset: 0 0 auto; pointer-events: none; background: linear-gradient(rgb(var(--haze) / .78), rgb(var(--haze) / .62) 45%, rgb(var(--haze) / 0)); } @media (min-width: 1000px) { .haze { display: none; } }
  @media (max-width: 360px) { .up { padding: 2px 5px; font-size: 11px; } .up small { display: none; } }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; transition: opacity .7s; } .awake { opacity: 1; }
  .day { left: 0; top: -30px; } .side { transform: translate(14px, -50%); } .up { transform: translate(-50%, -100%); display: grid; justify-items: center; line-height: 16px; padding: 3px 7px; } .up small { font-weight: 500; color: var(--text2); } .mail { padding: 3px; line-height: 0; }
</style>
