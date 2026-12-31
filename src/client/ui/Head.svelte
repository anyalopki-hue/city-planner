<script lang="ts">
  import type { Snippet } from "svelte";
  import { store } from "../store.svelte";
  import { ui } from "../ui.svelte";
  import Icon from "./Icon.svelte";
  let { title, sub = "", children }: { title: string; sub?: string; children?: Snippet } = $props();
  let width = $state(innerWidth), wide = $derived(width >= 1000);
</script>
<svelte:window bind:innerWidth={width} />
<header class="top">
  <div class="words"><h1>{title}</h1>{#if sub}<p aria-live="polite">{sub}</p>{/if}{@render children?.()}</div>
  <div class="pill glass" class:dry={wide}>
    {#if wide}<button class="icon" aria-label="Add" onclick={() => ui.show({ kind: "add" })}><Icon name="plus" /></button>{/if}
    <button class="icon" aria-label="Search" onclick={() => ui.show({ kind: "search" })}><Icon name="search" /></button><button class="icon" aria-label="Settings" onclick={() => ui.show({ kind: "settings" })}><Icon name="gear" /></button>
  </div>
</header>
<style>
  .words { display: grid; gap: 4px; justify-items: start; } .pill { display: flex; border-radius: 22px; flex: none; color: var(--sky-ink); } .pill.dry { color: var(--text); } .icon { border-radius: 22px; }
</style>
