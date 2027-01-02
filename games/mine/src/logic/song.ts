/** The three tunnels, from the one without any gas to the one where it hides. */
export type Tunnel = 0 | 1 | 2;
/** So many notes she sings where the air is good. */
export const NOTES = 8;
/** One step closer to the gas, and she sings half of it. Where the wind went through she sings all of it again. */
export const notes = (at: Tunnel, clean = false) => (clean ? NOTES : NOTES / 2 ** at);
