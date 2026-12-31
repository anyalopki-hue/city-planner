<script lang="ts">
  import type { Snippet } from "svelte";
  import { calm } from "../store.svelte";
  import Icon from "./Icon.svelte";
  let { title, onclose, children, big = false }: { title: string; onclose: () => void; children: Snippet<[() => void]>; big?: boolean } = $props();
  let el: HTMLDialogElement, closing = false, room = $state("100dvh");
  $effect(() => {
    el.showModal(); document.documentElement.style.overflow = "hidden";
    // Above the iPhone keyboard the visible part of the page is smaller than the window.
    const v = window.visualViewport, fit = () => { if (v) { room = `${Math.round(v.height)}px`; el.style.setProperty("--lift", `${Math.max(0, Math.round(innerHeight - v.height - v.offsetTop))}px`); } }; fit(); v?.addEventListener("resize", fit); v?.addEventListener("scroll", fit);
    return () => { v?.removeEventListener("resize", fit); v?.removeEventListener("scroll", fit); document.documentElement.style.overflow = ""; };
  });
  /** Sheets sink back before they close, also on Escape. */
  async function shut() { if (closing) return; closing = true; if (!calm()) await el.animate([{}, { opacity: 0, transform: "translateY(32px)" }], { duration: 180, easing: "ease-in", fill: "forwards" }).finished; el.close(); }
</script>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog class:big bind:this={el} style:--room={room} {onclose} oncancel={(e) => { e.preventDefault(); void shut(); }} onclick={(e) => { if (e.target === el) void shut(); }} aria-label={title}>
  <div class="body"><header><h2>{title}</h2><button class="icon" aria-label="Close" onclick={shut}><Icon name="close" size={20} /></button></header>{@render children(shut)}</div>
</dialog>
<style>
  dialog { border: 0; padding: 0; background: var(--ground); color: var(--text); width: min(540px, calc(100vw - 32px)); max-height: min(820px, calc(var(--room) - 48px)); margin: auto; border-radius: 28px; overflow: auto; overscroll-behavior: contain; box-shadow: 0 40px 100px -20px rgb(10 10 10 / .45); } .big { width: min(720px, calc(100vw - 32px)); }
  dialog::backdrop { background: rgb(20 19 17 / .38); } .body { padding: 0 24px 24px; display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); }
  header { position: sticky; top: 0; z-index: 2; background: var(--ground); display: flex; justify-content: space-between; align-items: center; padding: 16px 0 8px; margin-bottom: -8px; } header .icon { background: var(--fill); border-radius: 50%; width: 36px; height: 36px; position: relative; } header .icon::after { content: ""; position: absolute; inset: -6px; }
  dialog[open] { animation: up .5s var(--settle); } dialog[open]::backdrop { animation: dim .3s ease; } @keyframes dim { from { opacity: 0; } } @keyframes up { from { opacity: 0; transform: translateY(40px); } }
  @media (max-width: 760px) { dialog, .big { margin: auto auto 0; width: 100vw; max-width: none; max-height: calc(var(--room) - var(--safe-t) - 12px); border-radius: 28px 28px 0 0; bottom: var(--lift, 0); } .body { padding: 0 20px calc(24px + var(--safe-b)); } }
</style>
