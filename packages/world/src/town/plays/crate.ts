import * as T from "three";
import type { Shot, Stage } from "../live";
import { unmirrored } from "../reflected";
import { Board } from "./board";
import { Mark } from "./choices";
import { Craft } from "./craft";
import { applesOf, CUTS, Painted } from "./cutouts";
import { berry, melon, orange, seeded, stripes } from "./fruits";
import { Crowd, chance } from "./inked";
import { metals } from "./metal";
import { APPLE_CART, BERRY_STAND, FRUIT } from "./stands";
import { type ByHand, ease } from "./steps";
import { Timber } from "./timber";

/** A whole stand with its van is inside this ball. */
export const STAND = new T.Sphere(new T.Vector3(0, 1.5, 1.3), 4.9);
/** The circles lie as far before both of them. */
const { pads: PADS } = FRUIT;
/** What lies in the box. The fruit stand has the first two, and one comes after the other. */
export type FruitKind = "orange" | "melon" | "apple" | "berry";
const GROUND = { orange: FRUIT, melon: FRUIT, apple: APPLE_CART, berry: BERRY_STAND } as const;
/** How far apart the circles are that one chooses from. */
const NEXT = 1.68;
/** The lower edge of the box: how high, and how far before the stand. And how far it leans back. */
const EDGE = [0.5, 3.15] as const;
const LEANS = 0.86;
/** The box of the strawberries lies flatter, so that one sees their baskets over it. */
const FLAT = 1.05;
/** That of the apples is lower, and stands steeper. */
const STEEP = 0.66;
/** The paper that each strawberry lies in, in the colour of its basket. */
export const PAPERS = ["#9f86e0", "#63bdb0", "#e2b45f"] as const;
/** The most that the places for the oranges take, and the most that one of them takes. */
const ROOM = [4.3, 2.35] as const;
const PLACE = { orange: 0.46, melon: 0.62, apple: 0.5, berry: 0.46 } as const;
/** The box of the apples is narrower than their van, whose wheels are seen beside it. Over the box of the strawberries one still sees their baskets. */
const ROOMS: Partial<Record<FruitKind, readonly [wide: number, high: number]>> = {
  apple: [3.7, 2.6],
  berry: [3.5, 1.8],
};
const RIM = 0.13;
/** Its board is made of so many of them, one over the other. */
const PLANKS = 3;
const MOST = 200;
/** Oranges that found no place lie on the ground, so many in a line. */
const LINE = 10;
const LOOSE = 0.24;
/** From one row to the next, and from one orange to the next, while it is packed. */
const ROW = 0.16;
const ONE = 0.018;
const POPS = 0.28;
const TURNS = 0.9;
const HUES = ["#8a5cf0", "#2fb5a8"] as const;
/** Strawberries fly out of their baskets one after the other, and wait a moment whenever a row is full. */
const FLIES = { long: 0.5, next: 0.09, all: 2.2, full: 0.3, high: 0.5 } as const;
const HOLE = "#3a2116";
const WRONG = "#ff6a4d";
/** The ring of one that comes back to check it. What is missing has an empty ring. */
const BACK = "#9fe8dc";
/** Those that weren't counted are dull. */
const DULL = new T.Color(0.62, 0.52, 0.7);
const FULL = new T.Color(1, 1, 1);
/** From so near a finger may begin to cut, and so far it goes, next to how wide the fruit is. */
const NEAR = 1.3;
const STROKE = 0.55;
/** When it is right each row jumps, one after the other. */
const GLAD = { after: 0.25, next: 0.12, long: 0.4 } as const;

/**
 * What lies in one place: an orange, one that is counted wrong, nothing, nothing where there should be one, or nothing
 * because it was taken away. `back`: one that was taken and is put back, to check it.
 */
export type Place = "fruit" | "lost" | "empty" | "lacks" | "gone" | "back";
export interface CrateLook {
  /** Another name is another box, which is packed from the beginning. */
  name: string;
  rows: number;
  cols: number;
  /** Row after row, from the one that is furthest away, and from left to right. */
  places: readonly Place[];
  /** From this column on it is the second part, and both parts have a colour. */
  part: number | null;
  /** Oranges that lie on the ground. */
  out: number;
  /** It was turned, so its rows are columns. */
  turned: boolean;
  /** What happens when it is right, and whether one gets something of it. Null as long as nothing does. */
  treat: "plain" | "prize" | null;
  /** Written beside the rows, and over the parts of the box. */
  side: string;
  over: readonly string[];
  /** Out of which basket each comes, in the order in which they come: first those in the box, and then those beside it. */
  of?: readonly number[];
}

