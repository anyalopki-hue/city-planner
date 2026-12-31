<script lang="ts">
  import { daysInMonth, makeDay } from "../../shared/dates";
  import { MOODS, store } from "../store.svelte";
  import { stage } from "../world/stage.svelte";
  import { TIERS } from "../world/tiers";
  // One month as a drawn front: the same plan of windows as in 3D, day 1 at the bottom left.
  let { year, month, close = false }: { year: number; month: number; /** Fill the space with this one house. */ close?: boolean } = $props();
  const X = 11, Y = 14;
  let plan = $derived.by(() => {
    const all = daysInMonth(year, month), tiers = TIERS[store.prefs.city][month - 1]!, wide = tiers[0]![0], out: { d: string; x: number; y: number }[] = [], walls: { x: number; y: number; w: number; h: number }[] = []; let n = 1, row = 0;
    const lay = (cols: number, rows: number) => { const from = row; for (let r = 0; r < rows && n <= all; r++, row++) for (let c = 0; c < cols && n <= all; c++, n++) out.push({ d: makeDay(year, month, n), x: ((wide - cols) / 2 + c) * X, y: -(row + 1) * Y }); if (row > from) walls.push({ x: ((wide - cols) / 2) * X - 2, y: -row * Y - 2, w: cols * X + 4, h: (row - from) * Y + 3 }); };
    for (const [c, r] of tiers) lay(c, r); while (n <= all) lay(Math.min(all - n + 1, Math.max(1, tiers.at(-1)![0] - 1)), 1); return { out, walls, wide, rows: row };
  });
  function fill(d: string) {
    if (stage.preview) return "var(--accent)"; if (d > (stage.playing ?? store.today)) return "var(--w0)";
    if (stage.moods) { const m = store.data.notes.find((n) => n.date === d)?.mood ?? -1; return m < 0 ? "var(--w0)" : MOODS[m]!.color; }
    const s = store.book.share(d); return s === 1 ? "var(--accent)" : store.book.dayOff(d) ? "var(--w-rest)" : s ? `color-mix(in srgb, var(--accent) ${Math.round(20 + s * 45)}%, var(--w0))` : "var(--w0)";
  }
</script>
<svg viewBox="-4 {-(close ? plan.rows + 0.4 : 13) * Y} {7 * X + 8} {(close ? plan.rows + 0.4 : 13) * Y + 3}" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><g transform="translate({((7 - plan.wide) * X) / 2} 0)">
  {#each plan.walls as w}<rect class="wall" x={w.x} y={w.y} width={w.w} height={w.h} rx="1" />{/each}{#each plan.out as o (o.d)}<rect x={o.x + 1.5} y={o.y + 1.5} width={X - 3} height={Y - 4} rx="1" style:fill={fill(o.d)} class:now={o.d === store.today} />{/each}</g></svg>
<style>
  svg { display: block; width: 100%; height: 100%; --w0: color-mix(in srgb, var(--text) 13%, var(--raise)); --w-rest: color-mix(in srgb, #9fb6c4 70%, var(--raise)); } .wall { fill: color-mix(in srgb, var(--text) 7%, var(--raise)); } rect { transition: fill .4s; } .now { stroke: var(--text); stroke-width: 1.2; }
</style>
