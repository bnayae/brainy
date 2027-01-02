import type { Showing } from "@brainy/game-sdk";
import * as T from "three";
import type { Doer, Doing } from "../../../characters/strike";
import type { Learned } from "../../plays/play";
import type { Made, Task } from "../data";
import type { Tile } from "../table";
import { Build } from "./build";
import { Change } from "./change";
import { Gate } from "./gate";
import { Gather } from "./gather";
import { Ladder } from "./goals";
import { Ice } from "./ice";
import { Proteins } from "./proteins";
import { type Drawn, ease, type Sounds, type Stage, type StageGoal } from "./stage";
import { Waters } from "./waters";

const RAD = Math.PI / 180;
/** Seconds until the eye is where one sees all of a stage, and until it is back behind the player. */
const COMES = 1.1;
const GOES = 0.8;
/** Slower than this, in metres a second and for so long, one has stopped. */
const SLOW = 1.2;
const STOPS = 0.3;

/** The places in the street of chemistry where one joins things oneself. As long as one is there the camera shows all of it. */
export class Joins implements Learned {
  readonly ground = new T.Group();
  readonly over = new T.Group();
  readonly #all: Stage[];
  /** Each place once, also when more than one of the stages lies there. */
  readonly places: readonly StageGoal[];
  readonly #gate: Gate;
  readonly #waters: Waters;
  readonly #gather: Gather;
  #now: Stage | null = null;
  #here = false;
  #look = 0;
  #t = 0;
  readonly #eye = new T.PerspectiveCamera();
  readonly #out: Drawn = { list: [], dots: [], tags: [] };
  readonly #onTask: (task: Task | null) => void;
  #said = "";
  readonly #was = new T.Vector3(0, -99, 0);
  #still = 0;

