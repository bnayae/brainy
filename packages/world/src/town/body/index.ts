import { sentence } from "@brainy/language";
import * as T from "three";
import type { Blob3D } from "../../street/load";
import { Kit, letGo } from "../../ways/kit";
import type { DaySun } from "../data";
import { fire } from "../flame";
import type { Live, Stage } from "../live";
import { Words } from "../words/spots";
import { calledInPlate, type InPlate, PLATE, SAME, type Same, type Skeletons } from "./bones";
import { floors, paints } from "./paint";
import { type BodyData, inkedOf, shapesOf } from "./shapes";

/**
 * What leads on from here, where its name hangs, and where one stands before it. The heart, the brain and the white cell
 * have no name until there is something to do with them: a name asks one to come in.
 */
export const SUBJECTS = [{ name: "DNA", at: [-6.5, 7.4, -30.3], to: [-4.9, -27.2] }] as const;
/** From how near a name is read, and from where on whoever came doesn't need it any more, in metres. */
const [READ, HERE] = [13, 1.4];
/** How far over whoever stands on a bone its name hangs, in metres. */
const OVER = 2.2;
/** Beats in a second, as of somebody who walks. */
const PULSE = 1.25;
/** From how near one sees the ink around a thing, in metres. */
const DRAWN = 34;
/** How large the white cell is in its niche. */
const SMALL = 0.44;

const V = (p: readonly number[]) => new T.Vector3(...(p as [number, number, number]));
const box = new T.Box2();

/**
 * What the hall of skeletons has and no other place: its stone and its roof, the bones, the heart that beats, the strand of
 * DNA that turns, and the plate in the floor whose bones light up under one's feet. Its code comes only with that hall.
 */
