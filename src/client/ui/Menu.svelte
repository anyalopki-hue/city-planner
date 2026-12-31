<script lang="ts">
  import { calm } from "../store.svelte";
  import { type Menu, ui } from "../ui.svelte";
  import Icon from "./Icon.svelte";
  let { menu }: { menu: Menu } = $props();
  let el = $state<HTMLDialogElement>(), box = $state({ x: 0, y: 0, up: false, ready: false });
  $effect(() => {
    const d = el; if (!d) return; d.showModal(); const w = d.offsetWidth, h = d.offsetHeight, up = menu.y + h + 24 > innerHeight && menu.y > innerHeight / 2;
    box = { x: Math.max(12, Math.min(innerWidth - w - 12, menu.x - w * 0.3)), y: Math.max(12, Math.min(innerHeight - h - 12, up ? menu.y - h - 10 : menu.y + 10)), up, ready: true }; d.querySelector<HTMLElement>("li button:not(:disabled)")?.focus({ preventScroll: true });
  });
  const shut = () => { if (ui.menu === menu) ui.menu = null; };
  function keys(e: KeyboardEvent) { const by = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0; if (!by) return; e.preventDefault(); const list = [...el!.querySelectorAll<HTMLElement>("li button:not(:disabled)")], i = list.indexOf(document.activeElement as HTMLElement); list[(i + by + list.length) % list.length]?.focus(); }
</script>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={el} aria-label={menu.title} class:up={box.up} class:ready={box.ready} class:calm={calm()} style:left="{box.x}px" style:top="{box.y}px" onclose={shut} onkeydown={keys} onclick={(e) => { if (e.target === el) shut(); }}>
  <h3 class="cut">{menu.title}</h3>
  <ul>{#each menu.items as i (i.name)}<li><button class:warn={i.warn} disabled={i.off} onclick={() => { shut(); i.run(); }}><Icon name={i.icon} size={20} /><span>{i.name}</span></button></li>{/each}</ul>
</dialog>
<style>
  dialog { position: fixed; margin: 0; border: 0; padding: 6px; width: 264px; max-width: calc(100vw - 24px); border-radius: 22px; background: var(--raise); color: var(--text); box-shadow: 0 24px 60px -12px rgb(10 10 10 / .45), 0 0 0 .5px var(--line); visibility: hidden; transform-origin: 30% 0; } .ready { visibility: visible; animation: grow .42s var(--spring); } .up { transform-origin: 30% 100%; }
  dialog::backdrop { background: rgb(20 19 17 / .22); animation: dim .2s ease; } @keyframes grow { from { transform: scale(.72); opacity: 0; } } @keyframes dim { from { opacity: 0; } }
  h3 { padding: 9px 12px 7px; } button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 46px; padding: 0 12px; border-radius: 16px; font-size: 16px; font-weight: 500; } button:active, button:focus-visible { background: var(--fill); outline: none; } @media (hover: hover) { button:hover:not(:disabled) { background: var(--fill); } } .warn { color: var(--late); }
</style>
