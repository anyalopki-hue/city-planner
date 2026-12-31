<script lang="ts">
  import { monthKey } from "../../shared/dates";
  import { CURRENCIES, parseMoney } from "../../shared/money";
  import type { Currency } from "../../shared/types";
  import { store, uid } from "../store.svelte";
  import { submit, ui } from "../ui.svelte";
  import Seg from "../ui/Seg.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { id, onclose }: { id: string | null; onclose: () => void } = $props();
  // svelte-ignore state_referenced_locally
  const b = store.data.bills.find((x) => x.id === id);
  let title = $state(b?.title ?? ""), sum = $state(b ? String(b.amount / 100) : ""), day = $state<number | null>(b?.day ?? 1), currency = $state<Currency>(b?.currency ?? store.currency), bad = $state("");
  function save(close: () => void) { const amount = parseMoney(sum); if (!title.trim()) return void (bad = "Give the payment a name."); if (!amount) return void (bad = "Enter an amount, like 50 or 1,200.50."); if (!day || !Number.isInteger(day) || day < 1 || day > 31) return void (bad = "The day is a number from 1 to 31."); const v = { title: title.trim(), amount, day, currency }; store.act((d) => { const x = d.bills.find((y) => y.id === id); if (x) Object.assign(x, v); else d.bills.push({ id: uid(), ...v, from: monthKey(store.today), paidIn: [] }); }, b ? "Payment saved" : "Payment added"); if (currency !== store.currency) store.set("currency", currency); close(); }
</script>
<Sheet title={b ? "Edit payment" : "Monthly payment"} {onclose}>{#snippet children(close)}<form onsubmit={submit(() => save(close))}>
  <!-- svelte-ignore a11y_autofocus --><label class="field">Name<input bind:value={title} maxlength="60" autofocus={!b} placeholder="Rent" /></label>
  <div class="two"><label class="field">Amount<input bind:value={sum} inputmode="decimal" maxlength="14" /></label><label class="field">Day of the month<input type="number" bind:value={day} min="1" max="31" inputmode="numeric" /></label></div>
  {#if !b}<Seg full label="Currency" options={CURRENCIES.map((c) => [c, c] as const)} value={currency} onpick={(v: Currency) => (currency = v)} />{/if}
  {#if day && day > 28}<p class="dim mid">In shorter months it falls on the last day.</p>{/if}{#if bad}<p class="err" role="alert">{bad}</p>{/if}<button class="btn main wide">{b ? "Save" : "Add payment"}</button>
  {#if b}<button type="button" class="btn warn" onclick={() => { store.act((d) => { d.bills = d.bills.filter((x) => x.id !== id); }, `${b.title} deleted. Paid entries stay.`); ui.close(); }}>Delete payment</button>{/if}
</form>{/snippet}</Sheet>
<style>form { display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); }</style>
