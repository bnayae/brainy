import type { Showing, Visit } from "@brainy/game-sdk";
import * as T from "three";
import type { Doer, Doing } from "../../characters/strike";
import type { Door } from "../../ways/way";
import type { Task } from "../lab/data";
import type { Shot, Stage } from "../live";

/** What the street gives to whatever is played in it. */
export interface PlayOptions {
  stage: Stage;
  /** For a phone: less detail. */
  light: boolean;
  /** The colour of the light of whoever plays. */
  color: string;
  /** What is asked now and what the button does, or null when nobody is there. */
  onTask(task: Task | null): void;
  onSound(name: "tap" | "right" | "place" | "throw"): void;
  /** The player sends its power to a point of the street. It is over when it landed. */
  power(at: readonly [x: number, y: number, z: number]): Promise<void>;
  /** The player is glad for a moment. */
  glad(): void;
  /** What the player does with its whole body for now (characters/carry.ts). Null: nothing. */
  over?(make: ((o: Doer) => Doing) | null): void;
  /** The player goes there by itself. Whoever takes the stick goes on alone. */
  come?(x: number, z: number): void;
  /** A way through this street that is a secret, and opens only for whoever plays here well. */
  door?(to: string): Door | null;
  /** Whether one can go on to another place now, and goes there as through a gate, because whoever plays chose it. */
  leads?(to: string): boolean;
  go?(to: string): void;
  /** Another subject has sent somebody here: to which goal, with what, and where they go back to. */
  visit?: Visit;
  /** What stays on this device between visits. */
  memory: { read(): unknown; write(value: unknown): void };
}
/** The camera of the street, for whoever has no three.js of its own. */
export type PlayCamera = T.PerspectiveCamera;
/** A camera that looks at nothing of the street: what always turns to whoever looks is out of the picture then. */
export function nowhere(): PlayCamera {
  const cam = new T.PerspectiveCamera(10, 1);
  cam.position.y = -900;
  cam.lookAt(0, -999, 0);
  cam.updateMatrixWorld(true);
  return cam;
}
/** Where a finger went on to, from the left and from the top. */
export type Held = (x: number, y: number) => void;
/** Where in a street one learns, for whoever isn't there yet. */
export interface PlayGoal {
  id: string;
  /** What one learns there, in a few words, and a line of it in a square of 24. */
  name: string;
  drawing: string;
  /** Where one runs to. */
  at: readonly [x: number, z: number];
  /** What one sees of it from afar. */
  sight: readonly [x: number, y: number, z: number];
  /** From which side the camera looks at it, as an angle. */
  side?: number;
}
/**
 * What a street has to learn from, whatever it is made of. With this nobody has to look for it: while none of its goals is
 * in the picture a sign leads to the nearest, and whoever doesn't get there is called (Arrive in the SDK).
 */
export interface Learned {
  /** Somebody is at it now. */
  readonly on: boolean;
  readonly goals: readonly PlayGoal[];
  /** This one calls where it is now. Null: none does. It says where to go, and never what to answer. */
  calls(id: string | null): void;
}
/** Something that is learned by walking in a street. The street calls it in every picture. */
export interface Play extends Learned {
  /** One picture on. `cam` stands where the street wants it, and goes to where one sees all of this.
   * `hint`: how much somebody is at the hint of the street, from 0 to 1. Two names never stand in one picture.
   * `page`: how many pixels high the picture is on the page, and how many real ones each of them has. */
  step(
    dt: number,
    at: T.Vector3,
    cam: T.PerspectiveCamera,
    hint?: number,
    page?: readonly [tall: number, ratio: number],
  ): void;
  /** From which side the camera looks at it, as an angle. */
  readonly side: number;
  /** One is at it, and the camera is the one of the street: one looks around freely, or is on the way to another place of it. */
  readonly loose?: boolean;
  /** Which way one faces who stands still there, or null. */
  facing(x: number, z: number): number | null;
  act(): void;
  /** So much more or less of what the task sets. Gives how much really changed. */
  turn?(by: number): number;
  hint(): void;
  /** Another one of the same kind, whose steps one turns oneself (docs/game-patterns.md). */
  example?(way: Showing): void;
  /** Takes an easier one instead. */
  easier?(): void;
  /** One of the points at the sides was pressed. */
  point?(id: string): void;
  /** Where on the ground a finger points to, when one can go there. From 0 to 1, from the left and from the top. */
  tap(x: number, y: number, cam: T.PerspectiveCamera): [x: number, z: number] | null;
  /**
   * Where a jump from here comes down, when one counts with it: the next part, or so many steps on. `turn`: which way one
   * was walking. `runs`: one comes at a run. Null: it is an ordinary jump. Whatever it reaches is reached on foot too.
   */
  leaps?(at: readonly [x: number, z: number], turn: number, runs: boolean): [x: number, z: number] | null;
  /**
   * A finger that begins on something that one moves, cuts or strokes. Gives what hears where it goes on to, and then it
   * doesn't turn the camera. From 0 to 1, as `tap`.
   */
  hold?(x: number, y: number, cam: T.PerspectiveCamera): Held | null;
  /** What is learned here has a place of its own, and that is the whole picture now. The street needn't be drawn. */
  readonly whole?: boolean;
  /** Draws that place over the street. `guests`: whoever plays, who stands in it too. */
  draw?(gl: T.WebGLRenderer, cam: T.PerspectiveCamera, guests: readonly T.Object3D[]): void;
  dispose(): void;
}
export type MakePlay = (o: PlayOptions) => Play;
/** Which things of the street a play moves by itself, by their names: the street doesn't draw those that it says yes to. */
export type Takes = Readonly<Record<string, (at: readonly number[]) => boolean>>;

