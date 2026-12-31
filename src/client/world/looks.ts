/** Looks are building materials. The light of the day is separate and the same for all of them. */
export interface Look { id: string; name: string; swatch: [string, string]; pal: Record<Slot, string> }
const SLOTS = ["stone", "trim", "dark", "metal", "roof", "pave", "quay", "blossom", "leaf", "amber", "bark", "far", "pale", "wood", "smoke", "lamp"] as const;
export type Slot = (typeof SLOTS)[number];
/** Roughness and metalness never change between looks. */
export const ROUGH = [0.82, 0.74, 0.6, 0.42, 0.92, 0.8, 0.9, 0.9, 0.85, 0.85, 0.95, 1, 0.72, 0.8, 0.12, 0.4], METAL = [0, 0, 0, 0.55, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.25, 0];
const plants = { blossom: "#d9c0b8", leaf: "#6f7f5a", amber: "#a98350", bark: "#5a4c40", lamp: "#e9e2d2" };
export const LOOKS: Look[] = [
  { id: "limestone", name: "Limestone", swatch: ["#d8cdb9", "#75604a"], pal: { ...plants, stone: "#cfc3ae", trim: "#e2dacb", dark: "#5a5753", metal: "#6a5a48", roof: "#918c83", pave: "#b4ada0", quay: "#9c9486", far: "#c3bfb7", pale: "#e9e5dc", wood: "#a5826a", smoke: "#4a4a48" } },
  { id: "brick", name: "Brick", swatch: ["#a2614b", "#4c433e"], pal: { ...plants, stone: "#a96a54", trim: "#dccdb9", dark: "#4d4440", metal: "#4a433d", roof: "#857a71", pave: "#ada397", quay: "#938679", far: "#c4bbb2", pale: "#d8c3ad", wood: "#8a4c3b", smoke: "#403a37" } },
  { id: "copper", name: "Verdigris", swatch: ["#d3d2c8", "#6f9484"], pal: { ...plants, stone: "#c9c8bd", trim: "#e0dfd5", dark: "#64897a", metal: "#7fa292", roof: "#7f9488", pave: "#acaca1", quay: "#8f938a", far: "#bcc3bd", pale: "#e4e5dd", wood: "#93877a", smoke: "#3f4c47" } },
  { id: "slate", name: "Slate", swatch: ["#98a0a6", "#3b4147"], pal: { ...plants, stone: "#a3a9ad", trim: "#cfd3d5", dark: "#444a50", metal: "#8d8f90", roof: "#7c8287", pave: "#a5a8a9", quay: "#84898c", far: "#b9bfc4", pale: "#dddfe0", wood: "#6d6f73", smoke: "#3a4046" } },
];
export const colors = (l: Look) => SLOTS.map((s) => l.pal[s]);

type Three<T> = [T, T, T];
/** Noon, dusk, night. Sky colours run from the top down to the horizon. */
export const LIGHT = {
  sky: [["#98a8b3", "#bcc6cb", "#dbdedc", "#eeebe5"], ["#5a656e", "#888e92", "#bdb0a6", "#e8d5c0"], ["#101419", "#191f25", "#282e34", "#3d4348"]] as Three<string[]>,
  sun: ["#fff1dc", "#ffd5ae", "#b9c8dc"] as Three<string>, sunPower: [3.0, 1.7, 0.7] as Three<number>, env: [1.35, 1.1, 0.95] as Three<number>, deep: ["#5d6f76", "#39434b", "#0a0e12"] as Three<string>, haze: ["#dfe0dc", "#c9b8aa", "#2a3239"] as Three<string>, exposure: [0.98, 1.02, 1.25] as Three<number>, lobby: [0.1, 0.55, 0.8] as Three<number>,
};
export const WARM = "#ffcb8e";
