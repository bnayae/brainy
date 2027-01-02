import {
  type Bone,
  type Camera,
  Frustum,
  Group,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Sphere,
  Vector3,
} from "three";
import { bytes } from "../street/load";
import { type Body, readBody } from "./body";
import { clamp, ease, Motion, type Over } from "./motion";
import type { Paint } from "./paint";

/** Someone who lives in a place: his file, how big he is next to life, and where he stands. */
export interface Lives {
  file: string;
  tall: number;
  at: Post;
}
/** A spot on the ground, and which way one faces there. */
export type Post = readonly [x: number, z: number, turn: number];

const DEG = 180 / Math.PI;
/** How fast he walks, in metres a second, and how near he looks at who comes. */
const WALK = 1.25;
/** When it is further than this he hurries. */
const LONG = 3.5;
const HURRY = 2.5;
const NEAR = 5;
/** An apron is one big sheet: a sharp step from light to shade would look like a seam down its middle. */
const SOFT = 0.24;
/** How near each finger comes to the middle one while the hand hangs, from 0, as in the file, to 1, side by side. */
const CLOSE = { Index: 0.9, Ring: 0.9, Pinky: 0.9, Thumb: 0.6 } as const;
/** How long one gesture is, in seconds. */
const SHOWS = 2.6;
const NODS = 1.3;

/**
 * Whoever lives in a place and guides there. He sees who comes near, shows a thing with an open hand, nods, and walks from
 * one spot to another. He never does the work of the player.
 */
export class Host {
  readonly group = new Group();
  readonly at = new Vector3();
  #body: Body;
  #motion: Motion;
  #tall: number;
  #calm: boolean;
  #turn: number;
  #post: Post;
  /** The corners on his way to it. */
  #way: (readonly [x: number, z: number])[] = [];
  /** How long he still stays where he is, in seconds. */
  #stays = 0;
  /** Finds a way round what stands between two points. Without it he goes straight. */
  find: ((from: [number, number], to: [number, number]) => [number, number][] | null) | null = null;
  #speed = 0;
  #shows: { at: Vector3; gone: number } | null = null;
  #sees: Vector3 | null = null;
  #nod = 9;
  #met = false;
  readonly #fingers: { bone: Bone; turn: Quaternion }[] = [];