/** The longest that the player's light is waited for, in seconds. */
const LATE = 1.6;
/** The player sends its light to something, and then it happens. Nobody waits longer than that, whatever becomes of it. */
export class Sent {
  #now: { left: number; then(): void } | null = null;
  readonly #power: PlayOptions["power"];
  constructor(power: PlayOptions["power"]) {
    this.#power = power;
  }
  /** It is on its way. */
  get going() {
    return !!this.#now;
  }
  go(at: readonly [x: number, y: number, z: number], then: () => void) {
    if (this.#now) return;
    const mine = { left: LATE, then };
    this.#now = mine;
    const lands = () => this.#lands(mine);
    void this.#power(at).then(lands, lands);
  }
  #lands(what: { then(): void }) {
    if (this.#now !== what) return;
    this.#now = null;
    what.then();
  }
  step(dt: number) {
    if (!this.#now) return;
    this.#now.left -= dt;
    if (this.#now.left < 0) this.#lands(this.#now);
  }
  drop() {
    this.#now = null;
  }
}

/** Seconds until the camera is where one sees all of it, and until it is back behind the player. */
const COMES = 1;
const GOES = 0.8;
const ease = (k: number) => k * k * (3 - 2 * k);

/** The camera of a play: it comes when somebody is there, goes along with them, and leaves when they do. */
export class Watch {
  #look = 0;
  #shot: Shot | null = null;
  readonly #eye = new T.PerspectiveCamera();
  readonly #calm: boolean;
  constructor(calm: boolean) {
    this.#calm = calm;
  }
  /** How much of the picture it has, from 0 to 1. */
  get look() {
    return ease(this.#look);
  }
  step(dt: number, on: boolean, shot: Shot, cam: T.PerspectiveCamera) {
    const fast = this.#calm ? 99 : 1;
    this.#look = Math.min(1, Math.max(0, this.#look + (on ? dt / COMES : -dt / GOES) * fast));
    if (!this.#look) this.#shot = null;
    if (!this.#look || !dt) {
      if (!this.#look) return;
    }
    // From one thing to look at to another it glides.
    const k = this.#shot ? 1 - Math.exp(-dt * 3.4 * fast) : 1;
    const from = this.#shot ?? shot;
    const mix = (a: Shot["from"], b: Shot["from"]) =>
      a.map((v, i) => v + ((b[i] ?? v) - v) * k) as Shot["from"];
    if (on || !this.#shot)
      this.#shot = {
        from: mix(from.from, shot.from),
        to: mix(from.to, shot.to),
        fov: from.fov + (shot.fov - from.fov) * k,
      };
    const now = this.#shot ?? shot;
    this.#eye.position.set(...now.from);
    this.#eye.lookAt(...now.to);
    cam.position.lerp(this.#eye.position, this.look);
    cam.quaternion.slerp(this.#eye.quaternion, this.look);
    cam.fov += (now.fov - cam.fov) * this.look;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
  }
}

const ray = new T.Raycaster();
const floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
const spot = new T.Vector3();
/** Where on the ground a finger points to. */
export function onGround(x: number, y: number, cam: T.PerspectiveCamera): [x: number, z: number] | null {
  ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), cam);
  const at = ray.ray.intersectPlane(floor, spot);
  return at ? [at.x, at.z] : null;
}
