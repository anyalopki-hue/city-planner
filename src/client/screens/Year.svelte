<script lang="ts">
  import { addDays, daysInMonth, daysInYear, daysOfMonth, longDate, makeDay, MONTHS, monthKey, monthOf, nearDate, WEEKDAYS, yearOf } from "../../shared/dates";
  import { finishedOn, progress } from "../../shared/goals";
  import { calm, MOODS, store } from "../store.svelte";
  import { ui } from "../ui.svelte";
  import { stage } from "../world/stage.svelte";
  import Facade from "../ui/Facade.svelte";
  import Head from "../ui/Head.svelte";
  import Icon from "../ui/Icon.svelte";
  import Lamp from "../ui/Lamp.svelte";
  import Seg from "../ui/Seg.svelte";
  let year = $derived(store.year), now = $derived(yearOf(store.today)), last = $derived(year === now ? store.today : year < now ? makeDay(year, 12, 31) : makeDay(year, 1, 1)), end = $derived(stage.playing ?? last), book = $derived(store.book), timer = 0;
  let old = $derived(Math.min(now, ...store.data.habits.map((h) => yearOf(h.createdOn))));
  const to = (y: number) => { stop(); stage.month = null; store.day = y === now ? store.today : makeDay(y, 12, 31); };
  function stop() { clearInterval(timer); stage.playing = null; }
  /** Replays the year from January 1, about nine seconds for a full one. With less motion it goes month by month. */
  function play() {
    if (stage.playing) return stop(); stage.preview = stage.moods = false; stage.month = null; scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); const first = makeDay(year, 1, 1), from = performance.now(), ms = calm() ? 900 : 60; stage.playing = first;
    timer = window.setInterval(() => { const k = Math.floor((performance.now() - from) / ms), d = calm() ? addDays(makeDay(year, Math.min(12, k + 1), 1), daysInMonth(year, Math.min(12, k + 1)) - 1) : addDays(first, k * 2.4 | 0); if (d < last) stage.playing = d; else { stage.playing = last; clearInterval(timer); stage.world?.celebrate(); timer = window.setTimeout(stop, 2200); } }, ms);
  }
  $effect(() => () => { stop(); stage.moods = stage.preview = false; stage.month = null; });
  let months = $derived(MONTHS.map((name, i) => ({ name, lit: book.litInMonth(year, i + 1, end), all: daysInMonth(year, i + 1) }))), lit = $derived(months.reduce((n, m) => n + m.lit, 0)), best = $derived(book.brightest(year, last)), wd = $derived(book.bestWeekday(year, last)), backs = $derived(book.comebacks(year, last)), m = $derived(stage.month), v = $derived(store.yearView);
  let habits = $derived(book.habits.map((h) => ({ h, r: book.rate(h, makeDay(year, 1, 1), last, store.today) })).filter((x) => x.r));
  let title = $derived(v === "monuments" ? "Monuments" : v === "shore" ? "Neighbours" : stage.playing ? MONTHS[monthOf(end) - 1]! : m ? MONTHS[m - 1]! : String(year));
  let built = $derived(store.goals.filter((g) => progress(store.data.steps, g.id).complete)), going = $derived(store.goals.filter((g) => !progress(store.data.steps, g.id).complete));
  let sub = $derived(v === "monuments" ? (built.length ? `${built.length} finished ${built.length === 1 ? "goal" : "goals"}` : "None yet") : v === "shore" ? "People who shared their light" : stage.preview ? "How a full year would look" : m ? `${months[m - 1]!.lit} of ${months[m - 1]!.all} windows lit` : `${lit} of ${daysInYear(year)} windows lit`);
  let count = $derived.by(() => { let part = 0, rest = 0; for (let k = 1; k <= 12; k++) for (const d of daysOfMonth(monthKey(makeDay(year, k, 1)))) if (d <= end) { const s = book.state(d); if (s === "part") part++; else if (s === "rest") rest++; } return { part, rest, ahead: Math.max(0, daysInYear(year) - (year > now ? 0 : Math.round((Date.parse(end) - Date.parse(makeDay(year, 1, 1))) / 864e5) + 1)) }; });
