/** Windows of each month building: columns, rows and how far a tier steps back. Day 1 is at the bottom left; what does not fit stands in the crown. */
export type Tier = readonly [cols: number, rows: number, back: number];
export const TIERS: Record<"newyork" | "harbor", readonly (readonly Tier[])[]> = {
  newyork: [[[5, 5, 0], [3, 2, 0.75]], [[4, 7, 0]], [[3, 10, 0]], [[6, 5, 0]], [[5, 4, 0], [4, 2, 0.8], [3, 1, 0.8]], [[5, 6, 0]], [[4, 7, 0], [3, 1, 0.6]], [[5, 6, 0], [1, 1, 0.5]], [[5, 6, 0]], [[6, 4, 0], [4, 1, 0.7], [3, 1, 0.6]], [[3, 10, 0]], [[5, 6, 0]]],
  harbor: [[[4, 7, 0], [3, 1, 0.6]], [[7, 4, 0]], [[3, 10, 0], [1, 1, 0.4]], [[5, 6, 0]], [[5, 5, 0], [3, 2, 1]], [[6, 5, 0]], [[3, 10, 0], [1, 1, 0.4]], [[6, 4, 0], [5, 1, 0.7], [2, 1, 0.8]], [[5, 6, 0]], [[4, 6, 0], [4, 1, 0.8], [3, 1, 0.8]], [[6, 5, 0]], [[5, 6, 0], [1, 1, 0.5]]],
};
