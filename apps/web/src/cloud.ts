import type { Town } from "@brainy/world/town";

/** How much at the top of the page belongs to the way out and to the map, and how high the words are, in pixels. */
const HEAD = 72;
const TALL = 48;

/** Where the words under the cloud stand on a page of this height: their middle, their top and their end. Null when the cloud isn't seen. */
export function underCloud(street: Town, high: number) {
  const { cloud } = street;
  const at = cloud && street.seen(cloud.at);
  if (!at || at.y < 0 || at.y > high) return null;
  const top = Math.min(high - TALL, Math.max(HEAD, at.y + cloud.low * at.metre));
  return { x: at.x, wide: cloud.wide * at.metre, top, end: top + TALL };
}
