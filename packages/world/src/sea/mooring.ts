import * as T from "three";
import { type Crossing, Crossings, farFrom } from "../town/crossings";
import { lights } from "../town/gates";
import { Glow } from "../town/glow";
import { Boat } from "./boat";
import { type Air, LIGHT, NOISE } from "./paint";
import { ways } from "./place";
import { buoy } from "./things";
import { swell } from "./water";

/** A second boat in the sea of monsters, tied to a buoy of its own with its sails up. It leads to the sailing by the wind. */
export const MOORED = { x: 4.3, z: -4.5, turn: 0.8 } as const;
/** From so near it is open, in metres from its edge, as every other way from one place to another (town/crossings.ts). */
export const REACH = 2.4;
/** Half of how much room it takes, and how near to its middle another boat comes at most. */
export const WIDE = 1.9;
export const BUMPS = 2.5;
/** Where one comes to rest beside it, and which way one looks there. */
export const BESIDE = { x: 1.9, z: -2.1, turn: -0.5 } as const;
/**
 * The way there from wherever a boat is: along the ways that lead past the whirlpool and never through it, and then beside
 * it from behind, as one comes to any berth.
 */
export function wayAcross({ x, z }: { x: number; z: number }): [number, number][] {
  const back = ways.slice(0, 3).flat().reverse();
  const far = (p?: readonly [number, number]) => (p ? Math.hypot(p[0] - x, p[1] - z) : 0);
  const from = back.reduce((best, p, i) => (far(p) < far(back[best]) ? i : best), 0);
  const past = z < -7 ? back.slice(from).filter(([, b]) => b < -6) : [];
  const [s, c] = [Math.sin(BESIDE.turn), Math.cos(BESIDE.turn)];
  return [
    [x, z],
    ...past.map(([a, b]): [number, number] => [a, b]),
    [BESIDE.x + s * 1.2, BESIDE.z + c * 1.2],
    [BESIDE.x, BESIDE.z],
  ];
}

/**
 * One is at it from every side, as at a gate: a light lies on the water around it, and whoever draws the buttons is told.
 * It doesn't know what it leads to.
 */
export class Mooring {
  readonly group = new T.Group();
  readonly #boat: Boat;
  readonly #buoy: T.Group;
  readonly #glow: Glow;
  readonly #crossing: Crossing;
  readonly #crossings: Crossings;
  /** Somebody is at it now. */
  near = false;

  constructor(
    private readonly to: string,
    hull: ArrayBuffer,
    skin: T.Texture,
    air: Air,
  ) {
    const { nz, lamp, time } = air;
    this.#boat = new Boat(hull, skin, { head: `${NOISE}${LIGHT}`, uniforms: { nz, lamp } }, time);
    this.#boat.shake.value = 0.1;
    this.#buoy = buoy(air).group;
    this.#buoy.scale.setScalar(0.8);
    const { x, z, turn } = MOORED;
    this.#buoy.position.set(x - Math.sin(turn) * 2.7, 0, z - Math.cos(turn) * 2.7);
    this.#crossing = { to, x, z, turn: 0, wide: WIDE, deep: WIDE, light: "around", reach: REACH };
    this.#crossings = new Crossings([this.#crossing]);
    this.#glow = new Glow(
      [this.#crossing],
      (id) => lights[id] ?? "#ffb35c",
      () => 0.36,
    );
    this.#glow.mesh.renderOrder = 3;
    this.group.add(this.#glow.mesh, this.#boat.group, this.#buoy);
  }
  /** What isn't seen again in the water. */
  get inks(): T.Object3D[] {
    return [this.#glow.mesh, ...this.#boat.group.children.slice(1)];
  }
  /** How far a boat is from it. */
  far(x: number, z: number) {
    return farFrom(this.#crossing, x, z);
  }
  /** `open`: one may go there now. `called`: the boat is on its way there. */
  step(dt: number, t: number, who: { x: number; z: number }, open: boolean, called: boolean, calm: boolean) {
    const { x, z, turn } = MOORED;
    this.#crossings.step(open ? who.x : 999, who.z);
    this.near = this.#crossings.near.length > 0;
    const chosen = this.near ? this.to : undefined;
    this.#glow.step(
      dt,
      { near: this.#crossings.near, chosen, called: called ? this.to : undefined },
      who,
      calm,
    );
    const g = this.#boat.group;
    const [bow, stern] = [swell(x, z - 1.6, t), swell(x, z + 1.6, t)];
    g.position.set(x, (bow + stern) / 2 - 0.05, z);
    g.rotation.order = "YXZ";
    g.rotation.set((bow - stern) * 0.14, turn, calm ? -0.06 : -0.06 + 0.035 * Math.sin(t * 0.9));
    const b = this.#buoy;
    b.position.y = swell(b.position.x, b.position.z, t) - 0.02;
    b.rotation.set(calm ? 0 : 0.09 * Math.sin(t * 1.3), 0, calm ? 0.05 : 0.1 * Math.sin(t * 1.1));
  }
  /** Where its name stands, right under it. */
  foot(eye: T.Vector3, out: T.Vector3) {
    const { x, z } = MOORED;
    const far = Math.hypot(eye.x - x, eye.z - z) || 1;
    return out.set(x + ((eye.x - x) / far) * 1.9, 0, z + ((eye.z - z) / far) * 1.9);
  }
  /** Where a finger finds it: at its bow, at the sail over that, and at the large sail. */
  touched(i: number, out: T.Vector3) {
    const { x, z, turn } = MOORED;
    const [ahead, high] = (
      [
        [1.5, 0.55],
        [1, 1.5],
        [-0.3, 1.6],
      ] as const
    )[i] ?? [0, 1];
    return out.set(x - Math.sin(turn) * ahead, high, z - Math.cos(turn) * ahead);
  }
  dispose() {
    this.#boat.dispose();
    this.#glow.dispose();
  }
}