  constructor(body: Body, { tall, at }: Lives, calm: boolean) {
    this.#body = body;
    this.#tall = tall;
    this.#calm = calm;
    this.#post = at;
    this.#turn = at[2];
    this.at.set(at[0], 0, at[1]);
    body.group.scale.setScalar(tall);
    this.#motion = new Motion(body, tall);
    this.#motion.over = this.#nods;
    this.group.add(body.group);
    for (const side of ["Left", "Right"]) {
      const way = (finger: string) =>
        body
          .at(`${side}Hand${finger}3`)
          .clone()
          .sub(body.at(`${side}Hand${finger}1`))
          .normalize();
      for (const [finger, much] of Object.entries(CLOSE)) {
        const turn = new Quaternion().setFromUnitVectors(way(finger), way("Middle"));
        this.#fingers.push({
          bone: body.joint(`${side}Hand${finger}1`),
          turn: still.clone().slerp(turn, much),
        });
      }
    }
  }

  /** Walks to another spot, after a while. With less motion he is there at once. */
  go(to: Post, after = 0) {
    this.#post = to;
    this.#stays = after;
    if (!this.#calm) {
      this.#way = this.find?.([this.at.x, this.at.z], [to[0], to[1]]) ?? [];
      return;
    }
    this.at.set(to[0], this.at.y, to[1]);
    this.#turn = to[2];
  }
  /** Opens his hand towards something for a moment. */
  show(at: readonly [number, number, number]) {
    this.#shows = { at: new Vector3(...at), gone: 0 };
  }
  /** Looks at something for as long as it goes on, or again at whoever plays. */
  watch(at: readonly [number, number, number] | null) {
    this.#sees = at && new Vector3(...at);
  }
  /** Well done. */
  nod() {
    this.#nod = 0;
  }

  readonly #nods: Over = {
    // His arms hang freely all the time.
    ease: 1,
    pose: (bend, dt) => {
      // A hand that hangs is loose, and its fingers lie together. An open one spreads them.
      for (const { bone, turn } of this.#fingers) {
        const open = bone.name.startsWith("Right") ? this.#motion.reach.much : 0;
        bone.quaternion.premultiply(q.copy(turn).slerp(still, open * 0.7));
      }
      this.#nod += dt;
      const k = this.#nod / NODS;
      if (k >= 1) return;
      const much = Math.sin(k * Math.PI) * (this.#calm ? 0.4 : 1);
      bend("Head", (6 + 7 * Math.sin(k * Math.PI * 4)) * much, 0, 0);
      bend("Neck", 3 * much, 0, 0);
    },
    hold() {},
  };

  /** `who`: where whoever plays stands. */
  step(dt: number, who: Vector3) {
    const [x, z, facing] = this.#post;
    const { at } = this;
    const passed = (p?: readonly [number, number]) => !!p && Math.hypot(p[0] - at.x, p[1] - at.z) < 0.3;
    while (this.#way.length > 1 && passed(this.#way[0])) this.#way.shift();
    const [nx, nz] = (this.#way.length > 1 && this.#way[0]) || [x, z];
    const left = Math.hypot(x - at.x, z - at.z);
    const far = Math.hypot(nx - at.x, nz - at.z);
    this.#stays = Math.max(0, this.#stays - dt);
    const goes = left > 0.04 && !this.#stays;
    // He starts and stops softly.
    const want = goes ? Math.min(left > LONG ? HURRY : WALK, 0.25 + left * 2.2) : 0;
    this.#speed += clamp(want - this.#speed, -dt * 5, dt * 2.6);
    if (goes) {
      const step = Math.min(far, this.#speed * dt);
      at.x += ((nx - at.x) / far) * step;
      at.z += ((nz - at.z) / far) * step;
    } else this.#speed = 0;

    // On his way he keeps what he has to show for when he is there.
    const shows = goes ? null : this.#shows;
    const sees = shows?.at ?? this.#sees ?? who;
    const to = Math.atan2(sees.x - at.x, sees.z - at.z);
    const near = Math.hypot(who.x - at.x, who.z - at.z) < NEAR;
    // He greets whoever comes.
    if (near && !this.#met) this.#nod = 0;
    this.#met = near;
    // Standing, he turns a part of the way to what he looks at, and never his back to whoever plays. The head does the rest.
    const goal = goes
      ? Math.atan2(nx - at.x, nz - at.z)
      : near || shows
        ? facing + clamp(turnTo(to, facing) * 0.7, -0.9, 0.9)
        : facing;
    const turn = clamp(turnTo(goal, this.#turn) * (1 - Math.exp(-dt * 5)), -dt * 3.4, dt * 3.4);
    this.#turn += turn;

    const { group } = this.#body;
    group.position.copy(at);
    group.rotation.y = this.#turn;
    group.updateMatrixWorld(true);
    const m = this.#motion;
    const yaw = turnTo(to, this.#turn);
    const high = 1.42 * this.#tall;
    const down = Math.atan2(
      at.y + high - (sees === who ? who.y + 1.6 : sees.y),
      Math.hypot(sees.x - at.x, sees.z - at.z),
    );
    const looks = !goes && (near || sees !== who) && Math.abs(yaw) < 1.7;
    m.mood.look = looks ? [clamp(yaw, -1.05, 1.05) * DEG, clamp(down, -0.3, 0.55) * DEG] : null;
    // He is drawn with a smile already.
    m.mood.smile = this.#nod < NODS + 1 ? 0.15 : near ? 0 : -0.1;
    if (shows) {
      shows.gone += dt;
      const t = shows.gone;
      m.reach.much = ease(0, 0.45, t) * (1 - ease(SHOWS - 0.5, SHOWS, t));
      m.reach.open = 1;
      // An open hand beside him, at the height of the belt, on the way to what he shows.
      const way = this.#turn + clamp(turnTo(to, this.#turn), -0.9, 0.12) - 0.38;
      m.reach.to.set(
        at.x + Math.sin(way) * 0.64 * this.#tall,
        at.y + 0.98 * this.#tall,
        at.z + Math.cos(way) * 0.64 * this.#tall,
      );
      if (t >= SHOWS) this.#shows = null;
    } else m.reach.much = 0;
    m.update(dt, this.#speed, dt > 0 ? turn / dt : 0);
  }
  /** Whether any of him may be in the picture, also with an open arm. */
  seen(eye: Camera): boolean {
    eye.updateMatrixWorld();
    frustum.setFromProjectionMatrix(all.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    whole.center.copy(this.at).setY(this.at.y + this.#tall / 2);
    whole.radius = this.#tall * 0.85;
    return frustum.intersectsSphere(whole);
  }
  dispose() {
    this.group.removeFromParent();
    this.#body.dispose();
  }
}
const still = new Quaternion();
const q = new Quaternion();
const all = new Matrix4();
const frustum = new Frustum();
const whole = new Sphere();
/** From one direction to another, the short way round. */
const turnTo = (to: number, from: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export async function summonHost(lives: Lives, paint: Paint, calm: boolean, signal: AbortSignal) {
  const body = await readBody(
    await bytes(lives.file, undefined, signal),
    { soft: SOFT, ...paint },
    paint.edge,
  );
  body.group.traverse((o) => {
    if (o instanceof Mesh && o.material instanceof ShaderMaterial && o.material.stencilWrite)
      o.visible = false;
  });
  return new Host(body, lives, calm);
}
