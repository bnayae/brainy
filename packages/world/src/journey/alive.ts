import * as T from "three";
import { type Air, Bird } from "../birds/bird";
import { plumage } from "../birds/plumage";
import type { Rides } from "./ride";
import { Dive } from "./sea/dive";

/** What lives outside of a painting, in front of it: nothing that is alive is painted there, since it would stand still. */
const whale = new URL("../../assets/town/journey/sea/grey-whale.avif", import.meta.url).href;
export const aliveFiles: Record<Rides, readonly string[]> = { ship: [plumage, whale], train: [plumage] };

/** Where something is in a painting, from its left and its top, and how far away from us it is, in metres. */
type Spot = readonly [x: number, y: number, deep: number];
interface Flies {
  kind: "gull" | "eagle";
  size: number;
  tall: Spot;
  wide: Spot;
  /** Half of how wide its rounds are, and how far away from us they go. */
  rounds: readonly [wide: number, deep: number, seconds: number];
  /** It is at another place of its round than the others. */
  later: number;
}
const SEA: Air = { sky: "#8fc4ec", ground: "#5f92b8", far: "#c9dfe6" };
const HILLS: Air = { sky: "#9db9d8", ground: "#a9a180", far: "#c3c6c0" };
const birds: Record<Rides, readonly Flies[]> = {
  ship: [
    {
      kind: "gull",
      size: 0.72,
      tall: [0.68, 0.36, 19],
      wide: [0.64, 0.17, 17],
      rounds: [2.1, 5, 13],
      later: 0,
    },
    {
      kind: "gull",
      size: 0.7,
      tall: [0.36, 0.42, 34],
      wide: [0.42, 0.24, 30],
      rounds: [3.4, 8, 15],
      later: 31,
    },
    {
      kind: "gull",
      size: 0.7,
      tall: [0.74, 0.45, 52],
      wide: [0.78, 0.3, 46],
      rounds: [4.5, 9, 16],
      later: 77,
    },
  ],
  train: [
    {
      kind: "eagle",
      size: 1.08,
      tall: [0.63, 0.3, 30],
      wide: [0.6, 0.2, 26],
      rounds: [3.6, 9, 19],
      later: 0,
    },
  ],
};
const DIVES: { tall: Spot; wide: Spot } = { tall: [0.24, 0.523, 36], wide: [0.25, 0.447, 30] };

/** How the painting is looked at now. */
export interface Looks {
  tall: boolean;
  /** How wide the painting is next to its height, where its lines meet, and how far one sees up in all of it at 1 metre. */
  shape: number;
  ends: readonly [x: number, y: number];
  lens: number;
}
export class Alive {
  /** It stands where the eye is, and looks as the eye does. */
  readonly group = new T.Group();
  readonly #birds: { bird: Bird; way: Flies }[];
  readonly #dive: Dive | null = null;

  /** `side`: how far the eye is turned. */
  constructor(by: Rides, files: ReadonlyMap<string, T.Texture>, side: number) {
    this.group.rotation.y = side;
    const turned = (x: number, y: number, z: number) =>
      new T.Vector3(x, y, z).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), side);
    this.#birds = birds[by].map((way) => {
      const [wide, deep, round] = way.rounds;
      const bird = new Bird(way.kind, {
        sun: turned(-0.5, 0.75, 0.45),
        air: by === "ship" ? SEA : HILLS,
        size: way.size,
        order: -5,
        thick: way.size * 0.006,
        ride: { wide, deep, round },
      });
      bird.plumage = files.get(plumage) as T.Texture;
      this.group.add(bird.group);
      return { bird, way };
    });
    if (by !== "ship") return;
    this.#dive = new Dive(files.get(whale) as T.Texture, turned(-0.5, 0.75, 0.45));
    this.group.add(this.#dive.group);
  }
  step(dt: number, time: number, calm: boolean, o: Looks) {
    const which = o.tall ? "tall" : "wide";
    const put = (to: T.Object3D, [x, y, deep]: Spot) =>
      to.position.set(((x - o.ends[0]) * o.shape * deep) / o.lens, ((o.ends[1] - y) * deep) / o.lens, -deep);
    for (const { bird, way } of this.#birds) {
      put(bird.group, way[which]);
      const f = bird.step(calm ? 3 + way.later : time + way.later);
      bird.haze = Math.min(0.5, Math.max(0, (way[which][2] - f.at[2] - 12) * 0.006));
    }
    if (!this.#dive) return;
    put(this.#dive.group, DIVES[which]);
    this.#dive.step(dt, time, calm);
  }
  dispose() {
    this.group.removeFromParent();
    for (const { bird } of this.#birds) bird.dispose();
    this.#dive?.dispose();
  }
}
