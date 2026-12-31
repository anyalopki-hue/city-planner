<script lang="ts">
  import { longDate, yearOf } from "../../shared/dates";
  import type { Letter } from "../../shared/types";
  import { store } from "../store.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { letter: l, onclose }: { letter: Letter; onclose: () => void } = $props();
  const done = () => { if (!l.read) store.act((d) => { const x = d.letters.find((y) => y.id === l.id); if (x) x.read = true; }); onclose(); };
</script>
<Sheet title="From you" onclose={done}>{#snippet children(close)}<p class="dim">Written on {longDate(l.writtenOn)}, {yearOf(l.writtenOn)}</p><p class="text">{l.text}</p><button class="btn main wide" onclick={close}>Keep it</button><p class="dim mid">Read letters stay under Calendar, Write a letter.</p>{/snippet}</Sheet>
<style>.text { font-size: 20px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }</style>
