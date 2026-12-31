<script lang="ts">
  import { nearDate } from "../../shared/dates";
  import { deadlineText, finishedOn, history, isDone, partsOf, progress, stepsOf } from "../../shared/goals";
  import type { Step } from "../../shared/types";
  import { store, uid } from "../store.svelte";
  import { submit, ui } from "../ui.svelte";
  import { stage } from "../world/stage.svelte";
  import Head from "../ui/Head.svelte";
  import Icon from "../ui/Icon.svelte";
  let g = $derived(store.goal), all = $derived(store.data.steps), p = $derived(g ? progress(all, g.id) : null), steps = $derived(g ? stepsOf(all, g.id) : []), done = $derived(g ? history(all, g.id) : []), due = $derived(g && p ? deadlineText(g, store.today, p.complete) : null);
  let editing = $state(false), text = $state(""), part = $state(""), splitting = $state(""), more = $state(false);
  $effect(() => { void g?.id; editing = false; splitting = ""; more = false; });
  let sub = $derived(!p ? "" : !p.total ? "No steps yet" : p.complete ? `Finished ${nearDate(finishedOn(all, g!.id)!, store.today).toLowerCase()}` : `${p.done} of ${p.total} steps built`);
  function toggle(s: Step) {
    const was = !!s.doneOn; store.act((d) => { const x = d.steps.find((y) => y.id === s.id); if (x) x.doneOn = was ? null : store.today; }, was ? "Step reopened" : "One step higher");
    if (!was && progress(store.data.steps, s.goalId).complete) setTimeout(() => { store.say(`${g?.title}: finished. It now stands in Year, under Monuments.`, true); stage.celebrate(); }, 700);
  }
  function add(title: string, parentId: string | null) {
    title = title.trim(); if (!title || !g) return; const id = g.id;
    store.act((d) => { const list = d.steps.filter((s) => s.goalId === id && s.parentId === parentId), parent = d.steps.find((s) => s.id === parentId);
      // A finished step that is split keeps what was done as its first part.
      let sort = Math.max(-1, ...list.map((s) => s.sort)); if (parent?.doneOn) { d.steps.push({ id: uid(), goalId: id, parentId, title: parent.title, sort: ++sort, doneOn: parent.doneOn }); parent.doneOn = null; } d.steps.push({ id: uid(), goalId: id, parentId, title, sort: sort + 1, doneOn: null }); });
  }
  const rename = (s: Step, title: string) => { title = title.trim(); if (title && title !== s.title) store.act((d) => { const x = d.steps.find((y) => y.id === s.id); if (x) x.title = title; }); };
  const drop = (s: Step) => store.act((d) => { d.steps = d.steps.filter((x) => x.id !== s.id && x.parentId !== s.id); }, "Step removed");
  function move(s: Step, by: number) { const list = s.parentId ? partsOf(all, s.parentId) : steps, i = list.findIndex((x) => x.id === s.id), o = list[i + by]; if (o) store.act((d) => { const a = d.steps.find((x) => x.id === s.id)!, b = d.steps.find((x) => x.id === o.id)!; [a.sort, b.sort] = [b.sort, a.sort]; }); }
  const up = (s: Step) => all.find((x) => x.id === s.parentId);