export class Body implements Live, Skeletons {
  readonly group = new T.Group();
  /** What throws no shadow. */
  readonly glows: T.Object3D[] = [];
  readonly #data: BodyData;
  readonly #kit: Kit;
  readonly #calm: boolean;
  readonly #beat = { value: new T.Vector4() };
  readonly #helix = new T.Group();
  readonly #white = new T.Group();
  readonly #inks: T.Mesh[] = [];
  readonly #names: readonly { words: Words; at: T.Vector3; to: readonly [number, number] }[];
  readonly #bone = new Words(20);
  readonly #bones: Uint8Array;
  readonly #under = { bone: { value: 0 }, lit: { value: 0 } };
  /** The bone that stands out in the person and in all the others: which one, and how much. */
  readonly #same = { one: { value: new T.Vector2() }, all: { value: new T.Vector2() } };
  #shows: { bone: number; one: boolean; all: boolean; plate: number } = {
    bone: 0,
    one: false,
    all: false,
    plate: 0,
  };
  #t = 0;

  constructor({ scene, calm, data: place, tex }: Stage, blob: Blob3D) {
    const data = blob as unknown as BodyData;
    data.sun = place.mood.sun as DaySun;
    this.#data = data;
    this.#calm = calm;
    this.#kit = new Kit(scene, {});
    const shapes = shapesOf(blob);
    const paint = paints(scene, data, tex);
    const both = (name: string, beat?: T.IUniform<T.Vector4>) => {
      const shape = shapes.get(name) as T.BufferGeometry;
      const shown = new T.Mesh(shape, paint.solid(shape, this.#same[name === "walk" ? "one" : "all"], beat));
      const line = new T.Mesh(inkedOf(shape), paint.ink(shape, beat));
      if (shape.userData.inked) this.#inks.push(line);
      return shape.userData.inked ? [shown, line] : [shown];
    };
    this.#beat.value.set(...data.heart, 0);
    for (const { name } of data.groups)
      if (!["helix", "white"].includes(name))
        this.group.add(...both(name, name === "heart" ? this.#beat : undefined));
    // It turns around its own middle.
    const [x, y, z] = data.helix;
    this.#helix.position.set(x, y, z);
    for (const m of both("helix")) {
      m.position.set(-x, -y, -z);
      this.#helix.add(m);
    }
    this.#white.add(...both("white"), this.#skin());
    this.#white.position.set(...data.cell);
    this.#white.scale.setScalar(SMALL);
    this.group.add(this.#helix, this.#white);
    this.glows.push(
      fire(
        data.fires.map((at, i) => [at, 0.78, 1.15 + 0.1 * (i % 2), 0]),
        this.#kit.time,
        { value: 1 },
      ),
    );
    this.group.add(...this.glows);

    this.#bones = blob.bones as Uint8Array;
    this.#floor(scene, blob.light as Uint8Array);
    this.#names = SUBJECTS.map(({ name, at, to }) => {
      const words = new Words(17);
      words.write(name, name === "DNA" ? "ltr" : "rtl");
      return { words, at: V(at), to };
    });
    const over = [...this.#names.map((n) => n.words.mesh), this.#bone.mesh];
    this.glows.push(...over);
    this.group.add(...over);
  }

  /** The skin of the white cell. */
  #skin() {
    const g = new T.SphereGeometry(1.5, 48, 32);
    const p = g.getAttribute("position");
    const v = new T.Vector3();
    const wave = ({ x, y, z }: T.Vector3, f: number, o: number) =>
      Math.sin(x * f + 1.7 * Math.sin(y * f * 0.8 + o)) *
        Math.cos(y * f * 1.1 + 1.3 * Math.sin(z * f * 0.9 - o)) *
        0.5 +
      0.5 * Math.sin(z * f * 1.05 + 1.5 * Math.sin(x * f * 0.7 + o * 2));
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const r = 1.42 + 0.1 * wave(v, 3.1, 0.4) + 0.12 * (1 - Math.abs(wave(v, 8.5, 1.9))) ** 2;
      p.setXYZ(i, v.x * r, v.y * r * 0.96, v.z * r);
    }
    g.computeVertexNormals();
    const skin = this.#kit.pane(
      g,
      "void main(){vec3 V=normalize(cameraPosition-vP),N=normalize(vN),S=normalize(vec3(.3,.8,.2));if(dot(N,V)<0.)N=-N;float f=pow(1.-dot(N,V),1.9),l=dot(N,S)*.5+.5,hot=smoothstep(.955,.985,dot(reflect(-V,N),S));vec3 c=mix(vec3(.50,.42,.58),vec3(1.,.90,.80),l);gl_FragColor=vec4(mix(c,vec3(.80,.70,.90),f*.5)+hot*.3,clamp(.30+.56*f+hot*.5+.10*l,0.,1.));}",
      {},
      { transparent: true, side: T.FrontSide, depthWrite: false },
    );
    skin.renderOrder = 4;
    return skin;
  }
  /** The floor has its light as a picture, and knows which bone somebody stands on. */
  #floor(scene: Stage["scene"], light: Uint8Array) {
    const { side } = this.#data.plate;
    const { wide, deep } = this.#data.floor;
    const map = new T.DataTexture(this.#bones, side, side, T.RedFormat);
    const four = new Uint8Array(wide * deep * 4).fill(255);
    for (let i = 0; i < wide * deep; i++) four.set(light.subarray(i * 3, i * 3 + 3), i * 4);
    const lies = new T.DataTexture(four, wide, deep, T.RGBAFormat);
    [lies.minFilter, lies.magFilter] = [T.LinearFilter, T.LinearFilter];
    for (const t of [map, lies]) t.needsUpdate = true;
    this.#maps = [map, lies];
    floors(scene, this.#data, {
      lightMap: { value: lies },
      bones: { value: map },
      bone: this.#under.bone,
      litBone: this.#under.lit,
    });
  }
  #maps: T.DataTexture[] = [];
  /** Which bone is there, from 1 on. 0: none. */
  #boneAt(x: number, z: number) {
    const { square, plate } = this.#data;
    const [i, j] = [x - square.at[0], z - square.at[1]].map((v) =>
      Math.floor((v / (2 * square.r) + 0.5) * plate.side),
    ) as [number, number];
    return i < 0 || j < 0 || i >= plate.side || j >= plate.side ? 0 : (this.#bones[j * plate.side + i] ?? 0);
  }
  under(x: number, z: number): InPlate | null {
    return PLATE[this.#boneAt(x, z) - 1]?.[0] ?? null;
  }
  show(bone: Same | null, who: "one" | "all" = "all", plate?: string) {
    this.#shows = {
      bone: bone ? SAME.indexOf(bone) + 1 : 0,
      one: !!bone,
      all: !!bone && who === "all",
      plate: PLATE.findIndex(([id]) => id === plate) + 1,
    };
  }
  call(on: boolean) {
    this.#calls = on;
  }
  #calls = false;
  /** What stands out comes softly, and breathes. */
  #stands(dt: number) {
    const { bone, one, all } = this.#shows;
    for (const [u, on] of [
      [this.#same.one.value, one],
      [this.#same.all.value, all],
    ] as const) {
      // One bone goes before another one comes.
      const goal = on && (u.x === bone || u.y < 0.02) ? 0.82 + 0.18 * Math.sin(this.#t * 3.2) : 0;
      if (on && u.y < 0.02) u.x = bone;
      u.y += (goal - u.y) * (this.#calm ? 1 : 1 - Math.exp(-dt * 6));
    }
  }
  /** How much the camera should rise, from 0 to 1: from higher one reads the plate. */
  rises(x: number, z: number): number {
    const { at, r } = this.#data.square;
    return T.MathUtils.smoothstep(r - Math.hypot(x - at[0], z - at[1]), 0, 2.6);
  }
  /** The name under a finger (from 0 to 1, from the left and from the top), and where one goes then. */
  tap(x: number, y: number, cam: T.PerspectiveCamera): readonly [number, number] | null {
    const p = new T.Vector3();
    for (const { words, to } of this.#names) {
      if (!words.mesh.visible) continue;
      p.copy(words.mesh.position).project(cam);
      const [a, b] = [(p.x + 1) / 2, (1 - p.y) / 2];
      box.min.set(a - 0.05 - 0.09 / Math.max(0.5, cam.aspect), b - 0.035);
      box.max.set(a + 0.05 + 0.09 / Math.max(0.5, cam.aspect), b + 0.035);
      if (p.z < 1 && box.containsPoint(new T.Vector2(x, y))) return to;
    }
    return null;
  }

  step(
    dt: number,
    _eye: T.Vector3,
    cam: T.PerspectiveCamera,
    page: readonly [number, number, number],
    her: T.Vector3 = _eye,
  ) {
    const go = this.#calm ? 0 : dt;
    this.#t += go;
    this.#kit.time.value = this.#t;
    for (const m of this.#inks)
      m.visible = (m.geometry.boundingSphere?.distanceToPoint(cam.position) ?? 0) < DRAWN;
    if (go) {
      this.#helix.rotation.y = this.#t * 0.22;
      // Twice and a rest, as a heart does.
      const k = (this.#t * PULSE) % 1;
      const hit = (from: number) => Math.exp(-(((k - from) / 0.07) ** 2));
      this.#beat.value.w = 0.03 * hit(0.12) + 0.02 * hit(0.34);
      this.#white.position.y = this.#data.cell[1] + 0.03 * Math.sin(this.#t * 1.1);
      this.#white.rotation.y = 0.25 * Math.sin(this.#t * 0.5);
    }
    this.#stands(dt);
    const bone = this.#boneAt(her.x, her.z);
    // Less than zero is every bone of the plate.
    const told = bone || this.#shows.plate || (this.#calls ? -1 : 0);
    const { lit } = this.#under;
    if (told && told !== this.#under.bone.value) {
      this.#under.bone.value = told;
      lit.value = this.#calm ? 1 : Math.min(lit.value, 0.25);
      if (bone) this.#bone.write(sentence(calledInPlate(PLATE[bone - 1]?.[0] ?? "")), "rtl");
    }
    const goal = told < 0 ? (this.#calm ? 0.8 : 0.5 + 0.4 * Math.sin(this.#t * 4)) : told ? 1 : 0;
    lit.value += (goal - lit.value) * (this.#calm ? 1 : 1 - Math.exp(-dt * 7));
    this.#bone.shown = bone > 0;
    const wide = [page[0], page[1]] as const;
    this.#bone.step(dt, new T.Vector3(her.x, her.y + OVER, her.z), cam, wide, this.#calm);
    for (const { words, at, to } of this.#names) {
      const far = Math.hypot(at.x - her.x, at.z - her.z);
      const ahead = at.clone().project(cam);
      words.shown =
        !bone &&
        far < READ &&
        Math.hypot(to[0] - her.x, to[1] - her.z) > HERE &&
        ahead.z < 1 &&
        Math.abs(ahead.x) < 1 &&
        Math.abs(ahead.y) < 0.95;
      words.step(dt, at, cam, wide, this.#calm);
    }
  }
  dispose() {
    for (const { words } of this.#names) words.dispose();
    this.#bone.dispose();
    for (const t of this.#maps) t.dispose();
    letGo(this.group);
  }
}
