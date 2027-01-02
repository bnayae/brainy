/** What waits at the bench for whoever walks around. fresh: nothing was begun. whole: the giant is. */
export const waits = ["test", "held", "missed", "begun", "placed", "whole", "fresh"] as const;
export type Waits = (typeof waits)[number];
