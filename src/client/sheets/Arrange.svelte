<script lang="ts">
  import { flip } from "svelte/animate";
  import { BLOCKS } from "../../shared/types";
  import { BLOCK_NAMES, hideBlock, moveBlock } from "../menus";
  import { calm, store } from "../store.svelte";
  import Icon from "../ui/Icon.svelte";
  import Sheet from "../ui/Sheet.svelte";
  let { onclose }: { onclose: () => void } = $props();
  let s = $derived(store.data.settings), seen = $derived(s.blocks.filter((b) => !s.hidden.includes(b))), away = $derived(s.blocks.filter((b) => s.hidden.includes(b)));
</script>
<Sheet title="Your Today screen" {onclose}>{#snippet children()}
  <ul class="group">{#each seen as b, i (b)}<li animate:flip={{ duration: calm() ? 0 : 320 }}><div class="row"><b class="grow">{BLOCK_NAMES[b]}</b><button class="icon" aria-label="Move {BLOCK_NAMES[b]} up" disabled={!i} onclick={() => moveBlock(b, -1)}><Icon name="up" size={20} /></button><button class="icon" aria-label="Move {BLOCK_NAMES[b]} down" disabled={i === seen.length - 1} onclick={() => moveBlock(b, 1)}><Icon name="down" size={20} /></button><button class="icon" aria-label="Hide {BLOCK_NAMES[b]}" onclick={() => hideBlock(b, true)}><Icon name="hide" size={20} /></button></div></li>{/each}</ul>
  {#if away.length}<section><h3>Hidden</h3><ul class="group">{#each away as b (b)}<li><div class="row"><b class="grow dim">{BLOCK_NAMES[b]}</b><button class="link" onclick={() => hideBlock(b, false)}>Show</button></div></li>{/each}</ul></section>{/if}
  <p class="dim mid">Hiding a block keeps everything in it.</p>{#if s.hidden.length || BLOCKS.some((b, i) => s.blocks[i] !== b)}<button class="btn" onclick={() => store.act((d) => { d.settings.blocks = [...BLOCKS]; d.settings.hidden = []; })}>Back to the usual order</button>{/if}
{/snippet}</Sheet>
<style>.row { padding: 4px 8px 4px 16px; gap: 0; } li { background: var(--raise); } .link { padding: 0 8px; }</style>
