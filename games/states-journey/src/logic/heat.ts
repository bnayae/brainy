/**
 * Heat is counted in blocks: one is what melts a block of ice. The same amount comes back when the block freezes again
 * (334 kJ for every kilogram, both ways), so nothing of it is lost between the lake and the snow.
 */
export const FULL = 12;

/** What is in the lantern after this many blocks froze beside it. It can't hold more than it holds. */
export const freeze = (has: number, blocks: number) => Math.min(FULL, has + Math.max(0, blocks));
/** What is left after it was given to something cold. */
export const give = (has: number, heat: number) => Math.max(0, has - Math.max(0, heat));
