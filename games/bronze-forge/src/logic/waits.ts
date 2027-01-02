/** What waits at the bench for whoever walks around. fresh: nothing was begun. whole: the giant is. */
export const waits = ["test", "held", "missed", "begun", "placed", "whole", "fresh"] as const;
/** asks: where metal comes from. ore: stones were brought. Both are the same for every material (packs/origin.json). */
export type Waits = (typeof waits)[number] | "asks" | "ore";
