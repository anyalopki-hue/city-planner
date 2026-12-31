<script lang="ts">
  import { CURRENCIES, parseMoney } from "../../shared/money";
  import type { Currency } from "../../shared/types";
  import { store, uid } from "../store.svelte";
  import { submit, ui } from "../ui.svelte";
  import Seg from "../ui/Seg.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { id, onclose }: { id: string | null; onclose: () => void } = $props();
  // svelte-ignore state_referenced_locally
  const g = store.data.savingsGoals.find((x) => x.id === id);
  let name = $state(g?.name ?? ""), sum = $state(g ? String(g.target / 100) : ""), deadline = $state<string>(g?.deadline ?? ""), currency = $state<Currency>(g?.currency ?? store.currency), bad = $state("");
  function save(close: () => void) { const target = parseMoney(sum); if (!name.trim()) return void (bad = "Say what you are saving for."); if (!target) return void (bad = "Enter an amount, like 500 or 1,200.50."); const key = g?.id ?? uid(), v = { name: name.trim(), target, deadline: deadline || null, currency }; store.act((d) => { const x = d.savingsGoals.find((y) => y.id === key); if (x) Object.assign(x, v); else d.savingsGoals.push({ id: key, ...v }); }, g ? "Saved" : `Saving for ${v.name}`); store.savingsId = key; if (currency !== store.currency) store.set("currency", currency); close(); }
</script>
<Sheet title={g ? "Edit saving" : "Save for something"} {onclose}>{#snippet children(close)}<form onsubmit={submit(() => save(close))}>
  <!-- svelte-ignore a11y_autofocus --><label class="field">What for<input bind:value={name} maxlength="60" autofocus={!g} placeholder="Trip to Japan" /></label><label class="field">How much<input bind:value={sum} inputmode="decimal" maxlength="14" placeholder="3,000" /></label>
  {#if !g}<Seg full label="Currency" options={CURRENCIES.map((c) => [c, c] as const)} value={currency} onpick={(v: Currency) => (currency = v)} />{/if}
  <section><h3>By when, if there is a date</h3><div class="at"><input type="date" bind:value={deadline} aria-label="By when" />{#if deadline}<button type="button" class="btn" onclick={() => (deadline = "")}>No date</button>{/if}</div></section>
  {#if bad}<p class="err" role="alert">{bad}</p>{/if}<button class="btn main wide">{g ? "Save" : "Start saving"}</button>
  {#if g}<button type="button" class="btn warn" onclick={() => { store.act((d) => { d.savingsGoals = d.savingsGoals.filter((x) => x.id !== id); d.savingsEntries = d.savingsEntries.filter((e) => e.goalId !== id); }, `${g.name} deleted`); ui.close(); }}>Delete with its entries</button>{/if}
</form>{/snippet}</Sheet>
<style>form { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); } .at { display: flex; gap: 8px; } .at input { flex: 1; } .at .btn { min-height: 48px; }</style>
