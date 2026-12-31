<script lang="ts">
  import { addDays, dayOf, longDate, WEEKDAYS, weekday, weekOf, yearOf, daysBetween } from "../../shared/dates";
  import { eventsOn } from "../../shared/events";
  import { fitTasks, toMin, toTime } from "../../shared/fit";
  import type { OffKind, Task } from "../../shared/types";
  import { colorOf } from "../../shared/colors";
  import { hold } from "../hold";
  import { blockMenu, counters, eventMenu, taskMenu } from "../menus";
  import { store, uid } from "../store.svelte";
  import { submit, ui } from "../ui.svelte";
  import Head from "../ui/Head.svelte";
  import Icon from "../ui/Icon.svelte";
  import Lamp from "../ui/Lamp.svelte";
  import Mood from "../ui/Mood.svelte";
  import Row from "../ui/Row.svelte";
  import Tally from "../ui/Tally.svelte";

  let day = $derived(store.day), book = $derived(store.book), c = $derived(store.progress), off = $derived(book.dayOff(day)), later = $derived(day > store.today), now = $derived(day === store.today);
  const OFF = { rest: "Rest day", sick: "Sick day", holiday: "Holiday" } as const;
  let groups = $derived([["Daily", book.on(day)], ["This week", book.weekly(day)], ["This month", book.monthly(day)]] as const);
  let any = $derived(store.data.habits.some((h) => !h.archivedOn));
  let sub = $derived(!any ? "No habits yet" : book.state(day) === "lit" ? "The window is lit" : off ? `${OFF[off]}. Nothing is missed` : !c.due ? "No daily habits planned" : later ? `${c.due} ${c.due === 1 ? "habit" : "habits"} planned` : `${c.done} of ${c.due} done`);
  let title = $derived(`${WEEKDAYS[weekday(day)]!.slice(0, 3)}, ${longDate(day).replace(/^(\w{3})\w*/, "$1")}${yearOf(day) === yearOf(store.today) ? "" : `, ${yearOf(day)}`}`);
  let week = $derived(weekOf(day)), swipe = 0;

  let tasks = $derived(store.data.tasks.filter((t) => t.date === day).sort((a, b) => a.sort - b.sort)), events = $derived(eventsOn(store.data.events, day)), text = $state("");
  let missed = $derived(now ? store.data.tasks.filter((t) => !t.done && t.date < day && daysBetween(t.date, day) <= 14) : []);
  function add() { const title = text.trim(); if (!title) return; const sort = Math.max(-1, ...tasks.map((t) => t.sort)) + 1; store.act((d) => void d.tasks.push({ id: uid(), date: day, sort, title, done: false, minutes: 30, at: null })); text = ""; }
  const flip = (t: Task) => store.act((d) => { const x = d.tasks.find((y) => y.id === t.id); if (x) x.done = !x.done; }, t.done ? "Task reopened" : "Task done");
  function bring() { const ids = new Set(missed.map((t) => t.id)); let sort = Math.max(-1, ...tasks.map((t) => t.sort)); store.act((d) => { for (const t of d.tasks) if (ids.has(t.id)) { t.date = day; t.sort = ++sort; t.at = null; } }, `${ids.size} ${ids.size === 1 ? "task" : "tasks"} moved to today`); }
  let open = $derived(tasks.filter((t) => !t.done && !t.at));
  function fit() {
    const { dayFrom, dayTo } = store.data.settings, from = now ? Math.max(toMin(dayFrom), toMin(store.clock)) : toMin(dayFrom), busy = [...events.map((e) => ({ start: toMin(e.time), minutes: e.minutes })), ...tasks.filter((t) => t.at).map((t) => ({ start: toMin(t.at!), minutes: t.minutes }))];
    const r = fitTasks(open.map((t) => ({ id: t.id, minutes: t.minutes })), busy, from, toMin(dayTo)); if (!r.placed.length) return store.say(`No free time is left before ${dayTo}.`);
    store.act((d) => { for (const p of r.placed) { const t = d.tasks.find((x) => x.id === p.id); if (t) t.at = toTime(p.start); } }, r.left.length ? `${r.placed.length} placed, ${r.left.length} did not fit` : "Every task has a time");
  }
  let plan = $derived([...events.map((e) => ({ id: e.id, at: e.time, minutes: e.minutes, title: e.title, event: e, task: null })), ...tasks.filter((t) => t.at).map((t) => ({ id: t.id, at: t.at!, minutes: t.minutes, title: t.title, event: null, task: t }))].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)));
  const ends = (at: string, m: number) => toTime((toMin(at) + m) % 1440);

  let tallies = $derived(counters()), blocks = $derived(store.data.settings.blocks.filter((b) => !store.data.settings.hidden.includes(b))), fine = matchMedia("(pointer: fine)").matches;
  const lamp = (d: string) => book.state(d);
