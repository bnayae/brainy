import * as T from "three";
import { Far } from "./far";
import { type Kit, soft } from "./kit";
import type { Show, Step, Way, WayKind } from "./way";

/**
 * Into the yard of chalk, through the board of the café. It is a secret: the board is only a board, until somebody has
 * worked out what is asked on it (`Ways.door`). Then it swings open like a door. Its chalk belongs to who writes on it
 * (town/plays/cafe.ts), and so that one turns the leaf. Here is what lies behind it.
 */
const LARGE = 3.2;
/** The written face of the board, as large as it stands there: how wide and high, where its middle is, and how it leans. */
export const SLATE = {
  wide: 1.075 * LARGE,
  high: 1.37 * LARGE,
  up: 0.945 * LARGE,
  out: 0.222 * LARGE,
  lean: -0.17,
} as const;
/** When the feet are over its lower edge, and when they touch the ground on the other side, as parts of the way through. */
const [IN, OUT] = [0.46, 0.7];
/** How high that edge is, and how far behind the board one lands. */
const EDGE = 1;
const LANDS = 1.6;

class Slate implements Way {
  readonly group = new T.Group();
  readonly #hole;
  readonly #spill;

  constructor(kit: Kit, far: Far) {
    const { wide, high, up, out, lean } = SLATE;
    this.#hole = kit.pane(
      new T.PlaneGeometry(wide, high),
      // Its frame is thick, so the light is a little less right behind it.
      `${Far.glsl}void main(){vec2 e=min(vU,1.-vU)*vec2(${wide.toFixed(2)},${high.toFixed(2)});gl_FragColor=vec4(see(vec2(0.))*mix(.30,1.08,smoothstep(0.,.20,min(e.x,e.y))),1.);}`,
      { ...far.uniforms },
    );
    this.#hole.position.set(0, up, out + 0.012);
    this.#hole.rotation.x = lean;
    this.#spill = kit.spill(1.5, 4.6, "#9fdcea");
    this.#spill.mesh.position.z = out + 0.3;
    this.group.add(this.#hole, this.#spill.mesh);
  }
  step({ near, open }: Show) {
    const much = open * soft(0, 0.6, near);
    this.#hole.visible = much > 0;
    this.#spill.power = much * 0.7;
  }
}

export const kind: WayKind = {
  pictures: [],
  light: "#9fdcea",
  hole: [SLATE.up, 1.8],
  stand: [0, 2.9],
  // One may still stand in one of the circles at its sides.
  reach: 2.4,
  tall: { from: [0, 4.6, 9.9], to: [0, 2.35, 0], fov: 62 },
  wide: { from: [0.3, 3.2, 8.6], to: [0, 2.9, 0], fov: 50 },
  // The camera would stand in the board.
  out: 7.6,
  beyond: LANDS,
  least: 1,
  // It stands in the square already, with all that stops one there.
  stops: [],
  size: [1.9, 0.85],
  // A piece of chalk. Whoever presses it from behind goes round to what is asked.
  tool: {
    name: "לפתור את החידה",
    drawing:
      "M14.800 3.600l4.600 4.600-8.700 8.700-4.600-4.600zM6.100 12.300l-1.600 6.200 6.200-1.600M4.500 21.300c2.600.700 5-.700 7.600 0s5 .300 7.400-.400",
  },
  // A jump over its lower edge, and down onto the yard.
  step(k, [x, z]): Step {
    const j = Math.min(1, k / IN);
    const lands = soft(IN, OUT, k);
    return {
      x: x * (1 - j),
      y: k < IN ? EDGE * j + 1.7 * j * (1 - j) : EDGE * (1 - lands * lands),
      z: k < IN ? z + (0.3 - z) * j : 0.3 - (LANDS + 0.3) * soft(IN, 1, k),
      hidden: j >= 1 && k < OUT - 0.12,
    };
  },
  build: (kit, far) => new Slate(kit, far),
};
