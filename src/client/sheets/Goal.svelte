<script lang="ts">
  import type { Goal, MonumentKind } from "../../shared/types";
  import { store, uid } from "../store.svelte";
  import { submit, ui } from "../ui.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { goal: g, onclose }: { goal: Goal | null; onclose: () => void } = $props();
  const FORMS: [MonumentKind, string, string][] = [["tower", "Tower", "M9 21V6l3-4 3 4v15zM9 11h6M9 16h6"], ["rotunda", "Rotunda", "M4 21v-9h16v9zM4 12a8 6 0 0 1 16 0M12 6V3M8 12v9M12 12v9M16 12v9"], ["arch", "Arch", "M3 21V6h18v15h-5v-6a4 4 0 0 0-8 0v6zM3 10h18"], ["lighthouse", "Lighthouse", "M9 21l1-13h4l1 13zM9.500 8h5V5h-5zM10 5l2-2 2 2M9 15h6"]];
  // svelte-ignore state_referenced_locally
  let title = $state(g?.title ?? ""), form = $state<MonumentKind>(g?.form ?? "tower"), deadline = $state<string>(g?.deadline ?? ""), steps = $state(""), bad = $state("");
  function save(close: () => void) {
    if (!title.trim()) return void (bad = "Give the goal a name."); const id = g?.id ?? uid(), v = { title: title.trim(), form, deadline: deadline || null };
    store.act((d) => { const x = d.goals.find((y) => y.id === id); if (x) Object.assign(x, v); else { d.goals.push({ id, ...v, sort: Math.max(-1, ...d.goals.map((y) => y.sort)) + 1, createdOn: store.today }); steps.split("\n").map((s) => s.trim().slice(0, 120)).filter(Boolean).forEach((s, i) => d.steps.push({ id: uid(), goalId: id, parentId: null, title: s, sort: i, doneOn: null })); } }, g ? "Goal saved" : "Goal set"); if (!g) { store.goalId = id; if (store.screen !== "Goals") store.go("Goals"); } close();
  }
  function drop() { store.act((d) => { d.goals = d.goals.filter((x) => x.id !== g!.id); d.steps = d.steps.filter((s) => s.goalId !== g!.id); }, `${g!.title} deleted`); store.goalId = ""; ui.close(); }
</script>
<Sheet title={g ? "Edit goal" : "New goal"} {onclose}>{#snippet children(close)}<form onsubmit={submit(() => save(close))}>
  <!-- svelte-ignore a11y_autofocus --><label class="field">Goal<input bind:value={title} maxlength="80" autofocus={!g} placeholder="Run a 10K" /></label>
  <section><h3>It becomes a</h3><div class="forms" role="group" aria-label="Building">{#each FORMS as [id, name, d] (id)}<button type="button" aria-pressed={form === id} onclick={() => (form = id)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.300" stroke-linejoin="round" aria-hidden="true"><path {d} /></svg>{name}</button>{/each}</div></section>
  <section><h3>Finish by, if there is a date</h3><div class="at"><input type="date" bind:value={deadline} aria-label="Finish by" />{#if deadline}<button type="button" class="btn" onclick={() => (deadline = "")}>No date</button>{/if}</div></section>
  {#if !g}<label class="field">First steps, one on each line<textarea bind:value={steps} rows="4" placeholder={"Buy good shoes\nRun 2K\nRun 5K"}></textarea></label>{/if}
  {#if bad}<p class="err" role="alert">{bad}</p>{/if}<button class="btn main wide">{g ? "Save" : "Set the goal"}</button>{#if g}<button type="button" class="btn warn" onclick={drop}>Delete goal and steps</button>{/if}
</form>{/snippet}</Sheet>
<style>form { display: grid; gap: 22px; grid-template-columns: minmax(0, 1fr); } .forms { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; } .forms button { display: grid; justify-items: center; gap: 6px; padding: 12px 0 10px; border-radius: 14px; background: var(--fill); font-size: 13px; font-weight: 550; letter-spacing: 0; } .forms svg { width: 44px; height: 44px; } .forms [aria-pressed="true"] { background: var(--text); color: var(--ground); } .at { display: flex; gap: 8px; } .at input { flex: 1; } .at .btn { min-height: 48px; }</style>
