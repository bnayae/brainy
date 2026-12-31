import { Group, type Object3D, type Texture, type Vector3 } from "three";
import type { Paint, Player } from "../characters";
import type { Tile } from "../yard/ground";
import type { Host, Visit } from "../yard/host";
import { blend, fed, Hangs, newPose, type Pose, stands, WHEN } from "./act";
import { Cow } from "./cow";
import { Feeding, type Food, Table } from "./feed";

const isFood = (what: string): what is Food => what === "clover" || what === "apple";
/** From how far she notices somebody, and from how close they are all that she looks at, in metres. */
const [FAR, CLOSE] = [4.2, 1.6];

/** The cow where she lives. She is never hungry and never sad: she stands there, and looks at whoever comes. */
export class CowHome implements Host {
  readonly group: Object3D = new Group();
  readonly at: Tile;
  readonly seen: Host["seen"];
  #cow: Cow;
  #table: Table;
  #hangs = new Hangs();
  #mouth: Vector3;
  #time = 0;
  #turn = 0;
  #near = 0;
  #feeding: Feeding | null = null;
  /** How much she does what belongs to the food, and what she did last. */
  #busy = 0;
  #last: Pose | null = null;

  constructor(file: ArrayBuffer, coat: Texture, paint: Paint, [x, z]: Tile) {
    this.#cow = new Cow(file, coat, paint);
    this.#table = new Table(paint);
    this.#cow.group.position.set(x, 0, z);
    this.group.add(this.#cow.group, ...this.#table.all.map((t) => t.group));
    // Where her mouth will be when she bites.
    this.#cow.pose(fed(WHEN.bite));
    this.#mouth = this.#cow.mouth(1.02, -0.62).applyMatrix4(this.#cow.head).add(this.#cow.group.position);
    const from = Feeding.from(this.#mouth);
    this.at = [from.x, from.z];
    this.seen = { at: [x + 0.1, 0.72, z], wide: 1.7, high: 1.5 };
    this.#cow.pose(newPose());
  }
  step(dt: number, who: { x: number; z: number }, calm: boolean) {
    const f = this.#feeding;
    this.#time += calm ? 0 : dt;
    const { x, z } = this.#cow.group.position;
    // From her neck to whoever is there. She looks along x, and to us it is less than nothing.
    const [dx, dz] = [who.x - x - 0.45, who.z - z];
    const far = Math.hypot(dx, dz);
    const near = 1 - Math.min(1, Math.max(0, (far - CLOSE) / (FAR - CLOSE)));
    const turn = -Math.min(1, Math.max(-0.35, Math.atan2(dz, Math.max(0.2, dx)))) * near;
    const soft = calm ? 1 : 1 - Math.exp(-dt * 3);
    this.#near += (near - this.#near) * soft;
    this.#turn += (turn - this.#turn) * soft;
    const own = stands(this.#time, this.#turn, this.#near);
    if (f && !f.left && !f.holds) {
      this.#last = fed(f.t);
      this.#busy = Math.min(1, this.#busy + dt / 0.5);
    } else {
      this.#busy = Math.max(0, this.#busy - dt / 0.6);
      this.#feeding = null;
    }
    const pose = this.#last && this.#busy > 0 ? blend(own, this.#last, this.#busy) : own;
    this.#cow.pose(calm ? pose : this.#hangs.step(pose, dt));
  }
  give(what: string, who: Player, took: () => void): Visit {
    const food = isFood(what) ? what : "clover";
    this.#feeding = new Feeding(this.#cow, this.#table, food, this.#mouth, who, took);
    return this.#feeding;
  }
  dispose() {
    this.#feeding?.dispose();
    this.#cow.dispose();
    this.#table.dispose();
  }
}
