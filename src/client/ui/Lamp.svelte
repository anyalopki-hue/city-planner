<script lang="ts">
  import Icon from "./Icon.svelte";
  // The mark of the app: a small window. Dark until something is done, then warm.
  let { on, size = 30, part = 0, tick = true }: { on: boolean; size?: number; part?: number; tick?: boolean } = $props();
</script>
<i class:on style:--s="{size}px" style:--p="{part * 100}%" class:part={!on && part > 0}>{#if on && tick}<Icon name="check" size={size * 0.62} />{/if}</i>
<style>
  i { width: var(--s); height: calc(var(--s) * 1.12); border-radius: calc(var(--s) * .22); flex: none; display: grid; place-items: center; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--text2) 62%, transparent); color: transparent; transition: background .35s, box-shadow .35s, color .2s, transform .5s var(--spring); }
  .part { background: linear-gradient(to top, color-mix(in srgb, var(--accent) 62%, transparent) var(--p), transparent var(--p)); } .on { background: linear-gradient(#f7c987, var(--accent)); box-shadow: inset 0 0 0 1px rgb(120 70 10 / .18); color: var(--on-accent); }
</style>