</script>
<div class="page">
  <Head {title} {sub} />
  <div class="week slab" role="group" aria-label="Week" ontouchstart={(e) => (swipe = e.touches[0]!.clientX)} ontouchend={(e) => { const dx = e.changedTouches[0]!.clientX - swipe; if (Math.abs(dx) > 56) store.day = addDays(day, dx < 0 ? 7 : -7); }}>
    <button class="icon" aria-label="Previous week" onclick={() => (store.day = addDays(day, -7))}><Icon name="left" size={20} /></button>
    {#each week as d, i (i)}{@const s = lamp(d)}<button class="d" class:sel={d === day} aria-pressed={d === day} aria-label="{WEEKDAYS[i]}, {longDate(d)}{s === 'lit' ? ', lit' : ''}" onclick={() => (store.day = d)}><small>{WEEKDAYS[i]!.slice(0, 1)}</small><span class:rest={s === "rest"} class:far={d > store.today}><Lamp on={s === "lit"} part={s === "part" ? book.share(d) : 0} size={24} tick={false} /></span><b class="num" class:now={d === store.today}>{dayOf(d)}</b></button>{/each}
    <button class="icon" aria-label="Next week" onclick={() => (store.day = addDays(day, 7))}><Icon name="right" size={20} /></button>
  </div>
  {#if !now}<button class="link back" onclick={() => (store.day = store.today)}>Back to today</button>{/if}
  {#if now}{#each store.arrived as l (l.id)}<button class="row letter" onclick={() => ui.show({ kind: "letter", letter: l })}><Icon name="mail" /><span class="grow"><b>A letter from you</b><small class="dim">Written {longDate(l.writtenOn)}, {yearOf(l.writtenOn)}</small></span><Icon name="right" size={18} /></button>{/each}{/if}

  {#if any && !store.knows("hold")}<div class="hint"><span>{fine ? "Right-click" : "Press and hold"} a habit, task or event to edit, move, skip or delete it.</span><button class="link" onclick={() => store.learn("hold")}>Got it</button></div>{/if}
  {#each blocks as b (b)}
  {#if b === "habits"}
  <section>
    <div class="head" use:hold={blockMenu("habits")}><h2>Habits</h2>{#if any}<button class="link" onclick={() => ui.show({ kind: "habits" })}>Edit</button>{/if}</div>
    {#if !any}<p class="dim">A habit is something you want to do again and again. When all daily habits of a day are done, that day’s window lights up.</p><button class="btn main" onclick={() => ui.show({ kind: "habit", id: null })}>Add a habit</button>
    {:else}{#each groups as [name, list] (name)}{#if list.length}<h3>{name}</h3><ul class="group">{#each list as h (h.id)}<li><Row habit={h} {day} /></li>{/each}</ul>{/if}{/each}
      {#if !groups.some(([, l]) => l.length)}<p class="dim">{store.data.habits.every((h) => day < h.createdOn) ? "This day is from before your first habit." : "Nothing is planned for this day."}</p>{/if}{/if}
  </section>
  {:else if b === "tasks"}
  <section>
    <div class="head" use:hold={blockMenu("tasks")}><h2>Tasks</h2>{#if open.length && day >= store.today}<button class="link" onclick={fit}>Find time</button>{/if}</div>
    {#if missed.length}<div class="late-row"><span>{missed.length} unfinished from earlier days</span><button class="link" onclick={bring}>Move to today</button></div>{/if}
    <ul class="group">
      {#each tasks as t (t.id)}<li><div class="row task" class:done={t.done} use:hold={taskMenu(t)}><button class="tick" role="checkbox" aria-checked={t.done} aria-label={t.title} onclick={() => flip(t)}><i class:on={t.done}>{#if t.done}<Icon name="check" size={15} />{/if}</i></button><button class="grow open" onclick={() => ui.show({ kind: "task", id: t.id })}><b>{t.title}</b><small class="dim num">{t.at ? `${t.at} · ` : ""}{t.minutes} min</small></button></div></li>{/each}
      <li><form class="row add" onsubmit={submit(add)}><Icon name="plus" size={20} /><input class="bare" bind:value={text} placeholder="New task" aria-label="New task" enterkeyhint="done" maxlength="120" />{#if text.trim()}<button class="link">Add</button>{/if}</form></li>
    </ul>
  </section>
  {:else if b === "schedule"}
  <section>
    <div class="head" use:hold={blockMenu("schedule")}><h2>Schedule</h2><button class="link" onclick={() => ui.show({ kind: "event", event: null, day })}>Add event</button></div>
    {#if plan.length}<ul class="plan slab">{#each plan as p (p.id)}<li><button use:hold={p.event ? eventMenu(p.event, day, () => ({ x: innerWidth / 2, y: innerHeight / 2 })) : taskMenu(p.task!)} class:past={now && ends(p.at, p.minutes) < store.clock && toMin(p.at) + p.minutes < 1440} onclick={() => ui.show(p.event ? { kind: "event", event: p.event, day } : { kind: "task", id: p.id })}><time class="num">{p.at}</time><i class:task={!p.event} style:background={p.event ? colorOf(p.event) : null}></i><span><b>{p.title}</b><small class="dim num">until {ends(p.at, p.minutes)}{p.event?.repeat ? `, every ${p.event.repeat}` : ""}</small></span></button></li>{/each}</ul>{:else}<p class="dim">No events, the day is open.</p>{/if}
  </section>
  {:else if b === "counters"}
  <section>
    <div class="head" use:hold={blockMenu("counters")}><h2>Counters</h2><button class="link" onclick={() => ui.show({ kind: "counter", id: null })}>Add counter</button></div>
    {#if tallies.length}<ul class="group">{#each tallies as c (c.id)}<li><Tally counter={c} {day} /></li>{/each}</ul>{:else}<p class="dim">Count water, coffee, steps, sleep or anything else.</p>{/if}
  </section>
  {:else if b === "mood"}
  {#if !later}<section><h2 use:hold={blockMenu("mood")}>{now ? "How was your day?" : "How was this day?"}</h2><Mood {day} /></section>{/if}
  {:else}
  <section>
    <h2 use:hold={blockMenu("off")}>Day off</h2><p class="dim mid">A day off never counts as missed.</p>
    <div class="moods" role="group" aria-label="Day off">{#each Object.entries(OFF) as [k, name] (k)}<button class="btn" aria-pressed={off === k} onclick={() => store.setOff(day, off === k ? "" : (k as OffKind))}>{name}</button>{/each}</div>
  </section>
  {/if}
  {/each}
  <button class="btn" onclick={() => ui.show({ kind: "arrange" })}>Arrange this screen</button>
</div>
<style>
  .week { display: grid; grid-template-columns: repeat(7, 1fr); margin: -4px -6px; touch-action: pan-y; } .week .icon { display: none; } .d { display: grid; justify-items: center; gap: 6px; padding: 8px 0 7px; border-radius: 14px; transition: background .25s; } .d small { color: var(--text2); } .d b { font-size: 15px; font-weight: 500; line-height: 1.2; } .d .now { font-weight: 750; color: var(--accent-ink); } .sel { background: var(--fill); } .far { opacity: .45; } .rest :global(i) { background: color-mix(in srgb, #9fb6c4 60%, transparent); box-shadow: none; }
  .back { margin: -24px 0; justify-self: start; } .letter { background: var(--raise); border-radius: 18px; color: var(--accent-ink); } .letter .grow { display: grid; color: var(--text); }
  section h3 { margin: 6px 0 -2px; } .late-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; font-size: 15px; color: var(--text2); }
  .task { padding: 0 16px 0 0; gap: 0; } .tick { width: 56px; height: 56px; display: grid; place-items: center; flex: none; } .tick i { width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--text2) 62%, transparent); transition: background .25s; } .tick .on { background: var(--text2); color: var(--raise); box-shadow: none; } .open { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; min-height: 56px; padding: 16px 0; } .open small { flex: none; } .done b { color: var(--text2); text-decoration: line-through; text-decoration-thickness: 1px; }
  .add { color: var(--text2); padding: 6px 16px 6px 18px; } .add input { flex: 1; color: var(--text); }
  .plan button { display: grid; grid-template-columns: 52px 3px 1fr; gap: 14px; width: 100%; padding: 6px 0; min-height: 56px; align-items: stretch; } .plan time { color: var(--text2); padding-top: 2px; font-size: 15px; } .plan i { border-radius: 2px; background: var(--text); } .plan .task { background: var(--off); } .plan span { display: grid; align-content: center; } .plan b { font-weight: 550; } .past { opacity: .5; }
  .moods { display: flex; gap: 6px; } .moods .btn { flex: 1 1 auto; padding: 0 4px; font-size: 15px; }
  @media (min-width: 1000px) { .week { grid-template-columns: 36px repeat(7, 1fr) 36px; align-items: center; margin: 0 -10px; } .week .icon { display: grid; width: 36px; } }
</style>
