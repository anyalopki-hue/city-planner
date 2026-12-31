<script lang="ts">
  import { CURRENCIES, parseMoney } from "../../shared/money";
  import type { Currency, Txn } from "../../shared/types";
  import { store, uid } from "../store.svelte";
  import { submit, ui } from "../ui.svelte";
  import Seg from "../ui/Seg.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { txn: t, way, onclose }: { txn: Txn | null; way?: "in" | "out"; onclose: () => void } = $props();
  // svelte-ignore state_referenced_locally
  let kind = $state<"in" | "out">(t?.kind ?? way ?? "out"), title = $state(t?.title ?? ""), sum = $state(t ? String(t.amount / 100) : ""), date = $state(t?.date ?? (store.day < store.today && store.screen === "Money" ? store.day : store.today)), currency = $state<Currency>(t?.currency ?? store.currency), bad = $state("");
  // Names used before come first, so the same thing keeps the same name.
  let names = $derived([...new Set(store.data.txns.filter((x) => x.kind === kind).sort((a, b) => (a.date < b.date ? 1 : -1)).map((x) => x.title))].slice(0, 6));
  function save(close: () => void) { const amount = parseMoney(sum); if (!amount) return void (bad = "Enter an amount, like 50 or 1,200.50."); if (!title.trim()) return void (bad = kind === "in" ? "Say where it came from." : "Say what it was for."); if (!date || date > store.today) return void (bad = "Choose today or a day before."); const v = { kind, title: title.trim(), amount, date, currency }; store.act((d) => { const x = t && d.txns.find((y) => y.id === t.id); if (x) Object.assign(x, v); else d.txns.push({ id: uid(), ...v }); }, t ? "Entry saved" : kind === "in" ? "Income added" : "Spending added"); if (currency !== store.currency) store.set("currency", currency); close(); }
  function drop() { store.act((d) => { const b = t!.billId && d.bills.find((x) => x.id === t!.billId); if (b) b.paidIn = b.paidIn.filter((m) => m !== t!.date.slice(0, 7)); d.txns = d.txns.filter((x) => x.id !== t!.id); }, t!.billId ? "Entry deleted, the payment is open again" : "Entry deleted"); ui.close(); }
</script>
<Sheet title={t ? "Edit entry" : kind === "in" ? "Income" : "Spending"} {onclose}>{#snippet children(close)}<form onsubmit={submit(() => save(close))}>
  {#if !t?.billId}<Seg full label="Kind" options={[["in", "Income"], ["out", "Spending"]]} value={kind} onpick={(v: typeof kind) => (kind = v)} />{/if}
  <!-- svelte-ignore a11y_autofocus --><div class="sum"><input class="big" bind:value={sum} inputmode="decimal" placeholder="0" aria-label="Amount" autofocus={!t} maxlength="14" /><Seg label="Currency" options={CURRENCIES.map((c) => [c, c] as const)} value={currency} onpick={(v: Currency) => (currency = v)} /></div>
  <label class="field">{kind === "in" ? "From" : "What for"}<input bind:value={title} maxlength="60" placeholder={kind === "in" ? "Salary" : "Groceries"} /></label>{#if names.length && !t}<div class="chips">{#each names as n (n)}<button type="button" class="btn" onclick={() => (title = n)}>{n}</button>{/each}</div>{/if}
  <label class="field">Day<input type="date" bind:value={date} max={store.today} /></label>
  {#if bad}<p class="err" role="alert">{bad}</p>{/if}<button class="btn main wide">{t ? "Save" : "Add"}</button>{#if t}<button type="button" class="btn warn" onclick={drop}>Delete entry</button>{/if}
</form>{/snippet}</Sheet>
<style>form { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); } .sum { display: flex; align-items: center; gap: 12px; } .big { height: 60px; font-size: 32px; font-weight: 640; letter-spacing: -.02em; flex: 1; } .chips { margin-top: -10px; } .chips .btn { font-size: 15px; padding: 0 14px; } .sum :global(button) { padding: 0 9px; }</style>