/** Everything in the box that is alike is drawn in one go, and each has its own size. */
class Alike {
  readonly mesh: T.InstancedMesh;
  readonly #hue = new T.Color();
  constructor(shape: T.BufferGeometry, paint: T.Material, most: number) {
    this.mesh = new T.InstancedMesh(shape, paint, most);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
  }
  set(i: number, x: number, y: number, z: number, size: number) {
    this.mesh.setMatrixAt(i, m4.makeScale(size, size, size).setPosition(x, y, z));
  }
  tint(i: number, color: string) {
    this.mesh.setColorAt(i, this.#hue.set(color));
  }
  done(count: number) {
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
/** A round place in the board: the light comes from above, so its upper side is in the shade. */
function hollow(craft: Craft): T.Material {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const c = canvas.getContext("2d");
  if (c) {
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, "#1b0c08");
    g.addColorStop(0.55, "#3a1f15");
    g.addColorStop(1, "#5d3825");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    c.strokeStyle = "#1a0a08";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(32, 32, 30, 0, Math.PI * 2);
    c.stroke();
  }
  const map = craft.own(new T.CanvasTexture(canvas));
  map.colorSpace = T.SRGBColorSpace;
  return craft.own(new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
}
/** Which of its seven paintings lies in this place, so that no two alike are beside each other. */
const KINDS = [0, 1, 2, 1, 3, 4, 5, 6] as const;
const kindOf = (i: number, cols: number) =>
  KINDS[((i % cols) + Math.floor(i / cols) * 3) % KINDS.length] as number;
/** There is a fruit in it. */
const lying = (p: Place | undefined) => p === "fruit" || p === "lost" || p === "back";
const m4 = new T.Matrix4();
const M4 = new T.Matrix4();
const V3 = new T.Vector3();
const V4 = new T.Vector3();
const V5 = new T.Vector3();
const TILT = new T.Euler();

/** A box that leans before the fruit stand, and is packed with rows of oranges that are all as long. */
export class Crate {
  readonly craft: Craft;
  readonly #calm: boolean;
  /** It leans back, and in it lies what is turned. */
  readonly #leans = new T.Group();
  readonly #tilt: number;
  readonly #turns = new T.Group();
  /** Its board, and the rims around it. */
  readonly #box: Timber;
  readonly #feet: Timber;
  readonly #parts: T.Mesh[];
  /** It as it was painted, where there is such a painting. */
  readonly #board: Board | null = null;
  readonly #holes: Painted | null = null;
  readonly #fruit: Crowd | Painted;
  /** Where the baskets are that they come out of, as the ground of this stand sees it. */
  baskets: readonly T.Vector3[] = [];
  readonly #wells: Alike;
  readonly #rings: Alike;
  readonly #loose: Crowd | Painted;
  /** What one does by hand with one of them. */
  readonly hand: ByHand;
  /** What lies over the box turns with it. Its middle is the middle of the box. */
  readonly lid = new T.Group();
  readonly kind: FruitKind;
  /** One of them was taken, or may be: which place it has, and whether it is still there. */
  #one = -1;
  #glad = false;
  /** For how long the rows have been jumping. */
  #joy = 0;
  readonly #side: Mark;
  readonly #over: Mark[];
  #look: CrateLook | null = null;
  #time = 0;
  #turn = 0;
  #moves = true;
  /** When each orange comes, and whether it was there already. */
  #after: number[] = [];
  #there = 0;
  /** How large one place is, and how large the box is shown now. */
  #unit: number = PLACE.orange;

  /** `by`: what one does by hand with one of them, once it is solved. */
  constructor(stage: Stage, kind: FruitKind, by: (craft: Craft) => ByHand) {
    this.#calm = stage.calm;
    this.kind = kind;
    const [x, z, turn] = GROUND[kind].ground;
    const craft = new Craft(stage, x, z, turn);
    this.craft = craft;
    craft.bounds = STAND;
    const map = metals(craft);
    // What lies behind its planks, its posts, its rims, the planks, and the light edge of what is above.
    const beams = [
      "#33231f",
      "#b9bdba",
      "#a6aaa8",
      "#9a9e9b",
      "#ccd0cc",
      "#a3a7a3",
      "#8c918e",
      "#b0b4b0",
      "#f4f0e6",
    ];
    this.#box = new Timber(craft, map, beams, [1, 2]);
    this.#feet = new Timber(
      craft,
      map,
      (kind === "berry" ? [0, 1, 2, 3] : [0, 1]).map(() => "#a9ada9"),
      [0, 1, 2, 3],
    );
    craft.add(this.#feet.group);
    this.#parts = HUES.map((color) => {
      const m = craft.mesh(craft.own(new T.PlaneGeometry(1, 1)), craft.plain(color, 0.92));
      m.visible = false;
      return m;
    });
    const plain = (color: string, opacity: number) =>
      craft.own(new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    const fruit = (most: number) =>
      kind === "melon"
        ? new Crowd(craft, melon(), most, { shine: 0.7, map: stripes(craft) })
        : kind === "apple"
          ? applesOf(craft, most)
          : kind === "berry"
            ? new Crowd(craft, berry(), most, { shine: 0.8, map: seeded(craft), line: 0.0011 })
            : new Crowd(craft, orange(), most, { shine: 1 });
    this.#fruit = fruit(MOST);
    this.#loose = fruit(MOST);
    this.hand = by(craft);
    // Each strawberry lies in paper with the colour of its basket.
    this.#wells =
      kind === "berry"
        ? new Alike(craft.own(new T.CircleGeometry(0.47, 22)), plain("#ffffff", 0.95), MOST)
        : new Alike(craft.own(new T.CircleGeometry(0.44, 24)), hollow(craft), MOST);
    // A broken ring, so that it isn't told by its colour alone.
    const ring = new T.BufferGeometry();
    const xyz: number[] = [];
    for (let i = 0; i < 9; i++)
      for (const [a, r] of [
        [0, 0.4],
        [0.62, 0.4],
        [0.62, 0.5],
        [0, 0.4],
        [0.62, 0.5],
        [0, 0.5],
      ] as const) {
        const t = ((i + a) / 9) * Math.PI * 2;
        xyz.push(Math.cos(t) * r, Math.sin(t) * r, 0);
      }
    ring.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    const hot = plain("#ffffff", 1);
    hot.depthTest = false;
    hot.side = T.DoubleSide;
    this.#rings = new Alike(craft.own(ring), hot, MOST);
    this.#rings.mesh.renderOrder = 5;
    for (const a of [this.#wells, this.#rings]) craft.own(unmirrored(a.mesh));
    this.#turns.add(
      this.#box.group,
      ...this.#parts,
      this.#wells.mesh,
      this.#fruit.group,
      this.#rings.mesh,
      this.lid,
    );
    this.#tilt = kind === "berry" ? FLAT : kind === "apple" ? STEEP : LEANS;
    this.#leans.rotation.x = -this.#tilt;
    this.#leans.add(this.#turns);
    craft.add(this.#leans, 0, EDGE[0], EDGE[1]);
    craft.group.add(this.#loose.group);
    if (kind === "apple") {
      this.#board = new Board(craft);
      this.#holes = new Painted(craft, ["hole"], MOST, {
        wide: (CUTS.hole.size[0] * 0.78) / 0.84,
        lies: true,
      });
      this.#turns.add(this.#board.mesh, this.#holes.group);
      craft.add(this.#board.legs, 0, 0, EDGE[1] - 0.06);
      this.#box.group.visible = this.#feet.group.visible = this.#wells.mesh.visible = false;
    }
    craft.solid(0, EDGE[1] - 0.5, 3, 1.4);
    this.#side = new Mark("", [0, 0, 0], 0.66);
    this.#over = HUES.map(() => new Mark("", [0, 0, 0], 0.66));
    for (const { mesh } of [this.#side, ...this.#over]) {
      for (const m of [mesh.material].flat()) m.depthTest = false;
      mesh.renderOrder = 8;
      stage.scene.scene.add(unmirrored(mesh));
      stage.scene.glows.push(mesh);
    }
  }
  /** Another box stands in its place. */
  hide() {
    this.craft.group.visible = false;
    this.hand.stop();
    for (const { mesh } of [this.#side, ...this.#over]) mesh.visible = false;
  }
  /** How large the box is now, how wide one place is, and how far what lies in it comes out of it. */
  get size() {
    const { rows = 1, cols = 1 } = this.#look ?? {};
    const u = this.#unit;
    return { wide: cols * u, high: rows * u, place: u, over: u * 0.92 };
  }
  show(look: CrateLook) {
    this.craft.group.visible = true;
    const before = this.#look;
    this.#look = look;
    const other = before?.name !== look.name;
    const same = !other && before?.rows === look.rows && before.cols === look.cols && before.out === look.out;
    this.#moves = true;
    this.#time = 0;
    if (other) this.#turn = 0;
    if (other || !look.treat) {
      this.#one = -1;
      this.#glad = false;
      this.hand.stop();
    }
    const { rows, cols } = look;
    const own = ROOMS[this.kind];
    const turns = look.part === null && !own;
    const long = Math.max(rows, turns ? cols : rows);
    const [room, tall] = own ?? ROOM;
    // A box that is turned has to find room both ways, and doesn't grow or shrink meanwhile.
    this.#unit = Math.min(PLACE[this.kind], room / cols, tall / long);
    // What lay there already stays, and the others come one row after the other.
    const { places } = look;
    this.#after = places.map((p, i) => {
      if (!lying(p)) return 0;
      const was = before?.places[i];
      if (same && lying(was)) return -9;
      if (look.of) return this.#leaves(look, places.slice(0, i).filter(lying).length);
      const row = Math.floor(i / cols);
      return (same ? 0 : row * Math.min(ROW, 1.1 / rows)) + (i % cols) * ONE;
    });
    this.#build(look);
    this.#side.write(look.side);
    this.#over.forEach((m, i) => void m.write(look.over[i] ?? ""));
  }
  /** When the one with this number leaves its basket. */
  #leaves({ cols, of = [] }: CrateLook, nth: number) {
    return nth * Math.min(FLIES.next, FLIES.all / of.length) + Math.floor(nth / cols) * FLIES.full;
  }
  /** How many have left each of the baskets. */
  get gone(): number[] {
    const all = this.baskets.map(() => 0);
    const look = this.#look;
    if (!look?.of) return all;
    const lie = look.places.flatMap((p, i) => (lying(p) ? [this.#after[i] ?? 0] : []));
    const many = lie.length + look.out;
    for (let n = 0; n < many; n++) {
      const after = lie[n] ?? this.#leaves(look, n);
      const of = look.of[n] ?? 0;
      if (this.#calm || this.#time >= after) all[of] = (all[of] ?? 0) + 1;
    }
    return all;
  }
  /** The box itself, as large as what lies in it. */
  #build({ rows, cols, part, places, of }: CrateLook) {
    const u = this.#unit;
    const [w, h] = [cols * u, rows * u];
    this.#board?.set(w, h, rows);
    this.#board?.stands(w / 2 - 0.07, EDGE[0] - 0.1);
    const tall = 0.06 + u * 0.5;
    const z = tall / 2 - 0.06;
    this.#box.set(0, [0, 0, -0.045], [w + 0.02, h + 0.02, 0.05]);
    const plank = (h + 0.02) / PLANKS;
    for (let i = 0; i < PLANKS; i++)
      this.#box.set(5 + i, [0, (i - (PLANKS - 1) / 2) * plank, -0.015], [w + 0.02, plank - 0.022, 0.03]);
    for (const e of [-1, 1]) {
      const i = e < 0 ? 0 : 1;
      this.#box.set(
        1 + i,
        [e * (w / 2 + RIM / 2), 0.03, z + 0.02],
        [RIM * 1.15, h + RIM * 2 + 0.17, tall + 0.06],
      );
      // Those that lie are a little lower than those that stand.
      this.#box.set(3 + i, [0, e * (h / 2 + RIM / 2), z - 0.01], [w, RIM, tall - 0.02]);
    }
    // The light lies along its upper edge, as on a board that many hands went over.
    this.#box.set(8, [0, h / 2 + RIM - 0.008, z + tall / 2 - 0.022], [w, 0.022, 0.03]);
    this.#parts.forEach((m, i) => {
      m.visible = part !== null;
      if (part === null) return;
      const [from, to] = i ? [part, cols] : [0, part];
      m.scale.set((to - from) * u - 0.03, h - 0.02, 1);
      m.position.set(((from + to) / 2 - cols / 2) * u, 0, 0.004);
    });
    let [wells, rings, lie] = [0, 0, 0];
    places.forEach((p, i) => {
      const [x, y] = this.#at(i, rows, cols);
      if (p !== "gone" || part !== null) {
        if (this.kind === "berry")
          this.#wells.tint(wells, lying(p) ? (PAPERS[of?.[lie++] ?? 0] ?? HOLE) : HOLE);
        this.#holes?.set(wells, M4.makeScale(u, u, u).setPosition(x, y, 0.008));
        this.#wells.set(wells++, x, y, 0.008, u);
      }
      if (p !== "lost" && p !== "lacks" && p !== "back") return;
      this.#rings.tint(rings, p === "back" ? BACK : WRONG);
      this.#rings.set(rings++, x, y, p === "lacks" ? 0.02 : u * 0.62, u * (p === "back" ? 0.94 : 1.04));
    });
    this.#holes?.done(wells);
    this.#wells.done(wells);
    this.#rings.done(rings);
  }
  /** The one that is nearest to whoever takes it may be taken. */
  #begin({ rows, cols, places, treat }: CrateLook) {
    this.#glad = true;
    if (treat !== "prize") return;
    const { group } = this.craft;
    group.updateWorldMatrix(true, true);
    const all = places.flatMap((p, i) => {
      if (p !== "fruit") return [];
      const [x, y] = this.#at(i, rows, cols);
      return [
        { i, at: group.worldToLocal(this.#turns.localToWorld(new T.Vector3(x, y, this.#unit * 0.34))) },
      ];
    });
    this.hand.another?.();
    const { near: to } = this.hand;
    const far = ({ at }: { at: T.Vector3 }) => at.distanceTo(to);
    const near = all.sort((a, b) => far(a) - far(b))[0];
    if (!near) return;
    this.#one = near.i;
    this.hand.start(near.at, this.#unit * 0.86);
  }
  /** One does something by hand, and sees it from near. */
  get plays() {
    return this.hand.on;
  }
  /** Where the thing that one works on is in the picture, and how wide: both from 0 to 1, as the picture is high. */
  #seen(cam: T.PerspectiveCamera) {
    const on = this.hand.under;
    if (!on) return null;
    const at = this.craft.group.localToWorld(on.at.clone());
    const far = Math.max(0.1, -at.clone().applyMatrix4(cam.matrixWorldInverse).z);
    at.project(cam);
    const wide = on.wide / (2 * far * Math.tan((cam.fov * Math.PI) / 360));
    return { x: ((at.x + 1) / 2) * cam.aspect, y: (1 - at.y) / 2, wide };
  }
  /** A finger begins on it or near it, as one does who cuts through something. */
  under(x: number, y: number, cam: T.PerspectiveCamera) {
    const on = this.#seen(cam);
    return !!on && Math.hypot(x * cam.aspect - on.x, y - on.y) < on.wide * NEAR;
  }
  /** A finger went through it: far enough, and not past it. */
  through(a: readonly [number, number], b: readonly [number, number], cam: T.PerspectiveCamera) {
    const on = this.#seen(cam);
    if (!on) return false;
    const [dx, dy] = [(b[0] - a[0]) * cam.aspect, b[1] - a[1]];
    const long = Math.hypot(dx, dy);
    if (long < on.wide * STROKE) return false;
    const [x, y] = [on.x - a[0] * cam.aspect, on.y - a[1]];
    const aside = Math.abs(x * dy - y * dx) / long;
    return aside < on.wide / 2 && (x * dx + y * dy) / long < long + on.wide * 0.1;
  }
  #at(i: number, rows: number, cols: number): [x: number, y: number] {
    const [r, c] = [Math.floor(i / cols), i % cols];
    return [(c - (cols - 1) / 2) * this.#unit, ((rows - 1) / 2 - r) * this.#unit];
  }
  /** `me`: where the player is, as this place sees it. */
  step(dt: number, cam: T.PerspectiveCamera, on: boolean, me: readonly [x: number, z: number] | null = null) {
    this.craft.step(dt, cam, on);
    const look = this.#look;
    if (!look) return;
    const k = (fast: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * fast));
    this.#there += ((on ? 1 : 0) - this.#there) * k(on ? 3 : 8);
    if (this.#moves) this.#go(look, dt);
    // Whoever walks on leaves it as it is.
    if (!on && this.hand.does) this.hand.stop();
    this.hand.step(dt, cam, me);
    const much = (this.#calm ? 1 : Math.min(1, Math.max(0, (this.#time - 0.5) * 3))) * this.#there;
    // From near one would read them across the whole picture.
    this.#write(look, this.plays ? 0 : much, cam);
  }
  #go(look: CrateLook, dt: number) {
    const { rows, cols, places, out } = look;
    this.#time += dt;
    const u = this.#unit;
    // First it is full, and then it turns.
    const goal = look.turned ? 1 : 0;
    const by = this.#calm ? 1 : dt / TURNS;
    this.#turn = goal > this.#turn ? Math.min(goal, this.#turn + by) : Math.max(goal, this.#turn - by);
    const t = this.#turn * this.#turn * (3 - 2 * this.#turn);
    const [w, h] = [cols * u, rows * u];
    // The lower edge stays where it is, however it lies.
    const tall = Math.abs(Math.cos((t * Math.PI) / 2)) * h + Math.abs(Math.sin((t * Math.PI) / 2)) * w;
    this.#turns.rotation.z = (-t * Math.PI) / 2;
    this.#turns.position.set(0, tall / 2 + RIM, Math.sin(Math.PI * t) * 0.35);
    const wide = (1 - t) * w + t * h;
    for (let i = 0; i < (this.kind === "berry" ? 4 : 2); i++) {
      // Those at the back are as high as the box is there.
      const back = i > 1 ? tall * 0.9 : 0;
      const high = EDGE[0] + 0.1 + back * Math.cos(this.#tilt) - (back && 0.14);
      const [x, z] = [(i % 2 ? 1 : -1) * (wide / 2 - 0.05), EDGE[1] - 0.02 - back * Math.sin(this.#tilt)];
      this.#feet.set(i, [x, high / 2 - 0.02, z], [0.13, high, 0.13]);
    }
    const comes = (after: number) => {
      if (this.#calm || after < 0) return 1;
      const q = Math.min(1, Math.max(0, (this.#time - after) / POPS));
      return q <= 0 ? 0 : 1 + 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2;
    };
    let [n, nth] = [0, 0];
    const from = look.of ? this.#from() : [];
    places.forEach((p, i) => {
      if (!lying(p)) return;
      const basket = from[look.of?.[nth++] ?? -1];
      // The one that was taken is in somebody's hand.
      if (i === this.#one && this.hand.took) return;
      const way = basket ? this.#flown(this.#after[i] ?? 0) : 1;
      const size = basket ? (way > 0 ? 1 : 0) : comes(this.#after[i] ?? 0);
      if (size <= 0) return;
      const [x, y] = this.#at(i, rows, cols);
      // Those that weren't counted are dull, and have a ring around them.
      this.#fruit.tint(n, p === "lost" ? DULL : FULL);
      const lies = this.kind === "berry" ? 0.3 : 0.9;
      M4.makeRotationFromEuler(
        TILT.set(
          lies + (1 - way) * 5,
          // Every apple shows another side of its skin.
          this.kind === "apple" ? chance(i + 11) * 6.3 : 0,
          this.#turns.rotation.z * -1 + 0.2 * Math.sin(i * 7),
        ),
      );
      const s = u * size * (this.kind === "berry" ? 0.76 : 0.86);
      const row = look.turned ? cols - 1 - (i % cols) : rows - 1 - Math.floor(i / cols);
      const jump = Math.min(1, Math.max(0, (this.#joy - GLAD.after - row * GLAD.next) / GLAD.long));
      const up = this.#calm || !this.#glad ? 0 : Math.sin(Math.PI * jump) * 0.6;
      const at = V4.set(x, y, u * (0.34 + (1 - size) * 1.4 + up));
      if (basket && way < 1) {
        at.lerpVectors(basket, V5.copy(at), ease(way));
        at.y += Math.sin(Math.PI * way) * FLIES.high;
        at.z += Math.sin(Math.PI * way) * FLIES.high;
      }
      this.#fruit.set(n++, M4.scale(V3.set(s, s, s)).setPosition(at), kindOf(i, cols));
    });
    this.#fruit.done(n);
    for (let i = 0; i < Math.min(out, MOST); i++) {
      const [line, at] = [Math.floor(i / LINE), i % LINE];
      const many = Math.min(LINE, out - line * LINE);
      const basket = this.baskets[look.of?.[nth + i] ?? -1];
      const way = basket ? this.#flown(this.#leaves(look, nth + i)) : 1;
      const size = basket ? (way > 0 ? 1 : 0) : comes(0.7 + i * 0.04);
      const s = Math.max(1e-4, LOOSE * size);
      M4.makeRotationFromEuler(TILT.set(0.8 + i, i * 2, 0)).scale(V3.set(s, s, s));
      this.#loose.set(
        i,
        M4.setPosition(
          this.#lands(
            V4.set((at - (many - 1) / 2) * LOOSE * 1.12, LOOSE * 0.46, EDGE[1] + 0.42 + line * LOOSE * 1.1),
            basket,
            way,
          ),
        ),
      );
    }
    this.#loose.done(out);
    if (this.#glad) this.#joy += dt;
    const still =
      this.#time > (look.of ? 5.5 : 2.6) && this.#turn === goal && (!this.#glad || this.#joy > 2.5);
    // As long as one may be taken the box is drawn again.
    if (still && !this.plays) this.#moves = false;
    if (look.treat && !this.#glad && this.#turn === goal) {
      this.#joy = 0;
      this.#begin(look);
    }
  }
  /** How far one is on its way out of its basket, from 0 to 1. */
  #flown(after: number) {
    return this.#calm ? 1 : Math.min(1, Math.max(0, (this.#time - after) / FLIES.long));
  }
  #lands(at: T.Vector3, basket: T.Vector3 | undefined, way: number) {
    if (!basket || way >= 1) return at;
    at.lerpVectors(basket, V5.copy(at), way);
    at.y += Math.sin(Math.PI * way) * FLIES.high * 2;
    return at;
  }
  /** Where the baskets are, as what lies in the box sees it. */
  #from() {
    const { group } = this.craft;
    group.updateWorldMatrix(true, true);
    return this.baskets.map((b) => this.#turns.worldToLocal(group.localToWorld(b.clone())));
  }
  /** How many rows there are, and how many lie in each of them or in each part. */
  #write(look: CrateLook, much: number, cam: T.PerspectiveCamera) {
    const u = this.#unit;
    const t = this.#turn > 0.5;
    const [w, h] = t ? [look.rows * u, look.cols * u] : [look.cols * u, look.rows * u];
    const [s, c] = [Math.sin(this.#tilt), Math.cos(this.#tilt)];
    /** A point of the box that leans: to the right of its middle, and from its lower edge up. */
    const on = (x: number, up: number) => this.craft.out([x, EDGE[0] + up * c + 0.1, EDGE[1] - up * s + 0.1]);
    const turns = this.#turn > 0.02 && this.#turn < 0.98 ? 0 : much;
    this.#side.move(on(-w / 2 - 0.42, h / 2 + RIM));
    this.#side.step(look.side ? turns : 0, cam);
    const [all, part] = [look.cols, look.part];
    this.#over.forEach((m, i) => {
      const mid = part === null ? 0 : ((i ? part + all : part) / 2 - all / 2) * u;
      m.move(on(mid, h + RIM * 2 + 0.3));
      m.step(look.over[i] ? turns : 0, cam);
    });
  }
  /** The three circles before the box, from left to right. */
  get pads() {
    return [-NEXT, 0, NEXT].map((x) => this.craft.spot(x, PADS));
  }
  shot(upright: boolean): Shot {
    if (this.plays) return this.craft.shot(...this.hand.shot(upright));
    // The roof of the van is under the words, also where the picture is low.
    if (this.kind === "berry" && !upright) return this.craft.shot([0, 6.9, 12.6], [0, 1.75, 3], 47);
    if (this.kind === "apple" && !upright) return this.craft.shot([0, 6.9, 12.6], [0, 1.5, 3], 45);
    return upright
      ? this.craft.shot([0, 8.7, 14.1], [0, 0.35, 3.1], 54)
      : this.craft.shot([0, 4.9, 11.4], [0, 1.5, 3], 43);
  }
  dispose() {
    for (const m of [this.#side, ...this.#over]) m.dispose();
    this.craft.dispose();
  }
}
