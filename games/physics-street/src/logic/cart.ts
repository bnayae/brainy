/**
 * A cart on rails that the air of a balloon pushes. Simplified: it is pushed equally hard until the balloon is empty,
 * and then the rails slow it down a little, whatever it weighs.
 */
export interface Load {
  /** How many stones lie in it. */
  stones: number;
  /** A big balloon pushes as hard as a small one, and for longer: there is more air in it. */
  big: boolean;
  /** Something stands behind the mouth. It pushes only its own air, so nothing here asks for it. */
  wall: boolean;
}
/** How heavy it is, next to the empty one. */
const mass = (stones: number) => 1 + 0.08 * stones;
/** What the balloon does to the empty one, in metres for every second and second, and for how long. */
const PUSH = 0.72;
const LASTS = { big: 1.4, small: 0.95 };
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
/** What it does once the mouth is open. */
export function rolls({ stones, big }: Pick<Load, "stones" | "big">): Roll {
  const lasts = big ? LASTS.big : LASTS.small;
  const faster = PUSH / mass(stones) - SLOWS;
  const fast = faster * lasts;
  const pushed = (faster * lasts ** 2) / 2;
  const stops = lasts + fast / SLOWS;
  const at = (s: number) => {
    const t = Math.min(stops, Math.max(0, s));
    if (t <= lasts) return (faster * t * t) / 2;
    return pushed + fast * (t - lasts) - (SLOWS * (t - lasts) ** 2) / 2;
  };
  return { lasts, stops, far: at(stops), at };
}
