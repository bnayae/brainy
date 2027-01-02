import { Vector3 } from "three";
import { MIDDLE } from "../town/globe/ball";
import { BACK, RIGHT } from "../town/globe/eye";
import type { Shot, View } from "../town/live";
import { placeById, type TownPlace } from "../town/places";

const street = placeById("countries") as TownPlace;
/**
 * The street of countries once more, with the globe of the journey in it. All of its files are those of the street, so one
 * who comes from there waits for nothing.
 */
export const journey: TownPlace = {
  ...street,
  id: "journey",
  title: "מסע מסביב לעולם",
  summary: "אונייה, רכבת או מכונית, ומה מביא אותנו בזמן",
  pictures: {
    ...street.pictures,
    earth: new URL("../../assets/town/globe/map.avif", import.meta.url).href,
    case: new URL("../../assets/town/journey/case.avif", import.meta.url).href,
  },
  size: street.size + 340_000,
  globe: undefined,
  hint: undefined,
};
const picture = (name: string) => new URL(`../../assets/town/journey/${name}.avif`, import.meta.url).href;
export const pictures = {
  ship: { tall: picture("ship-tall"), wide: picture("ship-wide") },
  train: { tall: picture("rail-tall"), wide: picture("rail-wide") },
} as const;

/** A point of the floor before the globe: so far to the right of it, and so far towards us. */
export const before = (aside: number, near: number): [x: number, z: number] => {
  const p = MIDDLE.clone().addScaledVector(RIGHT, aside).addScaledVector(BACK, near);
  return [p.x, p.z];
};
const shot = (far: number, high: number, to: number, fov: number, aside = 0): Shot => {
  const from = MIDDLE.clone().addScaledVector(BACK, far).addScaledVector(RIGHT, aside).setY(high);
  const at = MIDDLE.clone().addScaledVector(RIGHT, aside).setY(to);
  return { from: from.toArray(), to: at.toArray(), fov };
};
/** One sees all of the globe and the floor before it. On a wide picture the globe is to the right, and one walks beside it. */
export const view: View = {
  tall: shot(15, 4.8, 2.2, 50),
  wide: shot(13, 5, 2.55, 42, -3.4),
  free: true,
  circles: true,
};
/** The circles that one chooses from, from left to right, and where one waits for them. */
export const floor = {
  three: {
    tall: [before(-1.62, 2.6), before(0, 2.6), before(1.62, 2.6)],
    wide: [before(-8.3, 1), before(-5.6, 1), before(-2.9, 1)],
  },
  two: { tall: [before(-1, 2.6), before(1, 2.6)], wide: [before(-7.2, 1), before(-4.2, 1)] },
  start: { tall: before(-0.9, 4), wide: before(-5.6, 3) },
  /** Where one waits for the circles: behind them, so that none of them is hidden. */
  waits: { tall: before(-2.25, 1.1), wide: before(-5.7, -0.9) },
} as const;
/** Whoever stands still on board looks ahead, as the painting does. */
export const aboard = ({ x, z }: { x: number; z: number }): View => {
  const stand: [number, number, number] = [x, z, Math.atan2(-BACK.x, -BACK.z)];
  return { ...view, circles: undefined, stand: { tall: stand, wide: stand } };
};
/** From where somebody looks at the globe, for what turns towards them. */
export const towardsUs = (tall: boolean) =>
  new Vector3(...view[tall ? "tall" : "wide"].from).sub(MIDDLE).normalize();
