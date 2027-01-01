import type { Town } from "@brainy/world/town";

/** How much at the top of the page belongs to the way out and to the map, and how high the words are, in pixels. */
const HEAD = 72;
const TALL = 48;

/** Where the words under what shows the way stand on a page of this height: their middle, their top and their end. Null when it isn't seen. */
export function underOnward(street: Town, high: number) {
  const { onward } = street;
  const at = onward && street.seen(onward.at);
  if (!at || at.y < 0 || at.y > high) return null;
  const top = Math.min(high - TALL, Math.max(HEAD, at.y + onward.low * at.metre));
  return { x: at.x, wide: onward.wide * at.metre, top, end: top + TALL };
}

/** Half of how wide somebody stands, and how high the head is, in metres. */
const BODY = 0.3;
const HIGH = 1.8;
/** How near to the edge of the page the words may come, in pixels. */
const EDGE = 4;

/**
 * How far from the left the words begin: right under what they belong to, inside the page, and beside whoever plays and
 * never over them. Where there is no room for that, they stay where they were.
 */
export function besides(
  at: { x: number; top: number; end: number },
  words: number,
  wide: number,
  who: { x: number; y: number; metre: number } | null,
) {
  const inside = (x: number) => Math.min(wide - words - EDGE, Math.max(EDGE, x));
  const left = inside(at.x - words / 2);
  if (!who) return left;
  const [from, to] = [who.x - BODY * who.metre, who.x + BODY * who.metre];
  const meets = (x: number) => x < to && x + words > from;
  if (at.end < who.y - HIGH * who.metre || at.top > who.y || !meets(left)) return left;
  const beside = inside(at.x < who.x ? from - words : to);
  return meets(beside) ? left : beside;
}
