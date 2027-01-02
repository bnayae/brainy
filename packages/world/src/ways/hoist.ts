import * as T from "three";
import type { Show, Way, WayKind } from "./way";

/** The cage of a lift that stands in the mine itself (mine/hall.ts): here is only the way up in it, with its light. */
class Hoist implements Way {
  readonly group = new T.Group();
  step(_: Show) {}
}

export const kind: WayKind = {
  pictures: [],
  light: "#ffd9a0",
  hole: [1.35, 0.9],
  stand: [0, 1.9],
  tall: { from: [0.2, 1.85, 4.5], to: [0, 1.6, 0], fov: 58 },
  wide: { from: [0.25, 1.9, 4.7], to: [0, 1.5, 0], fov: 46 },
  beyond: 0.4,
  least: 0.9,
  size: [0.95, 0.85],
  opens: 2.2,
  stops: [],
  build: () => new Hoist(),
};
