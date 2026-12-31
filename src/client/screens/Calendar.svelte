<script lang="ts">
  import { addDays, dayOf, daysOfMonth, longDate, MONTHS, monthKey, monthOf, nearDate, shiftMonth, shortDate, WEEKDAYS, weekday, weekOf, yearOf, mondayOf, makeDay, daysInMonth } from "../../shared/dates";
  import { eventsOn } from "../../shared/events";
  import { toMin, toTime } from "../../shared/fit";
  import { billsOf, money } from "../../shared/money";
  import { fly } from "svelte/transition";
  import { colorOf } from "../../shared/colors";
  import { hold, hush, lifted } from "../hold";
  import { eventMenu, moveTask, shiftEvent, taskMenu } from "../menus";
  import { calm, store } from "../store.svelte";
  import { stage } from "../world/stage.svelte";
  import { ui } from "../ui.svelte";
  import Head from "../ui/Head.svelte";
  import Icon from "../ui/Icon.svelte";
  import Lamp from "../ui/Lamp.svelte";
  import Row from "../ui/Row.svelte";
  import Seg from "../ui/Seg.svelte";
  type View = "month" | "week" | "day";
  let way = $state(0), view = $state<View>("month"), day = $derived(store.day), key = $derived(monthKey(day)), first = $derived(mondayOf(key + "-01")), book = $derived(store.book);
  let grid = $derived(Array.from({ length: Math.ceil((weekday(key + "-01") + daysOfMonth(key).length) / 7) * 7 }, (_, i) => addDays(first, i))), span = $derived(view === "week" ? weekOf(day) : [day]);
  let title = $derived(view === "day" ? `${longDate(day)}` : `${MONTHS[monthOf(day) - 1]}`), sub = $derived(view === "month" && stage.close ? `${WEEKDAYS[weekday(day)]!.slice(0, 3)} ${dayOf(day)}, ${says(day)}` : view === "day" ? `${WEEKDAYS[weekday(day)]}, ${yearOf(day)}` : view === "week" ? `${shortDate(span[0]!)} to ${shortDate(span[6]!)}, ${yearOf(day)}` : String(yearOf(day)));
  function step(by: number) { way = by; stage.close = false; if (view === "month") { const k = shiftMonth(key, by); store.day = k === monthKey(store.today) ? store.today : makeDay(+k.slice(0, 4), +k.slice(5), Math.min(dayOf(day), daysInMonth(+k.slice(0, 4), +k.slice(5)))); } else store.day = addDays(day, by * (view === "week" ? 7 : 1)); }
  const info = (d: string) => ({ events: eventsOn(store.data.events, d), tasks: store.data.tasks.filter((t) => t.date === d), letters: store.data.letters.filter((l) => l.opensOn === d), state: book.state(d) });
  let it = $derived(info(day)), due = $derived([...book.on(day), ...book.weekly(day).filter((h) => book.isDone(h, day)), ...book.monthly(day).filter((h) => book.isDone(h, day))]), pays = $derived(store.data.bills.length ? (["USD", "GEL", "RUB"] as const).flatMap((c) => billsOf(store.data.bills, c, key, store.today).rows).filter((r) => r.date === day) : []), note = $derived(store.data.notes.find((n) => n.date === day));
  const fine = matchMedia("(pointer: fine)").matches;
  // Hours: the day opens where it is lived, not at midnight.
  const HOUR = 52; let board = $state<HTMLElement>(), start = $derived(Math.max(0, Math.min(8, ...span.flatMap((d) => blocks(d).map((b) => Math.floor(b.from / 60)))) - 1));
  interface Block { id: string; title: string; from: number; to: number; event: boolean; col: number; cols: number; done: boolean }
  function blocks(d: string): Block[] {
    const list: Block[] = [...eventsOn(store.data.events, d).map((e) => ({ id: e.id, title: e.title, from: toMin(e.time), to: Math.min(1440, toMin(e.time) + e.minutes), event: true, col: 0, cols: 1, done: false })), ...store.data.tasks.filter((t) => t.date === d && t.at).map((t) => ({ id: t.id, title: t.title, from: toMin(t.at!), to: Math.min(1440, toMin(t.at!) + t.minutes), event: false, col: 0, cols: 1, done: t.done }))].sort((a, b) => a.from - b.from || b.to - a.to);
    // Events at the same time stand side by side.
    let run: Block[] = [], end = -1; const close = () => { const n = Math.max(1, ...run.map((b) => b.col + 1)); for (const b of run) b.cols = n; run = []; };
    for (const b of list) { if (b.from >= end) close(); const busy = new Set(run.filter((x) => x.to > b.from).map((x) => x.col)); while (busy.has(b.col)) b.col++; run.push(b); end = Math.max(run.length > 1 ? end : 0, b.to); } close(); return list;
  }
  const open = (b: Block, d: string) => ui.show(b.event ? { kind: "event", event: store.data.events.find((e) => e.id === b.id)!, day: d } : { kind: "task", id: b.id });
  function place(e: MouseEvent, d: string) { if (e.target !== e.currentTarget) return; const y = e.clientY - (e.currentTarget as HTMLElement).getBoundingClientRect().top, m = Math.min(1410, Math.max(0, start * 60 + Math.floor((y / HOUR) * 2) * 30)); ui.show({ kind: "event", event: null, day: d, time: toTime(m) }); }
  let now = $derived(toMin(store.clock)), swipe = $state<{ x: number; y: number; dx: number; on: boolean } | null>(null);
  function says(d: string) { const c = book.counts(d); return d > store.today ? "still ahead" : { lit: "all done", part: `${c.done} of ${c.due} done`, unlit: "nothing done", rest: "day off", none: "nothing planned" }[book.state(d)]; }
  /** Choosing a day flies the camera to its window. */
  function choose(d: string) { stage.close = true; way = d < key ? -1 : 1; store.day = d; }
  // What stands in a cell: events in their colours, then open tasks as outlines.
  interface Strip { id: string; title: string; time: string; color: string; task: boolean }
  const strips = (d: string): Strip[] => [...eventsOn(store.data.events, d).map((e) => ({ id: e.id, title: e.title, time: e.time, color: colorOf(e), task: false })), ...store.data.tasks.filter((t) => t.date === d && !t.done).sort((a, b) => a.sort - b.sort).map((t) => ({ id: t.id, title: t.title, time: t.at ?? "", color: "", task: true }))];

  // Moving things: a strip is picked up by a mouse at once, by a finger after a short hold. A hold on an empty day makes an event there.
  interface Load { id: string; from: string; title: string; color: string; task: boolean; w: number; dy: number }
  let load = $state<(Load & { x: number; y: number; over: string; at: string }) | null>(null), area = $state<HTMLElement>(), timer = 0, first0 = { x: 0, y: 0 }, armed: Load | null = null;
  const find = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-day]") ?? null;
  function aim(x: number, y: number) { if (!load) return; const cell = find(x, y); load.x = x; load.y = y; load.over = cell?.dataset.day ?? ""; load.at = ""; if (cell && view !== "month") { const m = start * 60 + ((y - load.dy - cell.getBoundingClientRect().top) / HOUR) * 60; load.at = toTime(Math.max(0, Math.min(1425, Math.round(m / 15) * 15))); } }
  const lift = (x: number, y: number) => { if (!armed) return; clearTimeout(timer); load = { ...armed, x, y, over: armed.from, at: "" }; navigator.vibrate?.(8); swipe = null; aim(x, y); };
  function grab(e: PointerEvent) {
    if (e.button || load) return; const t = e.target as HTMLElement, item = t.closest<HTMLElement>("[data-item]"), cell = t.closest<HTMLElement>("[data-day]"); if (!cell) return; first0 = { x: e.clientX, y: e.clientY }; clearTimeout(timer); armed = null;
    if (item) { const r = item.getBoundingClientRect(), id = item.dataset.item!, task = item.dataset.kind === "task", src = task ? store.data.tasks.find((x) => x.id === id) : store.data.events.find((x) => x.id === id); if (!src) return; armed = { id, from: cell.dataset.day!, title: src.title, color: task ? "" : colorOf(src as { title: string }), task, w: Math.max(84, Math.min(220, r.width)), dy: view === "month" ? 0 : e.clientY - r.top }; }
    const d = cell.dataset.day!, x = e.clientX, y = e.clientY; timer = window.setTimeout(() => { if (armed) lift(x, y); else if (view === "month") { hush(); store.learn("cal"); choose(d); ui.show({ kind: "event", event: null, day: d }); } }, item ? 340 : 480);
  }
  function drag(e: PointerEvent) { if (load) return aim(e.clientX, e.clientY); const far = Math.hypot(e.clientX - first0.x, e.clientY - first0.y); if (far > 6 && e.pointerType === "mouse" && armed && e.buttons) lift(e.clientX, e.clientY); else if (far > 9) { clearTimeout(timer); if (e.pointerType !== "mouse") armed = null; } }
  function drop(e: PointerEvent) {
    clearTimeout(timer); const l = load, far = Math.hypot(e.clientX - first0.x, e.clientY - first0.y); load = null; armed = null; if (!l) return; lifted(); const at = { x: e.clientX, y: e.clientY }, ev = store.data.events.find((x) => x.id === l.id), task = store.data.tasks.find((x) => x.id === l.id);
    if (far < 8) { const m = l.task ? task && taskMenu(task) : ev && eventMenu(ev, l.from, () => at); if (m) ui.menu = { title: m.title, ...at, items: m.items() }; return; }
    if (!l.over) return; store.learn("cal");
    if (l.task) { if (view === "month") moveTask(l.id, l.over); else if (task && (task.date !== l.over || task.at !== l.at)) store.act((d) => { const t = d.tasks.find((x) => x.id === l.id); if (t) { t.date = l.over; t.at = l.at; } }, `${l.title} moved to ${nearDate(l.over, store.today)}, ${l.at}`); }
    else if (ev) shiftEvent(ev, l.from, l.over, l.at || ev.time, at);
    if (view === "month") store.day = l.over;
  }
  const give = () => { clearTimeout(timer); load = null; armed = null; };
  $effect(() => { const el = area; if (!el) return; const still = (e: TouchEvent) => { if (load && e.cancelable) e.preventDefault(); }; el.addEventListener("touchmove", still, { passive: false }); return () => { el.removeEventListener("touchmove", still); give(); }; });
  function ask(e: MouseEvent) { const cell = (e.target as Element).closest<HTMLElement>("[data-day]"); if (!cell) return; e.preventDefault(); if (load) return; give(); const item = (e.target as Element).closest<HTMLElement>("[data-item]"), d = cell.dataset.day!, r = cell.getBoundingClientRect(), at = e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : { x: r.left + 20, y: r.top + 30 }; if ((e as PointerEvent).pointerType === "touch") return;
    const ev = item && store.data.events.find((x) => x.id === item.dataset.item), t = item && store.data.tasks.find((x) => x.id === item.dataset.item), m = ev ? eventMenu(ev, d, () => at) : t ? taskMenu(t) : { title: longDate(d), items: () => [{ name: "Add event", icon: "plus", run: () => ui.show({ kind: "event", event: null, day: d }) }, { name: "Open this day", icon: "sun", run: () => { store.day = d; store.go("Today"); } }] }; ui.menu = { title: m.title, ...at, items: m.items() }; }
  // Only a sideways move of the finger turns the month, and the grid follows the finger.
  const track = (e: TouchEvent) => { if (!swipe || load) return; const x = e.touches[0]!.clientX - swipe.x, y = e.touches[0]!.clientY - swipe.y; if (!swipe.on && Math.abs(y) > 12 && Math.abs(y) > Math.abs(x)) return void (swipe = null); if (swipe.on || Math.abs(x) > 12) { swipe.on = true; swipe.dx = x; } };
  const back = () => { const dx = swipe?.on ? swipe.dx : 0; swipe = null; if (Math.abs(dx) > 56) { lifted(); store.learn("cal"); step(dx < 0 ? 1 : -1); } };
  const slide = $derived({ x: calm() ? 0 : way * 36, duration: calm() || !way ? 0 : 280 });
  let ahead = $derived.by(() => { const out: { d: string; title: string; time: string; id: string }[] = []; for (let d = addDays(day > store.today ? day : store.today, 1), n = 0; n < 60 && out.length < 4; n++, d = addDays(d, 1)) for (const e of eventsOn(store.data.events, d)) out.push({ d, title: e.title, time: e.time, id: e.id }); return out.slice(0, 4); });
  const words = (d: string) => { const x = info(d), s = { lit: "lit", part: "partly done", unlit: "", rest: "day off", none: "" }[x.state]; return [`${WEEKDAYS[weekday(d)]}, ${longDate(d)}`, s, x.events.length ? `${x.events.length} ${x.events.length === 1 ? "event" : "events"}` : ""].filter(Boolean).join(", "); };
