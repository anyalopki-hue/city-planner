/** Where the light comes from. tone: 0 day, 0.5 dusk, 1 night; az: from the left (-) or the right (+); up: height in radians. */
export interface Sky { tone: number; az: number; up: number }
const FIXED = { day: 0, dusk: 0.5, night: 1 } as const;
/** Hours and tones. The steps are quick where the title changes from dark to light, so it is never hard to read for long. */
const TONE = [[5, 1], [5.8, 0.9], [6.1, 0.55], [7.2, 0.5], [7.5, 0.14], [8.5, 0], [16, 0], [17.2, 0.14], [17.5, 0.5], [19.4, 0.55], [19.8, 0.9], [21, 1]] as const;
export function skyFor(light: "auto" | keyof typeof FIXED, minutes: number, dark: boolean): Sky {
  if (light !== "auto") { const tone = FIXED[light]; return { tone, az: -0.95 + tone * 0.25, up: tone > 0.72 ? 0.62 : 0.74 - tone * 0.62 }; }
  const h = minutes / 60, i = TONE.findIndex(([t]) => h < t), a = TONE[i - 1], b = TONE[i], t = !a || !b ? 1 : a[1] + ((b[1] - a[1]) * (h - a[0])) / (b[0] - a[0]), tone = dark ? Math.max(0.5, t) : t;
  // The sun crosses the street from morning to evening. At night the moon keeps its place.
  const p = Math.min(1, Math.max(0, (h - 6) / 14)); return tone > 0.7 ? { tone, az: -0.7, up: 0.62 } : { tone, az: -1.12 + p * 2.24, up: 0.3 + 0.5 * Math.sin(Math.PI * p) };
}
export type Fall = "snow" | "petals" | "leaves" | "";
/** What comes down in a month. From May to August the trees are green and nothing falls. */
export const fallOf = (month: number): Fall => (month === 12 || month <= 2 ? "snow" : month <= 4 ? "petals" : month >= 9 ? "leaves" : "");