  constructor(o: {
    /** The picture without the glass. */
    behind: T.Texture;
    light: boolean;
    /** The wall of the elements, tile by tile. */
    tiles: readonly Tile[];
    onTask(task: Task | null): void;
    onSound(name: Sounds): void;
    over?(make: ((o: Doer) => Doing) | null): void;
    compile?(o: T.Object3D): Promise<unknown>;
  }) {
    this.#onTask = o.onTask;
    const ladder = new Ladder();
    this.#waters = new Waters(o.compile);
    this.#gate = new Gate(o.onSound, ladder);
    this.#gather = new Gather(o, ladder, this.#waters);
    this.#all = [
      new Build(o.onSound, ladder),
      this.#gather,
      new Change(o.onSound, ladder, this.#waters),
      this.#gate,
      new Ice(o.onSound),
      new Proteins(o.onSound, o.behind, o.light),
    ];
    this.places = [...new Set(this.#all.map((s) => s.goal))];
    this.ground.add(...this.#all.map((s) => s.ground));
    this.over.add(this.#waters.group, ...this.#all.flatMap((s) => s.over ?? []));
  }
  get goals() {
    return this.places.filter((g) => this.opens(g.id));
  }
  /** There is something to do at that place now. */
  opens(id: string) {
    return this.#all.some((s) => s.goal.id === id && (s.open ?? true));
  }
  calls(id: string | null) {
    this.#calls = id;
  }
  #calls: string | null = null;
  /** Somebody is on a stage. */
  get on() {
    return this.#here;
  }
  /** How much the stage has the picture, from 0 to 1. */
  get look() {
    return ease(0, 1, this.#look);
  }
  /** How dark the wall of the elements is, and how dark every house, from 0 to 1. */
  get quiet() {
    const { quiet, dark = 1 } = this.#now ?? {};
    const much = this.look * dark;
    return { wall: quiet === "wall" ? much : 0, street: quiet === "street" ? much : 0 };
  }
  /** The element that somebody points at now. */
  get pointsAt(): string | undefined {
    return this.#here ? this.#now?.pointsAt : undefined;
  }
  /** Where the iron gate is in what somebody does there, in seconds. Null: it is on its own. */
  get gate(): number | null {
    return this.#gate.story;
  }
  /** The elements that stay lit on the wall. */
  get lit(): readonly string[] {
    return this.#now?.lit ?? [];
  }
  /** From which side the eye looks at it. */
  side(up: boolean): number {
    return (this.#now?.view(up).yaw ?? 0) * RAD;
  }
  /** Which way one faces who looks at what hangs there. */
  facing(x: number, z: number): number | null {
    const to = this.#now?.view(true).to;
    return to ? Math.atan2(to[0] - x, to[2] - z) : null;
  }
  /** An element that somebody took from the wall itself. False: nobody asked for one. */
  takes(symbol: string): boolean {
    return this.#gather.takes(symbol);
  }
  act() {
    this.#now?.act();
  }
  hint() {
    this.#now?.hint();
  }
  example(way: Showing) {
    if (this.#here) this.#now?.example?.(way);
  }
  made(): Made[] {
    return this.#here ? (this.#now?.made() ?? []) : [];
  }
  /** One picture on. `cam` stands where the street wants it, and goes to the stage. What is made of glass is in the answer. */
  step(dt: number, her: T.Vector3, cam: T.PerspectiveCamera, calm: boolean): Drawn {
    const out = this.#out;
    out.list = [];
    out.dots = [];
    out.tags = [];
    const up = cam.aspect < 1;
    if (dt > 0) {
      this.#still = her.distanceTo(this.#was) / dt < SLOW ? this.#still + dt : 0;
      this.#was.copy(her);
    }
    const by = this.#all.find((s) => s.holds(her.x, her.z, s === this.#now && this.#here));
    // Whoever only runs by keeps their own camera.
    const goesBy = by?.aside && !(by === this.#now && this.#here) && this.#still < STOPS;
    const next = goesBy ? undefined : by;
    if (next && (next !== this.#now || !this.#here)) {
      // Another stage waits until the one before has let go of the picture.
      if (next === this.#now || this.#look === 0) {
        this.#now = next;
        this.#here = true;
        next.begin();
      } else this.#here = false;
    } else if (!next) this.#here = false;
    this.#look = Math.min(1, Math.max(0, this.#look + (this.#here ? dt / COMES : -dt / GOES)));
    this.#t = this.#look > 0 ? this.#t + dt : 0;
    for (const s of this.#all) {
      const mine = s === this.#now;
      s.step(
        {
          dt,
          t: this.#t,
          her,
          up,
          calm,
          on: mine ? this.look : 0,
          here: mine && this.#here,
          near: (s === by && !(mine && this.#here)) || (s.goal.id === this.#calls && (s.open ?? true)),
        },
        out,
      );
    }
    this.#waters.step(dt);
    this.#tell(her);
    if (this.#now && this.#look > 0) {
      const { foot, yaw, back, high, to, fov } = this.#now.view(up);
      const eye = this.#eye;
      eye.position.set(foot[0] + Math.sin(yaw * RAD) * back, high, foot[1] + Math.cos(yaw * RAD) * back);
      eye.lookAt(...to);
      cam.position.lerp(eye.position, this.look);
      cam.quaternion.slerp(eye.quaternion, this.look);
      // A very narrow picture still holds all of it.
      const wider = Math.max(1, (up ? 0.45 : 1.6) / cam.aspect);
      const whole = (Math.atan(Math.tan((fov * RAD) / 2) * (up ? wider : 1)) * 2) / RAD;
      cam.fov += (whole - cam.fov) * this.look;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
    }
    return out;
  }
  dispose() {
    this.#waters.dispose();
    for (const s of this.#all) s.dispose?.();
  }
  /** The page hears only what is new. */
  #tell(her: T.Vector3) {
    const errand = () => this.#all.reduce<Task | null>((task, s) => task ?? s.errand?.(her) ?? null, null);
    const task = this.#here ? (this.#now?.says() ?? null) : errand();
    const key = JSON.stringify(task);
    if (key === this.#said) return;
    this.#said = key;
    this.#onTask(task);
  }
}