</script>
<svelte:window onpointermove={drag} onpointerup={drop} onpointercancel={give} />
<div class="page">
  <Head {title} {sub} />
  <div class="bar2"><Seg label="View" options={[["month", "Month"], ["week", "Week"], ["day", "Day"]]} value={view} onpick={(v: View) => (view = v)} />
    <div class="tools"><button class="link" disabled={day === store.today} onclick={() => choose(store.today)}>Today</button><button class="icon" aria-label="Previous {view}" onclick={() => step(-1)}><Icon name="left" /></button><button class="icon" aria-label="Next {view}" onclick={() => step(1)}><Icon name="right" /></button></div></div>
  <div class="cols" class:both={view === "month"}>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="area slab" bind:this={area} onpointerdown={grab} oncontextmenu={ask} ontouchstart={(e) => (swipe = e.touches.length === 1 ? { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY, dx: 0, on: false } : null)} ontouchmove={track} ontouchend={back} ontouchcancel={() => (swipe = null)}>
    {#if view === "month"}
      <div class="grid head7" aria-hidden="true">{#each WEEKDAYS as w (w)}<small class="dim">{w.slice(0, 3)}</small>{/each}</div>
      {#key key}<div class="grid" class:drag={swipe?.on} style:transform={swipe?.on ? `translateX(${swipe.dx * 0.55}px)` : null} style:opacity={swipe?.on ? 1 - Math.min(0.5, Math.abs(swipe.dx) / 400) : null} in:fly={slide}>{#each grid as d (d)}{@const x = info(d)}{@const list = strips(d)}<button class="cell" data-day={d} class:out={monthKey(d) !== key} class:sel={d === day} class:now={d === store.today} class:over={load?.over === d} aria-pressed={d === day} aria-label={words(d)} onclick={(e) => { const id = fine && (e.target as Element).closest<HTMLElement>("[data-kind='event']")?.dataset.item; choose(d); if (id) ui.show({ kind: "event", event: store.data.events.find((y) => y.id === id)!, day: d }); }} ondblclick={() => (view = "day")}>
        <b class="num">{dayOf(d)}</b><span class="lamp" class:rest={x.state === "rest"} class:far={d > store.today}>{#if x.letters.some((l) => !l.read)}<Icon name="mail" size={17} />{:else}<Lamp on={x.state === "lit"} part={x.state === "part" ? book.share(d) : 0} size={15} tick={false} />{/if}</span>
        <span class="lines">{#each list.slice(0, list.length > 3 ? 2 : 3) as e (e.id)}<small class="strip" class:task={e.task} class:gone={load?.id === e.id && load.from === d} data-item={e.id} data-kind={e.task ? "task" : "event"} class:solo={list.length === 1 && !!e.time} style:--c={e.color || null}>{e.title}{#if e.time}<i class="num">{e.time}</i>{/if}</small>{/each}{#if list.length > 3}<small class="dim plus">+{list.length - 2}</small>{/if}</span></button>{/each}</div>{/key}
      <ul class="legend dim" aria-label="What the windows mean"><li><Lamp on size={13} tick={false} />All done</li><li><Lamp on={false} part={0.5} size={13} tick={false} />Partly</li><li class="rest"><Lamp on={false} size={13} />Day off</li><li><Lamp on={false} size={13} />Not done</li></ul>
      {#if !store.knows("cal")}<div class="hint"><span>{fine ? "Drag an event to another day, or right-click a day to add one." : "Swipe to change the month. Hold a day to add an event, hold an event to move it."}</span><button class="link" onclick={() => store.learn("cal")}>Got it</button></div>{/if}
    {:else}
      <div class="days" style:--c={span.length}>{#if view === "week"}<span></span>{#each span as d (d)}{@const s = book.state(d)}<button class="dh" class:now={d === store.today} aria-label={words(d)} onclick={() => { store.day = d; view = "day"; }}><small class="dim">{WEEKDAYS[weekday(d)]!.slice(0, 3)}</small><b class="num">{dayOf(d)}</b><Lamp on={s === "lit"} part={s === "part" ? book.share(d) : 0} size={18} tick={false} /></button>{/each}{/if}</div>
      <div class="board" bind:this={board} style:--c={span.length} style:height="{(24 - start) * HOUR}px">
        <div class="hours" aria-hidden="true">{#each { length: 24 - start } as _, i}<small class="num" style:top="{i * HOUR}px">{i ? toTime((start + i) * 60) : ""}</small>{/each}</div>
        {#each span as d (d)}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions --><div class="lane" data-day={d} class:over={load?.over === d} onclick={(e) => place(e, d)}>{#each blocks(d) as b (b.id)}<button class="block" data-item={b.id} data-kind={b.event ? "event" : "task"} class:gone={load?.id === b.id && load.from === d} style:--c={b.event ? colorOf(store.data.events.find((x) => x.id === b.id)!) : null} class:task={!b.event} class:done={b.done} style:top="{((b.from - start * 60) / 60) * HOUR + 1}px" style:height="{Math.max(24, ((b.to - b.from) / 60) * HOUR - 2)}px" style:left="{(b.col / b.cols) * 100}%" style:width="calc({100 / b.cols}% - 3px)" onclick={() => open(b, d)}><b>{b.title}</b>{#if b.to - b.from >= 45}<small class="num">{toTime(b.from)}</small>{/if}</button>{/each}{#if d === store.today && now >= start * 60}<i class="line" style:top="{((now - start * 60) / 60) * HOUR}px"></i>{/if}</div>{/each}
      </div>
    {/if}
    </div>
    {#if view !== "week"}<aside>
      <section><div class="head"><h2>{nearDate(day, store.today)}</h2><button class="link" onclick={() => ui.show({ kind: "event", event: null, day })}>Add event</button></div>
        {#if view === "month" && (it.events.length || pays.length)}<ul class="group">{#each it.events as e (e.id)}<li><button class="row ev" style:--c={colorOf(e)} use:hold={eventMenu(e, day, () => ({ x: innerWidth / 2, y: innerHeight / 2 }))} onclick={() => ui.show({ kind: "event", event: e, day })}><time class="num">{e.time}</time><b class="grow">{e.title}</b><Icon name="right" size={16} /></button></li>{/each}{#each pays as p (p.bill.id)}<li><button class="row" onclick={() => { store.set("currency", p.bill.currency); store.moneyView = "payments"; store.go("Money"); }}><span class="dim ic"><Icon name="wallet" size={20} /></span><b class="grow">{p.bill.title}</b><span class="num dim">{p.paid ? "Paid" : money(p.bill.amount, p.bill.currency)}</span></button></li>{/each}</ul>{:else if view === "month"}<p class="dim">No events.</p>{/if}</section>
      {#if due.length}<section><h3>Habits</h3><ul class="group">{#each due as h (h.id)}<li><Row habit={h} {day} /></li>{/each}</ul></section>{:else if day < store.today}<p class="dim">No habits were planned.</p>{/if}
      {#if it.tasks.length}<section><h3>Tasks</h3><ul class="group">{#each it.tasks as t (t.id)}<li><button class="row" use:hold={taskMenu(t)} onclick={() => ui.show({ kind: "task", id: t.id })}><b class="grow" class:struck={t.done}>{t.title}</b><small class="dim">{t.done ? "Done" : t.at ?? `${t.minutes} min`}</small></button></li>{/each}</ul></section>{/if}
      {#each it.letters as l (l.id)}<section><h3>Letter</h3>{#if l.opensOn <= store.today}<button class="btn" onclick={() => ui.show({ kind: "letter", letter: l })}>Read the letter</button>{:else}<p class="dim">Sealed until this day.</p>{/if}</section>{/each}
      {#if note?.line}<section><h3>Your line</h3><p>{note.line}</p></section>{/if}
      <button class="btn wide" onclick={() => store.go("Today")}>Open this day</button>
      {#if view === "month" && ahead.length}<section><h3>Coming up</h3><ul class="slab">{#each ahead as a (a.id + a.d)}<li><button class="next" onclick={() => choose(a.d)}><span class="dim num">{nearDate(a.d, store.today)}</span><b class="cut">{a.title}</b><span class="dim num">{a.time}</span></button></li>{/each}</ul></section>{/if}
      <div class="two"><button class="btn" onclick={() => ui.show({ kind: "review" })}>Review</button><button class="btn" onclick={() => ui.show({ kind: "write" })}>Write a letter</button></div>
    </aside>{/if}
  </div>
</div>
{#if load}<div class="ghost" class:task={load.task} style:--c={load.color || null} style:width="{load.w}px" style:left="{load.x}px" style:top="{load.y}px" aria-hidden="true">{#if load.at}<i class="num">{load.at}</i>{/if}{load.title}</div>{/if}
<style>
  .bar2 { display: flex; justify-content: space-between; align-items: center; gap: 8px; } @media (max-width: 360px) { .bar2 { gap: 2px; } .bar2 :global(.icon) { width: 36px; } .bar2 .link:disabled { display: none; } } .cols { display: grid; gap: 28px; grid-template-columns: minmax(0, 1fr); } aside { display: grid; gap: 24px; align-content: start; grid-template-columns: minmax(0, 1fr); } .page { gap: 20px; }
  .area { touch-action: pan-y; overflow-x: clip; } .grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; } .grid.drag { transition: none; } .head7 { text-align: center; margin-bottom: 4px; }
  .cell { display: grid; grid-template-columns: 1fr auto; align-content: start; align-items: center; gap: 4px 2px; min-height: 74px; padding: 5px 3px 5px; border-radius: 12px; transition: background .2s, box-shadow .2s; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; } .cell > b { font-size: 15px; font-weight: 500; line-height: 20px; padding-left: 3px; } .now > b { color: var(--accent-ink); font-weight: 750; } .out > b { color: var(--text2); } .out .lamp { opacity: .38; } .out .strip { background: none; color: var(--text2); font-weight: 500; } .sel { background: var(--fill); } .over { box-shadow: inset 0 0 0 2px var(--accent-ink); } .lamp { line-height: 0; padding-right: 3px; } .far { opacity: .5; } .rest :global(i) { background: color-mix(in srgb, #9fb6c4 60%, transparent); box-shadow: none; }
  .lines { grid-column: 1 / -1; display: grid; gap: 2px; } .strip, .ghost { display: block; overflow: hidden; white-space: nowrap; font-weight: 600; color: var(--text); background: color-mix(in srgb, var(--c, transparent) 34%, var(--ground)); } .strip { height: 16px; padding: 0 3px; border-radius: 4px; font-size: 10.5px; line-height: 16px; letter-spacing: -.02em; } .strip i, .ghost i { font-style: normal; font-weight: 500; margin-right: 4px; } .strip i { display: none; } .solo { height: 31px; } .solo i { display: block; margin: -2px 0 0; line-height: 15px; } .strip.task, .ghost.task { background: var(--ground); box-shadow: inset 0 0 0 1px var(--off); font-weight: 500; } .plus { font-size: 11px; line-height: 13px; padding-left: 3px; } .gone { opacity: .3; }
  .ghost { position: fixed; z-index: 60; pointer-events: none; translate: -50% -50%; padding: 7px 10px; border-radius: 10px; font-size: 14px; box-shadow: 0 14px 30px -8px rgb(10 10 10 / .5); animation: pick .3s var(--spring); } @keyframes pick { from { transform: scale(.8); } }
  @media (max-width: 370px) { .cell > b { font-size: 13px; padding-left: 0; letter-spacing: -.04em; } .cell > .lamp { zoom: .78; padding: 0; } }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 10px 3px 0; font-size: 13px; } .legend li { display: flex; align-items: center; gap: 6px; } .area .hint { margin-top: 8px; }
  .ev::after { content: ""; position: absolute; left: 0; top: 8px; bottom: 8px; width: 4px; border-radius: 0 3px 3px 0; background: var(--c); }
  time { width: 46px; } .ic { width: 46px; line-height: 0; } .struck { color: var(--text2); text-decoration: line-through; } .next { display: grid; grid-template-columns: 84px 1fr auto; gap: 10px; width: 100%; min-height: 44px; align-items: center; } .next b { font-weight: 500; }
  .days { display: grid; grid-template-columns: 46px repeat(var(--c), minmax(0, 1fr)); margin-bottom: 8px; } .dh { display: grid; justify-items: center; gap: 4px; padding: 4px 0; } .dh.now b { color: var(--accent-ink); font-weight: 750; }
  .board { position: relative; display: grid; grid-template-columns: 46px repeat(var(--c), minmax(0, 1fr)); background: repeating-linear-gradient(to bottom, var(--line) 0 1px, transparent 1px 52px) 46px 0 / 100% 100% no-repeat; } .hours { position: relative; } .hours small { position: absolute; transform: translateY(-50%); color: var(--text2); } .lane { position: relative; border-left: .5px solid var(--line); cursor: copy; } .block { position: absolute; padding: 3px 7px; border-radius: 8px; background: color-mix(in srgb, var(--c, var(--text)) 30%, var(--ground)); border-left: 3px solid var(--c, var(--text)); -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; z-index: 1; overflow: hidden; font-size: 13px; line-height: 17px; display: flex; flex-direction: column; box-shadow: 0 0 0 1px var(--ground); } .block b { font-weight: 600; } .block.task { background: var(--raise); border-left-color: var(--off); } .block.done { color: var(--text2); text-decoration: line-through; } .line { position: absolute; left: 0; right: 0; height: 2px; background: var(--accent); pointer-events: none; } .line::before { content: ""; position: absolute; left: -5px; top: -4px; width: 10px; height: 10px; border-radius: 50%; background: var(--accent); }
  @media (max-width: 999px) { .block { padding: 3px 3px 3px 4px; font-size: 11px; line-height: 14px; letter-spacing: -.02em; } }
  @media (min-width: 1000px) { .cols.both { grid-template-columns: minmax(0, 1.7fr) minmax(250px, 1fr); gap: 36px; } .cell { min-height: clamp(92px, 12.4vh, 128px); padding: 8px 6px 6px; } .strip { height: 20px; line-height: 20px; font-size: 12px; padding: 0 6px; border-radius: 6px; cursor: grab; text-overflow: ellipsis; } .solo { height: 38px; padding-top: 1px; } .solo i { line-height: 18px; margin-top: -2px; } .cell:hover { background: color-mix(in srgb, var(--fill) 55%, transparent); } .cell.sel { background: var(--fill); } }
</style>
