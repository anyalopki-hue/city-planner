<script lang="ts" generics="T extends string">
  let { options, value, label, onpick, full = false }: { options: readonly (readonly [T, string])[]; value: T; label: string; onpick: (v: T) => void; full?: boolean } = $props();
  let el: HTMLElement, knob = $state({ x: 0, w: 0 }), W = $state(0);
  $effect(() => { void value; void W; void options; const b = el.querySelector<HTMLElement>("[aria-pressed='true']"); if (b) knob = { x: b.offsetLeft, w: b.offsetWidth }; });
  $effect(() => { void document.fonts?.ready.then(() => W++); });
</script>
<div class="seg" class:full role="group" aria-label={label} bind:this={el} bind:clientWidth={W}><i style:transform="translateX({knob.x}px)" style:width="{knob.w}px"></i>{#each options as [id, name] (id)}<button type="button" aria-pressed={id === value} onclick={() => onpick(id)}>{name}</button>{/each}</div>
<style>
  .seg { position: relative; display: inline-flex; padding: 3px; border-radius: 14px; max-width: 100%; background: var(--fill); } .full { display: flex; } .full button { flex: 1; padding: 0 4px; text-align: center; }
  i { position: absolute; left: 0; top: 3px; bottom: 3px; border-radius: 11px; background: var(--raise); box-shadow: 0 1px 4px rgb(20 18 14 / .12); transition: transform .5s var(--spring), width .4s var(--settle); } :global(.dark) i { background: #45484a; }
  button { position: relative; height: 38px; min-width: 44px; padding: 0 16px; border-radius: 11px; font-weight: 550; font-size: 15px; white-space: nowrap; color: var(--text2); transition: color .2s; } button::after { content: ""; position: absolute; inset: -3px 0; } [aria-pressed="true"] { color: var(--text); }
  @media (max-width: 360px) { button { font-size: 14px; padding: 0 8px; } }
</style>
