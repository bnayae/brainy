import * as T from "three";
import { Words } from "../physics/words";
import { BACK, RIGHT, SIDE } from "../town/globe/eye";
import type { Shot, View } from "../town/live";
import type { Walk } from "../town/walk";
import type { Under } from "./globe";
import { Looks, Names } from "./names";

type Spot = readonly [x: number, z: number];
/** The same for a picture that is higher than it is wide, and for one that is wider. */
export interface Ways<A> {
  tall: A;
  wide: A;
}
/** The light that falls on whoever comes in, as the characters are painted (characters/paint.ts). */
export interface Lit {
  sun: string;
  shade: string;
  edge: string;
  /** Where it comes from, in the room. */
  from: readonly [x: number, y: number, z: number];
}
/**
 * Somewhere that one comes into from the globe, and is all of the picture then: the window under the sea, or a workshop.
 * All of it is measured from the middle of its floor: x to the right, z towards us.
 */
export interface Room {
  readonly group: T.Object3D;
  readonly shot: Ways<Shot>;
  /** Where one stands at first. */
  readonly start: Ways<Spot>;
  /** How far one may walk: from the left to the right, and from behind to the front. */
  readonly floor: Ways<readonly [left: number, right: number, far: number, near: number]>;
  readonly light: Lit;
  /** The colour behind everything. */
  readonly behind: string;
  /** Brings what it needs for this picture. */
  bring(tall: boolean): Promise<void>;
  has(tall: boolean): boolean;
  step(dt: number, time: number, tall: boolean): void;
  dispose(): void;
}

const which = (tall: boolean) => (tall ? "tall" : "wide");
const WALL = 0.5;
/** A room and where it stands: so that whoever comes in stands at its beginning without a step. */
export class Inside {
  readonly room: Room;
  readonly scene = new T.Scene();
  readonly eye = new T.PerspectiveCamera();
  /** What is written under each circle on its floor. Its places are those of the street. */
  under: readonly Under[] = [];
  readonly #words = new Words();
  readonly #names = new Names(this.#words);
  readonly #middle = new T.Vector3();
  readonly #light: T.Vector3;
  readonly #sun: T.Color;
  readonly #shade: T.Color;
  readonly #edge: T.Color;

