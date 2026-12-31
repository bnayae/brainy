import type { Object3D, Vector3 } from "three";
import type { Hands } from "../powers/power";
import { Cast, type Kind, V } from "./cast";
import { TrickPour } from "./ground";
import { type TrickName, tricks } from "./index";
import type { Mixer } from "./sound";
import { TrickMove } from "./street";

/** How closely a power is looked through before its first use, and where: far under everything. */
const LOOK = 0.12;
const UNDER = -60;
/** No quiet moment is used for longer than this, in milliseconds. */
const SLICE = 3;

/** The powers that a character has besides its own, ready to be used. It comes after the character, on its own. */
export class Bag {
  readonly names: readonly TrickName[];
  readonly move: TrickMove;
  readonly pour: TrickPour;
  readonly #cast: Cast;
  readonly #kinds: Map<TrickName, Kind>;

  constructor(hands: Hands, kinds: readonly (readonly [TrickName, Kind])[]) {
    this.names = kinds.map(([name]) => name);
    this.#kinds = new Map(kinds);
    this.#cast = new Cast(hands);
    this.move = new TrickMove(hands, this.#cast);
    this.pour = new TrickPour(this.#cast);
    this.move.group.add(this.#cast.kit.group);
  }
  set mixer(mixer: Mixer) {
    this.#cast.mixer = mixer;
  }
  /** The next answer, or the next pour, is this one. */
  use(name: TrickName, where: "move" | "pour") {
    const kind = this.#kinds.get(name);
    if (kind) this[where].use(kind);
  }

  /**
   * Makes whatever the powers draw with before they are needed, a little in each quiet moment, so that no throw has to
   * wait for it.
   */
  async ready(quiet: () => Promise<void>) {
    let from = Number.NEGATIVE_INFINITY;
    const c = this.#cast;
    for (const kind of this.#kinds.values())
      for (const ground of [false, true]) {
        const trick = new kind();
        this.#under(ground);
        for (; c.t < trick.hit; c.t += LOOK) {
          if (performance.now() - from > SLICE) {
            await quiet();
            from = performance.now();
          }
          c.u = c.t;
          c.kit.clear();
          trick.draw(c);
        }
      }
    c.kit.clear();
    c.bright = 0;
  }
  /** Where nobody sees it. */
  #under(ground: boolean) {
    const c = this.#cast;
    c.begin();
    c.held = false;
    c.ground = ground;
    c.stand(0, UNDER, 0, Math.PI);
    c.to.set(0, UNDER + (ground ? 0 : 1.2), -4);
    c.n.set(0, ground ? 1 : 0, ground ? 0 : 1);
    c.size = 1;
    c.edge = Array.from({ length: 8 }, (_, i): Vector3 => {
      const a = (i / 8) * Math.PI * 2;
      return V(Math.cos(a), ground ? 0 : Math.sin(a), ground ? Math.sin(a) : 0).add(c.to);
    });
  }
  /** Everything that it draws with, for whoever gets the graphics chip ready. */
  get group(): Object3D {
    return this.move.group;
  }
  dispose() {
    this.pour.stop();
    this.move.dispose();
    this.#cast.dispose();
  }
}

/** Brings the powers of one character, and nobody else's. */
export async function pack(hands: Hands, names: readonly TrickName[]) {
  return new Bag(hands, await Promise.all(names.map(async (n) => [n, await tricks[n]()] as const)));
}
