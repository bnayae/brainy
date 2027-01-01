/** The paints of the hall of skeletons (paint.ts). The file of its shapes names them by their number here. */
export const kinds = [
  "blocks",
  "slab",
  "iron",
  "brass",
  "wood",
  "flame",
  "bone",
  "folds",
  "muscle",
  "vessel",
  "enamel",
] as const;
export type Kind = (typeof kinds)[number];
