/**
 * The plumage that every bird wears, painted feather by feather (model/birds/plumage.mjs). It holds no colours, since those
 * come from the coat: how light a spot is (r), in which feather it lies (g, b: where the tip of that feather is, along and
 * across), and whether there is anything at all (a), so that a row on a wing ends in feathers and not in a line.
 */
export const plumage = new URL("../../assets/birds/plumage.avif", import.meta.url).href;
/** How high it is, and where each part of it lies: from which line of it to which. */
export const PAGE = 1024;
export const PARTS = {
  above: [0, 320],
  below: [320, 640],
  body: [640, 840],
  quill: [840, 930],
  head: [934, 1024],
} as const;