</script>
<div class="page">
  <Head {title} {sub}>{#if m && v === "city"}<button class="link whole" onclick={() => (stage.month = null)}>Whole city</button>{/if}</Head>
  <Seg full label="Place" options={[["city", "City"], ["monuments", "Monuments"], ["shore", "Neighbours"]]} value={v} onpick={(x: typeof v) => { stop(); stage.preview = stage.moods = false; stage.month = null; store.yearView = x; }} />
  {#if v === "city"}
    <div class="acts"><button class="btn main" disabled={!lit && !stage.playing} onclick={play}><Icon name={stage.playing ? "stop" : "play"} size={18} />{stage.playing ? "Stop" : "Play my year"}</button><button class="btn" aria-pressed={stage.moods} onclick={() => { stop(); stage.preview = false; stage.moods = !stage.moods; }}>Colour by mood</button><button class="btn" aria-pressed={stage.preview} onclick={() => { stop(); stage.moods = false; stage.preview = !stage.preview; }}>See it all lit</button>
      {#if old < now || year !== now}<span class="tools"><button class="icon" aria-label="Previous year" disabled={year <= old} onclick={() => to(year - 1)}><Icon name="left" /></button><b class="num">{year}</b><button class="icon" aria-label="Next year" disabled={year >= now} onclick={() => to(year + 1)}><Icon name="right" /></button></span>{/if}</div>
    <ul class="legend mid dim">{#if stage.moods}{#each MOODS as x (x.name)}<li><i style:background={x.color}></i>{x.name}</li>{/each}<li><i class="no"></i>No mood noted</li>{:else}<li><i class="full"></i>{lit} lit</li><li><i class="part"></i>{count.part} partly</li><li><i class="rest"></i>{count.rest} off</li>{#if count.ahead}<li><i class="no"></i>{count.ahead} ahead</li>{/if}{/if}</ul>
    <div class="months slab">{#each months as x, i (x.name)}<button aria-pressed={m === i + 1} aria-label="{x.name}: {x.lit} of {x.all} windows lit" onclick={() => { stop(); stage.month = m === i + 1 ? null : i + 1; scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" }); }}><span class="front"><Facade {year} month={i + 1} /></span><b>{x.name.slice(0, 3)}</b><small class="dim num">{x.lit}</small></button>{/each}</div>
    {#if m}<section><h2>{MONTHS[m - 1]}</h2><div class="days">{#each daysOfMonth(monthKey(makeDay(year, m, 1))) as d (d)}{@const s = book.state(d)}<button aria-label={longDate(d)} class:far={d > store.today} onclick={() => ui.show({ kind: "day", day: d })}><small class="num">{+d.slice(8)}</small><Lamp on={s === "lit"} part={s === "part" ? book.share(d) : 0} size={22} tick={false} /></button>{/each}</div></section>{/if}
    <div class="cols"><section><h2>What the year shows</h2>{#if lit}<dl class="slab"><div><dt>Brightest month</dt><dd>{best ? `${MONTHS[best.month - 1]}, ${best.lit} lit` : "–"}</dd></div><div><dt>Brightest weekday</dt><dd>{wd === null ? "–" : WEEKDAYS[wd]}</dd></div><div><dt>Came back after a dark day</dt><dd class="num">{backs} {backs === 1 ? "time" : "times"}</dd></div></dl>{:else}<p class="dim">Once the first window is lit, this shows your brightest month and weekday.</p>{/if}</section>
      {#if habits.length}<section><h2>Habits</h2><ul class="slab">{#each habits as { h, r } (h.id)}{@const p = Math.round((r!.done / r!.due) * 100)}<li class="hab"><span>{h.name}</span><b class="num">{p}%</b><span class="bar"><i style:width="{p}%"></i></span></li>{/each}</ul><p class="dim mid">Share of planned days, weeks or months that were done. Days off are left out.</p></section>{/if}</div>
  {:else if v === "monuments"}
    <p>Each finished goal stays in your city as the building it became.</p>
    {#if built.length}<ul class="group">{#each built as g (g.id)}<li><button class="row" onclick={() => { store.goalId = g.id; store.go("Goals"); }}><b class="grow">{g.title}</b><span class="dim">{nearDate(finishedOn(store.data.steps, g.id)!, store.today)}</span></button></li>{/each}</ul>{/if}
    {#if going.length}<section><h3>Still being built</h3><ul class="group">{#each going as g (g.id)}{@const p = progress(store.data.steps, g.id)}<li><button class="row" onclick={() => { store.goalId = g.id; store.go("Goals"); }}><b class="grow">{g.title}</b><span class="dim num">{p.percent}%</span></button></li>{/each}</ul></section>{:else if !built.length}<button class="btn main" onclick={() => { store.go("Goals"); ui.show({ kind: "goal", goal: null }); }}>Set a goal</button>{/if}
  {:else}
    <p>Swap a short code with someone close and see how bright each other’s day was. The code holds a name, a date and one brightness. No habits, tasks or money.</p>
    {#if store.data.neighbours.length}<ul class="group">{#each store.data.neighbours as n (n.id)}<li><div class="row"><Lamp on={n.light >= 1} part={n.light} tick={false} /><span class="grow two2"><b>{n.name}</b><small class="dim">{n.light >= 1 ? "All lit" : n.light ? "Partly lit" : "Dark"}, {nearDate(n.date, store.today)}</small></span><button class="icon dim" aria-label="Remove {n.name}" onclick={() => store.act((d) => { d.neighbours = d.neighbours.filter((x) => x.id !== n.id); }, `${n.name} removed`)}><Icon name="trash" size={19} /></button></div></li>{/each}</ul>{/if}
    <button class="btn main" onclick={() => ui.show({ kind: "neighbour" })}>Swap light codes</button>
  {/if}
</div>
<style>
  .whole { color: var(--sky-ink); text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 1px; } .acts { display: flex; flex-wrap: wrap; gap: 8px; } .acts .btn { flex: 1; } .acts .main { flex: 1 0 100%; } .legend { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: -16px 0; } .legend li { display: flex; align-items: center; gap: 7px; } .legend i { width: 11px; height: 14px; border-radius: 2.5px; } .full { background: var(--accent); } .part { background: color-mix(in srgb, var(--accent) 42%, var(--fill)); } .rest { background: #9fb6c4; } .no { box-shadow: inset 0 0 0 1.5px var(--off); }
  .months { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px 8px; } .months button { display: grid; grid-template-columns: 1fr auto; gap: 4px; align-items: baseline; padding: 6px; border-radius: 12px; } .months [aria-pressed="true"] { background: var(--fill); } .front { grid-column: 1 / -1; height: 132px; } .months b { font-size: 15px; font-weight: 550; }
  .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; } .days button { display: grid; justify-items: center; gap: 4px; padding: 6px 0; } .far { opacity: .45; } .cols { display: grid; gap: 32px; } dl div { display: flex; justify-content: space-between; gap: 16px; padding: 11px 0; } dl div + div { border-top: .5px solid var(--line); } dt { color: var(--text2); } dd { font-weight: 550; text-align: right; } .hab { display: grid; grid-template-columns: 1fr auto; gap: 6px 12px; padding: 8px 0; } .hab b { font-weight: 550; } .hab .bar { grid-column: 1 / -1; } .two2 { display: grid; }
  @media (min-width: 1000px) { .whole { color: var(--accent-ink); text-decoration: none; } .acts .btn, .acts .main { flex: none; } .acts .tools { margin-left: auto; } .page > :global(.seg) { justify-self: start; width: 380px; } .months { grid-template-columns: repeat(12, 1fr); } .front { display: none; } .months button { padding: 10px; } .days { grid-template-columns: repeat(16, 1fr); } .cols { grid-template-columns: 1fr 1fr; gap: 64px; } .page p { max-width: 64ch; } .page > .group { max-width: 720px; } .page > .btn { justify-self: start; } }
  @media (min-width: 600px) and (max-width: 999px) { .months { grid-template-columns: repeat(6, 1fr); } }
</style>