  constructor(room: Room, foot: { x: number; z: number }, tall: boolean) {
    this.room = room;
    const [x, z] = room.start[which(tall)];
    this.#middle.set(foot.x, 0, foot.z).addScaledVector(RIGHT, -x).addScaledVector(BACK, -z);
    room.group.position.copy(this.#middle);
    room.group.rotation.set(0, SIDE, 0);
    this.scene.background = new T.Color(room.behind);
    this.scene.add(room.group, this.#words.group);
    const { from, sun, shade, edge } = room.light;
    this.#light = new T.Vector3(...from).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), SIDE);
    this.#sun = new T.Color(sun);
    this.#shade = new T.Color(shade);
    this.#edge = new T.Color(edge);
  }
  /** Where a spot of its floor is in the street. */
  at([x, z]: Spot): [x: number, z: number] {
    const p = this.#middle.clone().addScaledVector(RIGHT, x).addScaledVector(BACK, z);
    return [p.x, p.z];
  }
  /** Where a point of it is in the street. */
  point(p: T.Vector3): T.Vector3 {
    return p
      .clone()
      .applyAxisAngle(new T.Vector3(0, 1, 0), SIDE)
      .add(this.#middle);
  }
  /** How the camera of the street looks at it, so that what one presses is where one sees it. */
  get view(): View {
    const shot = ({ from, to, fov }: Shot): Shot => ({
      from: this.point(new T.Vector3(...from)).toArray(),
      to: this.point(new T.Vector3(...to)).toArray(),
      fov,
    });
    const { tall, wide } = this.room.shot;
    return {
      tall: shot(tall),
      wide: shot(wide),
      free: true,
      circles: true,
      small: true,
      faces: Math.atan2(-BACK.x, -BACK.z),
    };
  }
  /** The same picture, while whoever plays goes to a spot of the floor and looks at another one from there. */
  stands(at: Spot, to: Spot): View {
    const [x, z] = this.at(at);
    const [a, b] = this.at(to);
    const there: [number, number, number] = [x, z, Math.atan2(a - x, b - z)];
    return { ...this.view, stand: { tall: there, wide: there } };
  }
  /** What stops one there, as the street knows it: a wall along each side of its floor. */
  walls(tall: boolean): Pick<Walk, "boxes" | "room"> {
    const [left, right, far, near] = this.room.floor[which(tall)];
    const [x, z] = [(left + right) / 2, (far + near) / 2];
    const [wide, deep] = [(right - left) / 2 + WALL * 2, (near - far) / 2 + WALL * 2];
    const box = (spot: Spot, a: number, b: number): Walk["boxes"][number] => [...this.at(spot), SIDE, a, b];
    const mid = this.#middle;
    return {
      boxes: [
        box([left - WALL, z], WALL, deep),
        box([right + WALL, z], WALL, deep),
        box([x, far - WALL], wide, WALL),
        box([x, near + WALL], wide, WALL),
      ],
      room: [mid.x - 40, mid.x + 40, mid.z - 40, mid.z + 40],
    };
  }
  /** Where a point of it is on the page, in its pixels. */
  page(p: T.Vector3, [wide, high]: readonly [number, number]): [x: number, y: number] {
    this.#looks(wide / high);
    const [x, y] = new Looks(this.eye, [wide, high]).page(this.point(p));
    return [x, y];
  }
  step(dt: number, time: number, page: readonly [number, number, number]) {
    const aspect = page[0] / page[1];
    this.room.step(dt, time, aspect < 1);
    // The light may change while one is there, when it gets dark.
    const { sun, shade, edge } = this.room.light;
    this.#sun.set(sun);
    this.#shade.set(shade);
    this.#edge.set(edge);
    this.#looks(aspect);
    this.#names.step(this.room.group, this.under, this.eye, page, 1);
  }
  #looks(aspect: number) {
    const { from, to, fov } = this.room.shot[which(aspect < 1)];
    const eye = this.eye;
    eye.fov = fov;
    eye.aspect = aspect;
    eye.near = 0.2;
    eye.far = 70;
    eye.position.copy(this.point(new T.Vector3(...from)));
    eye.lookAt(this.point(new T.Vector3(...to)));
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld(true);
  }
  dispose() {
    this.#words.dispose();
  }
  /** Draws it with whoever is in it, and the circles on its floor. */
  draw(gl: T.WebGLRenderer, aspect: number, guests: readonly T.Object3D[]) {
    this.#looks(aspect);
    const homes = guests.map((o) => o.parent);
    this.scene.add(...guests);
    const back = this.#lights(guests);
    gl.render(this.scene, this.eye);
    for (const undo of back) undo();
    guests.forEach((o, i) => {
      homes[i]?.add(o);
    });
  }
  /** Whoever comes in stands in its light, and in that of the street again when they leave. */
  #lights(guests: readonly T.Object3D[]): (() => void)[] {
    const undo: (() => void)[] = [];
    const seen = new Set<object>();
    const change = (u: T.IUniform | undefined, value: unknown) => {
      if (!u || seen.has(u)) return;
      seen.add(u);
      const was = u.value;
      u.value = value;
      undo.push(() => {
        u.value = was;
      });
    };
    for (const g of guests)
      g.traverse((o) => {
        const m = (o as T.Mesh).material;
        if (!(m instanceof T.ShaderMaterial) || !m.uniforms.sunColor || !m.uniforms.shade) return;
        change(m.uniforms.sunColor, this.#sun);
        change(m.uniforms.shade, this.#shade);
        change(m.uniforms.edge, this.#edge);
        change(m.uniforms.sun, this.#light);
      });
    return undo;
  }
}
