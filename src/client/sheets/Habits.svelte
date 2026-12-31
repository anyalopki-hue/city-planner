<script lang="ts">
  import { hexOf } from "../../shared/colors";
  import type { Habit } from "../../shared/types";
  import { about, type Template, TEMPLATES, useTemplate } from "../templates";
  import { store, uid } from "../store.svelte";
  import { EVERY_DAY } from "../../shared/types";
  import { ui } from "../ui.svelte";
  import Icon from "../ui/Icon.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { onclose }: { onclose: () => void } = $props();
  let active = $derived(store.book.habits.filter((h) => !h.archivedOn)), old = $derived(store.book.habits.filter((h) => h.archivedOn)), free = $derived(TEMPLATES.filter((t) => !store.data.habits.some((h) => h.name.toLowerCase().startsWith(t.name.toLowerCase()))));
  const NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const how = (h: Habit) => { const s = store.book.plan(h, h.archivedOn ? h.createdOn : store.today), much = s?.amount ? `${s.amount} ${s.unit}, ` : ""; return !s ? "" : much + (s.every !== "day" ? `${s.times} ${s.times === 1 ? "time" : "times"} a ${s.every}` : s.days === EVERY_DAY ? "Every day" : s.days === 31 ? "Weekdays" : s.days === 96 ? "Weekends" : NAMES.filter((_, i) => s.days & (1 << i)).join(", ")).replace(/^E/, much ? "e" : "E"); };
  function move(i: number, by: number) { const a = active[i], b = active[i + by]; if (a && b) store.act((d) => { const x = d.habits.find((h) => h.id === a.id)!, y = d.habits.find((h) => h.id === b.id)!; [x.sort, y.sort] = [y.sort, x.sort]; }); }
  const use = (t: Template) => store.act((d) => useTemplate(d, store.today, t), `${t.name} added`);
  /** The habit goes on from today. The days it was put away have an empty plan, so they never count as missed. */
  function restore(h: Habit) { const gone = h.archivedOn!, last = store.data.schedules.filter((s) => s.habitId === h.id).sort((a, b) => (a.from < b.from ? 1 : -1))[0]; store.act((d) => { d.habits.find((y) => y.id === h.id)!.archivedOn = null; if (gone < store.today && last) d.schedules.push({ id: uid(), habitId: h.id, from: gone, every: "day", days: 0, times: 1 }, { id: uid(), habitId: h.id, from: store.today, every: last.every, days: last.days, times: last.times, ...(last.amount ? { amount: last.amount, unit: last.unit } : {}) }); }, `${h.name} is back`); }
</script>
<Sheet title="Habits" {onclose}>{#snippet children()}
  {#if active.length}<ul class="group">{#each active as h, i (h.id)}<li><div class="row"><button class="grow" onclick={() => ui.show({ kind: "habit", id: h.id })}><span class="ic" style:color="color-mix(in srgb, {hexOf(h.color)} 82%, var(--text))"><Icon name={h.icon} size={24} /></span><span><b>{h.name}</b><small class="dim">{how(h)}{h.remindAt ? `, ${h.remindAt}` : ""}</small></span></button><button class="icon" aria-label="Move {h.name} up" disabled={!i} onclick={() => move(i, -1)}><Icon name="up" size={20} /></button><button class="icon" aria-label="Move {h.name} down" disabled={i === active.length - 1} onclick={() => move(i, 1)}><Icon name="down" size={20} /></button></div></li>{/each}</ul>{/if}
  <button class="btn main" onclick={() => ui.show({ kind: "habit", id: null })}>New habit</button>
  {#if free.length}<section><h3>Ideas</h3><div class="chips">{#each free as t (t.name)}<button class="btn" onclick={() => use(t)}><Icon name={t.icon} size={18} />{t.name}{about(t) && `, ${about(t)}`}</button>{/each}</div></section>{/if}
  {#if old.length}<section><h3>Put away</h3><ul class="group">{#each old as h (h.id)}<li><div class="row"><b class="grow plain">{h.name}</b><button class="link" onclick={() => restore(h)}>Bring back</button></div></li>{/each}</ul></section>{/if}
{/snippet}</Sheet>
<style>.row { padding: 4px 8px 4px 16px; gap: 0; } button.grow { display: flex; align-items: center; gap: 14px; min-height: 56px; } .grow span + span { display: grid; } .ic { line-height: 0; } .row .icon { width: 40px; } .chips .btn { font-size: 15px; padding: 0 14px; } .plain { padding: 14px 0; } .row .link { padding: 0 8px; }</style>
