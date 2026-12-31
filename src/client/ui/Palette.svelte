<script lang="ts">
  import { COLORS } from "../../shared/colors";
  let { value, onpick }: { value: string | undefined; onpick: (id: string) => void } = $props();
</script>
<div class="p" role="group" aria-label="Colour">{#each COLORS as c (c.id)}<button type="button" aria-label="Colour: {c.name}" aria-pressed={value === c.id} onclick={() => onpick(c.id)}><i style:background={c.hex}></i></button>{/each}</div>
<style>.p { display: grid; grid-template-columns: repeat(8, 1fr); } button { height: 46px; display: grid; place-items: center; } i { width: 30px; height: 30px; border-radius: 50%; transition: transform .4s var(--spring), box-shadow .2s; } [aria-pressed="true"] i { box-shadow: 0 0 0 3px var(--ground), 0 0 0 5px var(--text); transform: scale(.88); }</style>
