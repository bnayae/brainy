/**
 * A cart on rails that the air of a balloon pushes. Simplified: it is pushed equally hard until the balloon is empty,
 * and then the rails slow it down a little, whatever it weighs.
 */
export type Cart = "empty" | "full";
/** How heavy each of them is, next to the empty one. */
const MASS: Record<Cart, number> = { empty: 1, full: 1.5 };
/** What the balloon does to the empty one, in metres for every second and second, and for how long. */
const PUSH = 0.72;
const LASTS = 1.4;
/** How much the rails hold it back. */
const SLOWS = 0.29;

export interface Roll {
  /** In seconds: how long the air comes out, and when the cart stands still again. */
  lasts: number;
  stops: number;
  /** In metres, to the other side of the air. */
  far: number;
  /** How far it is after so many seconds. */
  at(seconds: number): number;
}
/** What it does once the mouth is open. Nothing that stands behind the mouth is asked for: it pushes only its own air. */
export function rolls(cart: Cart): Roll {
  const faster = PUSH / MASS[cart] - SLOWS;
  const fast = faster * LASTS;
  const pushed = (faster * LASTS ** 2) / 2;
  const stops = LASTS + fast / SLOWS;
  const at = (s: number) => {
    const t = Math.min(stops, Math.max(0, s));
    if (t <= LASTS) return (faster * t * t) / 2;
    return pushed + fast * (t - LASTS) - (SLOWS * (t - LASTS) ** 2) / 2;
  };
  return { lasts: LASTS, stops, far: at(stops), at };
}
