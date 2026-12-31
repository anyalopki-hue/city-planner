/** Eight quiet pigments for habits, counters and events. The amber of the windows is not among them: it only means "done". */
export const COLORS = [
  { id: "stone", name: "Stone", hex: "#8d8a83" }, { id: "clay", name: "Clay", hex: "#b5694d" }, { id: "rose", name: "Rose", hex: "#b56e82" }, { id: "plum", name: "Plum", hex: "#86698f" },
  { id: "lake", name: "Lake", hex: "#4f86a0" }, { id: "sea", name: "Sea", hex: "#4a8f88" }, { id: "moss", name: "Moss", hex: "#728c55" }, { id: "sand", name: "Sand", hex: "#a98a55" },
] as const;
export type ColorId = (typeof COLORS)[number]["id"];
export const isColor = (v: unknown): v is ColorId => COLORS.some((c) => c.id === v);
export const hexOf = (id: string | undefined) => COLORS.find((c) => c.id === id)?.hex ?? COLORS[0].hex;
/** An event without a colour of its own takes one from its name: the same name always looks the same. */
export function colorOf(e: { title: string; color?: string }) { if (isColor(e.color)) return hexOf(e.color); let n = 7; for (const ch of e.title.trim().toLowerCase()) n = (n * 31 + ch.codePointAt(0)!) % 9973; return COLORS[1 + (n % (COLORS.length - 1))]!.hex; }
