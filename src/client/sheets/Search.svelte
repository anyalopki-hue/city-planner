<script lang="ts">
  import { nearDate } from "../../shared/dates";
  import { money } from "../../shared/money";
  import { store } from "../store.svelte";
  import { ui } from "../ui.svelte";
  import Icon from "../ui/Icon.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { onclose }: { onclose: () => void } = $props();
  type Kind = "Habits" | "Tasks" | "Events" | "Goals" | "Money" | "Notes"; interface Hit { id: string; kind: Kind; icon: string; title: string; sub: string; date: string; go: () => void }
  let q = $state(""), only = $state<Kind | "">("");
  const day = (d: string, to: "Today" | "Calendar") => { store.day = d; ui.close(); store.go(to); };
  let hits = $derived.by((): Hit[] => {
    const w = q.trim().toLowerCase(); if (!w) return []; const { data: d, today } = store, has = (...s: string[]) => s.some((x) => x.toLowerCase().includes(w)), near = (x: string) => nearDate(x, today);
    return [
      ...d.habits.filter((h) => has(h.name)).map((h): Hit => ({ id: h.id, kind: "Habits", icon: h.icon, title: h.name, sub: h.archivedOn ? "Put away" : "Habit", date: "9999", go: () => ui.show({ kind: "habit", id: h.id }) })),
      ...d.goals.filter((g) => has(g.title)).map((g): Hit => ({ id: g.id, kind: "Goals", icon: "flag", title: g.title, sub: "Goal", date: "9998", go: () => { store.goalId = g.id; ui.close(); store.go("Goals"); } })),
      ...d.steps.filter((s) => has(s.title)).map((s): Hit => ({ id: s.id, kind: "Goals", icon: "flag", title: s.title, sub: `Step of ${d.goals.find((g) => g.id === s.goalId)?.title}`, date: s.doneOn ?? "9997", go: () => { store.goalId = s.goalId; ui.close(); store.go("Goals"); } })),
      ...d.tasks.filter((t) => has(t.title)).map((t): Hit => ({ id: t.id, kind: "Tasks", icon: "check", title: t.title, sub: `${near(t.date)}${t.done ? ", done" : ""}`, date: t.date, go: () => day(t.date, "Today") })),
      ...d.events.filter((e) => has(e.title)).map((e): Hit => ({ id: e.id, kind: "Events", icon: "calendar", title: e.title, sub: `${near(e.date)}, ${e.time}${e.repeat ? `, every ${e.repeat}` : ""}`, date: e.date, go: () => day(e.date, "Calendar") })),
      ...d.txns.filter((t) => has(t.title)).map((t): Hit => ({ id: t.id, kind: "Money", icon: "wallet", title: t.title, sub: `${near(t.date)}, ${t.kind === "in" ? "+" : "−"}${money(t.amount, t.currency)}`, date: t.date, go: () => ui.show({ kind: "txn", txn: t }) })),
      ...d.bills.filter((b) => has(b.title)).map((b): Hit => ({ id: b.id, kind: "Money", icon: "wallet", title: b.title, sub: "Monthly payment", date: "9996", go: () => ui.show({ kind: "bill", id: b.id }) })),
      ...d.savingsGoals.filter((g) => has(g.name)).map((g): Hit => ({ id: g.id, kind: "Money", icon: "coins", title: g.name, sub: "Savings", date: "9995", go: () => { store.set("currency", g.currency); store.savingsId = g.id; store.moneyView = "savings"; ui.close(); store.go("Money"); } })),
      ...d.notes.filter((n) => n.line && has(n.line)).map((n): Hit => ({ id: n.date, kind: "Notes", icon: "pencil", title: n.line, sub: near(n.date), date: n.date, go: () => day(n.date, "Today") })),
      ...d.letters.filter((l) => l.read && has(l.text)).map((l): Hit => ({ id: l.id, kind: "Notes", icon: "mail", title: l.text.slice(0, 80), sub: `Letter, ${near(l.opensOn)}`, date: l.opensOn, go: () => ui.show({ kind: "letter", letter: l }) })),
    ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  });
  let kinds = $derived([...new Set(hits.map((h) => h.kind))]), shown = $derived(hits.filter((h) => !only || !kinds.includes(only) || h.kind === only));
</script>
<Sheet title="Search" {onclose}>{#snippet children()}
  <!-- svelte-ignore a11y_autofocus --><input type="search" bind:value={q} placeholder="Tasks, events, goals, money, notes" aria-label="Search everything" autofocus enterkeyhint="search" />
  {#if kinds.length > 1}<div class="chips" role="group" aria-label="Show only">{#each kinds as k (k)}<button class="btn" aria-pressed={only === k} onclick={() => (only = only === k ? "" : k)}>{k}</button>{/each}</div>{/if}
  {#if shown.length}<ul class="group">{#each shown.slice(0, 60) as h (h.kind + h.id)}<li><button class="row" onclick={h.go}><span class="dim ic"><Icon name={h.icon} /></span><span class="grow"><b class="cut">{h.title}</b><small class="dim cut">{h.sub}</small></span></button></li>{/each}</ul>{#if shown.length > 60}<p class="dim mid">The first 60 of {shown.length}. Type more to narrow it down.</p>{/if}{:else if q.trim()}<p class="dim">Nothing found for “{q.trim()}”.</p>{/if}
{/snippet}</Sheet>
<style>.ic { line-height: 0; } .grow { display: grid; } .chips .btn { font-size: 15px; padding: 0 14px; }</style>