</script>
{#snippet line(s: Step, small: boolean, first: boolean, last: boolean)}{@const parts = partsOf(all, s.id)}{@const on = isDone(all, s)}
  <li>{#if editing}<div class="row edit" class:small><input class="bare" value={s.title} aria-label="Step name" maxlength="120" onchange={(e) => rename(s, e.currentTarget.value)} />
      <button class="icon" aria-label="Move {s.title} up" disabled={first} onclick={() => move(s, -1)}><Icon name="up" size={20} /></button><button class="icon" aria-label="Move {s.title} down" disabled={last} onclick={() => move(s, 1)}><Icon name="down" size={20} /></button>{#if !small}<button class="icon" aria-label="Split {s.title} into parts" onclick={() => (splitting = splitting === s.id ? "" : s.id)}><Icon name="scissors" size={20} /></button>{/if}<button class="icon late" aria-label="Remove {s.title}" onclick={() => drop(s)}><Icon name="trash" size={20} /></button></div>
    {:else if parts.length}<div class="row has"><i class="tick" class:on>{#if on}<Icon name="check" size={15} />{/if}</i><b class="grow">{s.title}</b><small class="dim num">{parts.filter((x) => x.doneOn).length} of {parts.length}</small></div>
    {:else}<button class="row" class:small role="checkbox" aria-checked={on} onclick={() => toggle(s)}><i class="tick" class:on>{#if on}<Icon name="check" size={15} />{/if}</i><b class="grow" class:did={on}>{s.title}</b>{#if s.doneOn}<small class="dim">{nearDate(s.doneOn, store.today)}</small>{/if}</button>{/if}
    {#if parts.length}<ul>{#each parts as x, i (x.id)}{@render line(x, true, !i, i === parts.length - 1)}{/each}</ul>{/if}
    {#if splitting === s.id && editing}<form class="row small" onsubmit={submit(() => { add(part, s.id); part = ""; })}><!-- svelte-ignore a11y_autofocus --><input class="bare" bind:value={part} placeholder="Smaller part of this step" aria-label="Smaller part of this step" autofocus maxlength="120" /><button class="link" disabled={!part.trim()}>Add</button></form>{/if}</li>
{/snippet}
<div class="page">
  <Head title={g?.title ?? "Goals"} {sub} />
  {#if !g}<section><p>A goal is a building. Every step you finish adds floors, and the finished building joins your city.</p><button class="btn main" onclick={() => ui.show({ kind: "goal", goal: null })}>Set a goal</button></section>
  {:else}
    <div class="sum"><div><p class="figure">{p!.percent}%</p>{#if g.deadline}<p class="dim">{p!.complete ? "" : "Due "}{nearDate(g.deadline, store.today)}{#if due}, <span class:late={due.late}>{due.text.toLowerCase()}</span>{/if}</p>{:else}<p class="dim">Started {nearDate(g.createdOn, store.today)}</p>{/if}</div><button class="btn" onclick={() => ui.show({ kind: "goal", goal: g })}>Edit goal</button></div>
    {#if p!.next}<section><h3>Next step</h3><div class="next"><span><b>{p!.next.title}</b>{#if up(p!.next)}<small class="dim">{up(p!.next)!.title}</small>{/if}</span><button class="btn main" onclick={() => toggle(p!.next!)}>Mark done</button></div></section>{/if}
    <section><div class="head"><h2>Steps</h2>{#if steps.length}<button class="link" onclick={() => (editing = !editing)}>{editing ? "Finish editing" : "Edit"}</button>{/if}</div>
      <ul class="group">{#each steps as s, i (s.id)}{@render line(s, false, !i, i === steps.length - 1)}{/each}
        <li><form class="row" onsubmit={submit(() => { add(text, null); text = ""; })}><span class="dim plus"><Icon name="plus" size={20} /></span><input class="bare" bind:value={text} placeholder={steps.length ? "New step" : "What is the first step?"} aria-label="New step" enterkeyhint="done" maxlength="120" />{#if text.trim()}<button class="link">Add</button>{/if}</form></li></ul>
      {#if editing}<p class="dim mid">A step that feels too big can be split into smaller parts.</p>{/if}</section>
    {#if done.length}<section><h2>History</h2><ol class="log slab">{#each more ? done : done.slice(0, 4) as s (s.id)}<li><span class="dim num">{nearDate(s.doneOn!, store.today)}</span><span>{s.title}</span></li>{/each}</ol>{#if done.length > 4}<button class="link" onclick={() => (more = !more)}>{more ? "Show less" : `Show all ${done.length}`}</button>{/if}</section>{/if}
    <section><div class="head"><h2>All goals</h2><button class="link" onclick={() => ui.show({ kind: "goal", goal: null })}>New goal</button></div>
      <ul class="group">{#each store.goals as x (x.id)}{@const q = progress(all, x.id)}<li><button class="row" aria-current={x.id === g.id} onclick={() => { store.goalId = x.id; scrollTo({ top: 0 }); }}><span class="grow"><b>{x.title}</b><span class="bar"><i style:width="{q.percent}%"></i></span></span><span class="num pct" class:dim={!q.complete}>{q.complete ? "Finished" : `${q.percent}%`}</span></button></li>{/each}</ul></section>
  {/if}
</div>
<style>
  .sum { display: flex; justify-content: space-between; align-items: end; gap: 16px; } .sum .dim { margin-top: 8px; } .next { display: flex; justify-content: space-between; align-items: center; gap: 16px; } .next span { display: grid; } .next b { font-size: 20px; line-height: 1.25; font-weight: 600; letter-spacing: -.015em; }
  .tick { width: 24px; height: 24px; border-radius: 7px; flex: none; display: grid; place-items: center; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--text2) 62%, transparent); transition: background .3s; } .tick.on { background: var(--accent); color: var(--on-accent); box-shadow: none; } .did { color: var(--text2); } .small { padding-left: 54px; min-height: 48px; } .small b { font-weight: 450; } li ul { margin-top: -4px; } .edit { gap: 0; padding: 4px 6px 4px 16px; } .edit.small { padding-left: 34px; } .edit .icon { width: 40px; } .edit input { flex: 1; margin-right: 6px; text-overflow: ellipsis; } .plus { width: 24px; line-height: 0; padding-left: 2px; }
  .log li { display: grid; grid-template-columns: 104px 1fr; gap: 12px; padding: 7px 0; } .group .grow { display: grid; gap: 8px; } [aria-current="true"] b { font-weight: 700; } .pct { min-width: 44px; text-align: right; font-size: 15px; }
</style>
