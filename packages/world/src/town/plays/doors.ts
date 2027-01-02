import * as T from "three";
import type { Shot, Stage } from "../live";
import { Mark } from "./choices";
import { Craft, INK, paintFace } from "./craft";
import { doorway, POST, type Point, THICK } from "./doorway";
import { DOORWAYS } from "./stands";

/** The doors stand across the middle of the square of shapes, and one looks at them from the south. */
const { ground: GROUND } = DOORWAYS;
/** Where each of them stands, and how high its sill is. */
const PLACES = [-2.72, 0, 2.72] as const;
const SILL = 0.14;
/** How deep a frame is. */
const DEEP = 0.13;
/** The circles before the doors, and those of the reasons. */
const PADS = 1.05;
const REASONS = 5.35;
/** Alone in the middle it is so much larger. */
const LARGE = 1.3;
/** The tiles on the ground before the doors: their middle, and how far they reach. */
const TILES = [3.15, 1.22] as const;
/** How much a bent side goes out, next to its length. */
const BOW = 0.34;
/** From one side to the next, while they are counted, in seconds. */
const NEXT = 0.32;
/** A door as near as this to the line from the camera to the player would hide them. */
const AWAY = 2.6;
/** In an upright window wider than this, next to its height, the controls come up close to the circles of the reasons. */
const LOW = 0.53;
/** So far to the side one still sees whoever stands there, upright. */
const ROOM = 2.9;
/** What is written further to the side than this is cut on a narrow phone. */
const WIDEST = 4;
const MOST = 8;
/** A post that isn't there stops nobody. */
const GONE = -9;
const HUES = ["#1fa08f", "#6f4bd1", "#e0982f"] as const;
const WRONG = "#ff6a4d";

export interface DoorShape {
  corners: readonly Point[];
  /** From this corner to the next one it isn't straight, or there is nothing. */
  bent?: number;
  open?: number;
}
export interface DoorsLook {
  /** Another name is another three. */
  name: string;
  doors: readonly DoorShape[];
  /** Arrows on the ground show what one does here. */
  calls: readonly boolean[];
  /** The sides of this one are counted. */
  counts: number | null;
  /** On each of them so many sides shine, the left ones, which one sees whole: there one begins to count. */
  lit: 0 | 1 | 2;
  /** And this much of each is filled: the first triangle that one may cut out of it. */
  slice: boolean;
  /** This one is cut into triangles out of one corner. */
  cut: number | null;
  /** Only this one stands there, large and in the middle. */
  alone: number | null;
  /** Tiles around one point: how many sides each has, how many find room, and the angle that is left. */
  tiles: { sides: number; many: number; angle: number; left: number } | null;
}

/** Each side of a door as the points it goes through. */
const sidesOf = ({ corners, bent }: DoorShape): Point[][] =>
  corners.map((a, i) => {
    const b = corners[(i + 1) % corners.length] ?? a;
    if (i !== bent) return [a, b];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(dx, dy);
    // A part of a circle, going out of the shape.
    const r = (long / 2) * ((1 + 4 * BOW * BOW) / (4 * BOW));
    const half = Math.asin(long / 2 / r);
    return Array.from({ length: 15 }, (_, k): Point => {
      const t = (k / 14) * 2 - 1;
      const out = r * (Math.cos(half * t) - Math.cos(half));
      const along = (r * Math.sin(half * t)) / long + 0.5;
      return [a[0] + dx * along + (dy / long) * out, a[1] + dy * along - (dx / long) * out];
    });
  });
const normal = (a: Point, b: Point): Point => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[1] - a[1]) / d, -(b[0] - a[0]) / d];
};
/** For every point of a side how far out the frame goes there, so that two sides meet in one line. */
function edges(door: DoorShape): { at: Point[]; out: Point[] }[] {
  const sides = sidesOf(door);
  return sides.map((at, i) => {
    const before = i === 0 ? sides.length - 1 : i - 1;
    const after = (i + 1) % sides.length;
    const last = (n: number): [Point, Point] => {
      const s = sides[n] as Point[];
      return [s[s.length - 2] as Point, s[s.length - 1] as Point];
    };
    const first = (n: number): [Point, Point] => {
      const s = sides[n] as Point[];
      return [s[0] as Point, s[1] as Point];
    };
    const out = at.map((p, k): Point => {
      const into =
        k > 0 ? normal(at[k - 1] as Point, p) : before === door.open ? null : normal(...last(before));
      const from =
        k < at.length - 1
          ? normal(p, at[k + 1] as Point)
          : after === door.open
            ? null
            : normal(...first(after));
      const [m, n] = [into ?? from ?? [0, 0], from ?? into ?? [0, 0]];
      const k2 = 1 / Math.max(0.35, 1 + m[0] * n[0] + m[1] * n[1]);
      return [(m[0] + n[0]) * k2, (m[1] + n[1]) * k2];
    });
    return { at, out };
  });
}

/** A triangle that one cuts out of a door, a little smaller than it is, so that a line of light stays between two. */
function slice(o: Point, p: Point, q: Point): { shape: T.BufferGeometry; mid: Point } {
  const mid: Point = [(o[0] + p[0] + q[0]) / 3, (o[1] + p[1] + q[1]) / 3];
  const near = ([x, y]: Point): [number, number, number] => [
    mid[0] + (x - mid[0]) * 0.95,
    mid[1] + (y - mid[1]) * 0.95,
    0,
  ];
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute([...near(o), ...near(p), ...near(q)], 3));
  return { shape, mid };
}

/** Faces that are put together into one shape. */
class Faces {
  readonly #xyz: number[] = [];
  readonly #uv: number[] = [];
  readonly #index: number[] = [];
  quad(points: readonly (readonly [number, number, number])[], [u, v, p, q]: readonly number[]) {
    const o = this.#xyz.length / 3;
    for (const a of points) this.#xyz.push(...a);
    this.#uv.push(
      u as number,
      v as number,
      p as number,
      v as number,
      p as number,
      q as number,
      u as number,
      q as number,
    );
    this.#index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  get shape() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.#xyz, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.#uv, 2));
    g.setAttribute("shade", new T.Float32BufferAttribute(new Float32Array(this.#xyz.length / 3).fill(1), 1));
    g.setIndex(this.#index);
    return g;
  }
}
/** The painting of a frame: its front is the lower part, and the sides of it, which lie in the shade, the upper one. */
const FRONT = 0.62;
function frameOf(door: DoorShape): T.BufferGeometry {
  const f = new Faces();
  edges(door).forEach(({ at, out }, i) => {
    if (i === door.open) return;
    let along = 0;
    for (let k = 0; k < at.length - 1; k++) {
      const [a, b] = [at[k] as Point, at[k + 1] as Point];
      const [p, q] = [out[k] as Point, out[k + 1] as Point];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [u, v] = [along / 2.4, (along + long) / 2.4];
      along += long;
      const A = [a[0] + p[0] * THICK, a[1] + p[1] * THICK] as const;
      const B = [b[0] + q[0] * THICK, b[1] + q[1] * THICK] as const;
      for (const z of [DEEP, -DEEP])
        f.quad(
          [
            [...A, z],
            [...B, z],
            [...b, z],
            [...a, z],
          ],
          [u, 0.01, v, FRONT - 0.01],
        );
      for (const [c, d] of [
        [A, B],
        [a, b],
      ] as const)
        f.quad(
          [
            [...c, DEEP],
            [...d, DEEP],
            [...d, -DEEP],
            [...c, -DEEP],
          ],
          [u, FRONT + 0.04, v, 0.98],
        );
    }
    // Where a side is missing one sees the end of the one beside it.
    for (const k of [0, at.length - 1]) {
      const next = k ? (i + 1) % door.corners.length : (i + door.corners.length - 1) % door.corners.length;
      if (next !== door.open) continue;
      const [a, p] = [at[k] as Point, out[k] as Point];
      const A = [a[0] + p[0] * THICK, a[1] + p[1] * THICK] as const;
      f.quad(
        [
          [...A, DEEP],
          [...a, DEEP],
          [...a, -DEEP],
          [...A, -DEEP],
        ],
        [0, FRONT + 0.04, 0.1, 0.98],
      );
    }
  });
  return f.shape;
}
/** All that is inside of it, as one face. */
function filmOf(door: DoorShape): T.BufferGeometry {
  const all = sidesOf(door).flatMap((s) => s.slice(0, -1));
  return new T.ShapeGeometry(new T.Shape(all.map(([x, y]) => new T.Vector2(x, y))));
}
/** A strip along a side, whole or broken into pieces. */
function stripOf({ at, out }: { at: Point[]; out: Point[] }, broken: boolean): T.BufferGeometry {
  const f = new Faces();
  const [low, high] = broken ? [THICK * 0.2, THICK * 0.8] : [THICK * 0.16, THICK * 0.84];
  const between = (k: number): [Point, Point] => {
    const i = Math.min(at.length - 2, Math.floor(k * (at.length - 1)));
    const t = k * (at.length - 1) - i;
    const mix = (a: Point, b: Point): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return [mix(at[i] as Point, at[i + 1] as Point), mix(out[i] as Point, out[i + 1] as Point)];
  };
  const many = broken ? 7 : at.length - 1;
  for (let i = 0; i < many; i++) {
    const [[a, p], [b, q]] = [
      between((i + (broken ? 0.18 : 0)) / many),
      between((i + (broken ? 0.82 : 1)) / many),
    ];
    const put = (c: Point, d: Point, t: number) => [c[0] + d[0] * t, c[1] + d[1] * t, 0] as const;
    f.quad([put(a, p, high), put(b, q, high), put(b, q, low), put(a, p, low)], [0, 0, 1, 1]);
  }
  return f.shape;
}

type Post = [x: number, z: number, r: number];
interface Door {
  group: T.Group;
  frame: T.Mesh;
  film: T.Mesh;
  shape: DoorShape | null;
  /** How large it is and where, and how long until it comes. */
  size: number;
  x: number;
  wait: number;
  /** How much its film still shines after somebody went through it. */
  shines: number;
  /** It stands between the camera and the player, so it isn't there for as long. */
  hides: boolean;
}

/** Three doors in the square, each of them a shape. One walks through them, and sees of each what makes it that shape. */
export class DoorsRow {
  readonly craft: Craft;
  readonly #calm: boolean;
  readonly #doors: Door[];
  readonly #posts: Post[] = [];
  readonly #sides: T.Mesh[];
  readonly #cuts: T.Mesh[];
  /** How many of them there are to see now. */
  #many: [sides: number, cuts: number] = [0, 0];
  readonly #marks: Mark[];
  readonly #tiles: { face: T.Mesh; line: T.LineLoop }[];
  readonly #gap: { face: T.Mesh; line: T.LineLoop };
  readonly #ground = new T.Group();
  readonly #arrows: T.InstancedMesh;
  /** Where each word stands, and when it comes. */
  #said: { at: [number, number, number]; after: number }[] = [];
  #look: DoorsLook | null = null;
  #time = 0;
  #all = 0;
  #there = 0;

  constructor(stage: Stage) {
    this.#calm = stage.calm;
    const craft = new Craft(stage, ...GROUND);
    this.craft = craft;
    const wood = craft.painted(256, 64, (c, w, h) => {
      const front = h * FRONT;
      c.save();
      c.beginPath();
      c.rect(0, h - front, w, front);
      c.clip();
      c.translate(0, h - front);
      paintFace(c, w, front, "#eaa93c", 9, 0.01);
      // Ink at both edges, and light inside of the outer one.
      c.fillStyle = INK;
      c.fillRect(0, 0, w, 3.4);
      c.fillRect(0, front - 3.4, w, 3.4);
      c.fillStyle = "rgb(255 246 214 / 0.62)";
      c.fillRect(0, front - 9, w, 3);
      c.fillStyle = "rgb(120 62 20 / 0.3)";
      c.fillRect(0, 5, w, 6);
      c.restore();
      c.fillStyle = "#9a6122";
      c.fillRect(0, 0, w, h - front);
    });
    for (const m of [wood].flat()) {
      m.side = T.DoubleSide;
      const map = (m as T.ShaderMaterial).uniforms?.map?.value as T.Texture | undefined;
      if (map) map.wrapS = T.RepeatWrapping;
    }
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const c = canvas.getContext("2d");
    if (c) {
      c.fillStyle = "rgb(190 230 250 / 0.26)";
      c.fillRect(0, 0, 256, 256);
      c.strokeStyle = "rgb(255 255 255 / 0.5)";
      c.lineCap = "round";
      for (const [x, y, long, wide] of [
        [60, 128, 74, 9],
        [88, 132, 52, 5],
        [150, 190, 40, 6],
      ] as const) {
        c.lineWidth = wide;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + long, y - long);
        c.stroke();
      }
    }
    const light = craft.own(new T.CanvasTexture(canvas));
    light.repeat.set(1 / 2.6, 1 / 3.1);
    light.offset.set(0.5, 0);
    this.#doors = PLACES.map((x) => {
      const group = new T.Group();
      const frame = craft.mesh(
        new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute([], 3)),
        wood,
      );
      const film = craft.mesh(
        new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute([], 3)),
        craft.own(
          new T.MeshBasicMaterial({ map: light, transparent: true, depthWrite: false, side: T.DoubleSide }),
        ),
      );
      film.renderOrder = 3;
      group.add(frame, film);
      craft.add(group, x, SILL, 0);
      return { group, frame, film, shape: null, size: 0, x, wait: 0, shines: 0, hides: false };
    });
    // What stops one at the two posts of each door. They move with the shape that stands there.
    for (let i = 0; i < PLACES.length * 2; i++) {
      const post: Post = [0, 0, GONE];
      this.#posts.push(post);
      stage.data.walk.posts.push(post);
    }
    const empty = () => new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute([], 3));
    const over = (color: string, opacity: number, order: number) => {
      const m = craft.mesh(
        empty(),
        craft.plain(color, opacity, { side: T.DoubleSide, transparent: true, depthWrite: false }),
      );
      m.renderOrder = order;
      m.visible = false;
      m.frustumCulled = false;
      return m;
    };
    this.#sides = Array.from({ length: MOST }, () => craft.add(over("#fff3c4", 1, 5)));
    this.#cuts = Array.from({ length: MOST - 2 }, (_, i) =>
      craft.add(over(HUES[i % HUES.length] as string, 0.82, 4)),
    );
    craft.add(this.#ground, 0, 0.035, TILES[0]);
    const tile = (color: string, line: string) => {
      const face = over(color, 0.94, 1);
      const edge = new T.LineLoop(empty(), craft.own(new T.LineBasicMaterial({ color: line })));
      edge.frustumCulled = false;
      edge.visible = false;
      edge.renderOrder = 2;
      this.#ground.add(face, edge);
      return { face, line: edge };
    };
    this.#tiles = Array.from({ length: 6 }, (_, i) => tile(HUES[i % HUES.length] as string, "#fffaf0"));
    this.#gap = tile(WRONG, "#fffaf0");
    this.#marks = Array.from({ length: MOST + 1 }, () => new Mark("", [0, 0, 0], 0.62));
    for (const { mesh } of this.#marks) {
      for (const m of [mesh.material].flat()) m.depthTest = false;
      mesh.renderOrder = 8;
      stage.scene.scene.add(mesh);
      stage.scene.glows.push(mesh);
    }
    const arrow = new T.ShapeGeometry(
      new T.Shape(
        [
          [-0.34, -0.14],
          [0, 0.2],
          [0.34, -0.14],
          [0.34, 0.06],
          [0, 0.4],
          [-0.34, 0.06],
        ].map(([x, y]) => new T.Vector2(x, y)),
      ),
    ).rotateX(-Math.PI / 2);
    this.#arrows = craft.many(arrow, craft.plain("#fffaf0", 0.92), PLACES.length * 3);
    this.#arrows.position.y = 0.04;
    this.#arrows.renderOrder = 2;
  }

  show(look: DoorsLook) {
    const before = this.#look;
    this.#look = look;
    const other = before?.name !== look.name;
    if (other)
      this.#doors.forEach((d, i) => {
        const shape = look.doors[i];
        if (!shape) return;
        d.shape = shape;
        d.frame.geometry.dispose();
        d.frame.geometry = frameOf(shape);
        d.film.geometry.dispose();
        d.film.geometry = filmOf(shape);
        // Where a side is missing nothing is closed, so there is nothing that it could hold.
        d.film.visible = shape.open === undefined;
        d.x = PLACES[i] ?? 0;
        d.size = before ? 0 : 1;
        d.wait = i * 0.12;
      });
    if (
      other ||
      before?.counts !== look.counts ||
      before?.lit !== look.lit ||
      before?.slice !== look.slice ||
      before?.cut !== look.cut ||
      before?.alone !== look.alone ||
      before?.tiles?.sides !== look.tiles?.sides
    )
      this.#tell(look);
    this.#stops(look);
  }
  /** One can't walk through the posts of a door, and a door that isn't there stops nobody. */
  #stops(look: DoorsLook) {
    this.#doors.forEach(({ shape }, i) => {
      if (!shape) return;
      doorway(shape.corners).posts.forEach((x, k) => {
        const post = this.#posts[i * 2 + k];
        if (!post) return;
        [post[0], post[1]] = this.craft.spot((PLACES[i] ?? 0) + x, 0);
        post[2] = look.alone === null ? POST : GONE;
      });
    });
  }
  /** What is lit, cut and written is made once for what there is to see now, and comes one after the other. */
  #tell(look: DoorsLook) {
    this.#time = 0;
    this.#said = [];
    for (const m of this.#marks) m.write("");
    const write = (text: string, x: number, y: number, z: number, after: number) => {
      this.#marks[this.#said.length]?.write(text);
      this.#said.push({ at: this.craft.out([x, y, z]), after });
    };
    const place = (i: number): [x: number, size: number] =>
      look.alone === i ? [0, LARGE] : [PLACES[i] ?? 0, 1];
    const set = (m: T.Mesh, shape: T.BufferGeometry, x: number, size: number, z: number) => {
      m.geometry.dispose();
      m.geometry = shape;
      m.position.set(x, SILL * size, z);
      m.scale.setScalar(size);
    };
    for (const m of [...this.#sides, ...this.#cuts]) m.visible = false;
    this.#many = [0, 0];
    look.doors.forEach((door, i) => {
      const all = look.lit ? edges(door) : [];
      for (let k = 0; k < look.lit; k++) {
        const [side, mesh] = [all[all.length - 1 - k], this.#sides[this.#many[0]]];
        if (!side || !mesh) continue;
        set(mesh, stripOf(side, false), PLACES[i] ?? 0, 1, DEEP + 0.02);
        (mesh.material as T.MeshBasicMaterial).color.set("#fff7d6");
        this.#many[0]++;
      }
      const [o, p, q] = door.corners;
      const mesh = this.#cuts[this.#many[1]];
      if (!look.slice || !o || !p || !q || !mesh) return;
      set(mesh, slice(o, p, q).shape, PLACES[i] ?? 0, 1, 0.03);
      const [x, y] = slice(o, p, q).mid;
      write("180°", (PLACES[i] ?? 0) + x, SILL + y, 0.3, 0.3 + this.#many[1]++ * 0.3);
    });
    const counted = look.counts === null ? null : look.doors[look.counts];
    if (counted && look.counts !== null) {
      const [X, size] = place(look.counts);
      let n = 0;
      const all = edges(counted);
      // First those that are sides, and then the one that isn't.
      const order = all
        .map((_, i) => i)
        .sort((a, b) => Number(a === odd(counted)) - Number(b === odd(counted)));
      this.#many[0] = order.length;
      order.forEach((i, k) => {
        const side = all[i];
        const mesh = this.#sides[k];
        if (!side || !mesh) return;
        const bad = i === odd(counted);
        set(mesh, stripOf(side, bad), X, size, DEEP * size + 0.02);
        (mesh.material as T.MeshBasicMaterial).color.set(bad ? WRONG : "#fff7d6");
        const mid = side.at[Math.floor(side.at.length / 2)] as Point;
        const [a, b] = [side.at[0] as Point, side.at[side.at.length - 1] as Point];
        const [mx, my] = side.at.length > 2 ? mid : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const [u, v] = normal(a, b);
        // Out there it would leave the picture of a narrow phone, so it stands inside of the side.
        const away = Math.abs(X + (mx + u * (THICK + 0.2)) * size) > WIDEST ? -0.3 : THICK + 0.2;
        // At the ground it stands over the sill, where one sees it.
        const low = v < -0.9 && my < 0.1;
        if (!bad) n++;
        write(
          bad ? "✗" : `${n}`,
          X + (mx + (low ? 0 : u * away)) * size,
          (SILL + my + (low ? 0.24 : v * away)) * size,
          0.3,
          k * NEXT,
        );
      });
    }
    const cut = look.cut === null ? null : look.doors[look.cut];
    if (cut && look.cut !== null) {
      const [X, size] = place(look.cut);
      const [o] = cut.corners;
      for (let i = 1; o && i < cut.corners.length - 1; i++) {
        const [p, q] = [cut.corners[i] as Point, cut.corners[i + 1] as Point];
        const mesh = this.#cuts[i - 1];
        if (!mesh) continue;
        const { shape, mid } = slice(o, p, q);
        set(mesh, shape, X, size, 0.03);
        this.#many[1]++;
        write("180°", X + mid[0] * size, (SILL + mid[1]) * size, 0.3, 0.3 + (i - 1) * 0.45);
      }
    }
    this.#floor(look, write);
  }
  #floor(look: DoorsLook, write: (text: string, x: number, y: number, z: number, after: number) => void) {
    const { tiles } = look;
    for (const { face, line } of [...this.#tiles, this.#gap]) face.visible = line.visible = false;
    if (!tiles) return;
    const { sides: n, many, angle, left } = tiles;
    const rad = (a: number) => (a * Math.PI) / 180;
    // What is left open looks at whoever stands before it.
    const from = -90 + left / 2;
    const walk = (long: number, start: number) => {
      const all: [number, number][] = [[0, 0]];
      let [x, y] = [0, 0];
      for (let i = 0; i < n - 1; i++) {
        x += Math.cos(rad(start + (i * 360) / n)) * long;
        y += Math.sin(rad(start + (i * 360) / n)) * long;
        all.push([x, y]);
      }
      return all;
    };
    const reach = Math.max(...walk(1, 0).map(([x, y]) => Math.hypot(x, y)));
    const long = TILES[1] / reach;
    const put = (
      { face, line }: { face: T.Mesh; line: T.LineLoop },
      points: readonly [number, number][],
      up: number,
    ) => {
      const shape = new T.ShapeGeometry(new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))).rotateX(
        -Math.PI / 2,
      );
      face.geometry.dispose();
      face.geometry = shape;
      line.geometry.dispose();
      line.geometry = new T.BufferGeometry().setAttribute(
        "position",
        new T.Float32BufferAttribute(
          points.flatMap(([x, y]) => [x, up, -y]),
          3,
        ),
      );
    };
    const word = Math.min(0.86, Math.max(0.56, 0.2 + 0.42 / Math.sin(rad(angle / 2))));
    for (let i = 0; i < many; i++) {
      const tile = this.#tiles[i];
      const start = from + i * angle;
      if (!tile) continue;
      put(tile, walk(long, start), 0.012);
      const a = rad(start + angle / 2);
      write(`${angle}°`, Math.cos(a) * word, 0.12, TILES[0] - Math.sin(a) * word, 0.3 + i * 0.3);
    }
    if (!left) return;
    const wide = Array.from({ length: 9 }, (_, i): [number, number] => {
      const a = rad(-90 - left / 2 + (left * i) / 8);
      return [Math.cos(a) * long, Math.sin(a) * long];
    });
    put(this.#gap, [[0, 0], ...wide], 0.014);
    write(`${left}°`, 0, 0.12, TILES[0] + long + 0.1, 0.5 + many * 0.3);
  }
  /** Somebody went through it. */
  passed(i: number) {
    const d = this.#doors[i];
    if (d) d.shines = 1;
  }
  /** `player`: where whoever plays is, also when they only walk by. */
  step(dt: number, cam: T.PerspectiveCamera, on: boolean, player: readonly [x: number, z: number]) {
    this.craft.step(dt, cam, on);
    const look = this.#look;
    if (!look) return;
    this.#time += dt;
    this.#all += dt;
    const k = (fast: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * fast));
    const [eye, me] = [this.craft.in(cam.position.x, cam.position.z), this.craft.in(...player)];
    // Where the line from the camera to the player goes through the row of the doors.
    const crosses = eye[1] > 0 !== me[1] > 0 ? eye[0] + ((me[0] - eye[0]) * eye[1]) / (eye[1] - me[1]) : null;
    this.#doors.forEach((d, i) => {
      d.wait = Math.max(0, d.wait - dt);
      // Behind them the camera is close, and the frame would lie over the whole picture.
      d.hides = !on && crosses !== null && eye[1] < 0 && Math.abs(crosses - d.x) < AWAY;
      const goal = d.hides ? 0 : look.alone === null ? 1 : look.alone === i ? LARGE : 0;
      if (!d.wait || this.#calm) {
        d.size = d.hides ? 0 : d.size + (goal - d.size) * k(6);
        d.x += ((look.alone === i ? 0 : (PLACES[i] ?? 0)) - d.x) * k(6);
      }
      d.shines = Math.max(0, d.shines - dt * 1.2);
      d.group.visible = d.size > 0.02;
      d.group.scale.setScalar(Math.max(d.size, 1e-3));
      d.group.position.set(d.x, SILL * d.size, 0);
      // While it is cut the glass would only lie over it.
      const film = d.film.material as T.MeshBasicMaterial;
      film.opacity = (look.cut === i ? 0 : 1) * (1 + d.shines);
    });
    this.#there += ((on ? 1 : 0) - this.#there) * k(on ? 2.6 : 8);
    const come = (after: number) =>
      this.#calm ? 1 : Math.min(1, Math.max(0, (this.#time - 0.35 - after) * 5));
    this.#sides.forEach((m, i) => {
      const much = i < this.#many[0] ? come(look.counts === null ? 0 : i * NEXT) : 0;
      m.visible = much > 0.01;
      (m.material as T.MeshBasicMaterial).opacity = much;
    });
    this.#cuts.forEach((m, i) => {
      const much = i < this.#many[1] ? come(0.3 + i * 0.45) : 0;
      m.visible = much > 0.01;
      (m.material as T.MeshBasicMaterial).opacity = much * 0.82;
    });
    const { tiles } = look;
    [...this.#tiles, this.#gap].forEach(({ face, line }, i) => {
      const last = i === this.#tiles.length;
      const much =
        tiles && (last ? tiles.left > 0 : i < tiles.many) ? come(0.3 + (last ? tiles.many : i) * 0.3) : 0;
      face.visible = line.visible = much > 0.01;
      (face.material as T.MeshBasicMaterial).opacity = much * 0.94;
      for (const o of [face, line]) o.scale.setScalar(Math.max(0.01, much));
    });
    this.#marks.forEach((m, i) => {
      const one = this.#said[i];
      if (one) m.move(one.at);
      m.step(one ? come(one.after) * this.#there : 0, cam);
    });
    // Who isn't here yet is called by its circle, and two things never move at once.
    this.#point(on ? look.calls : []);
  }
  /** Arrows run over the ground into every door that one may still go through. */
  #point(calls: readonly boolean[]) {
    const m = new T.Matrix4();
    let n = 0;
    calls.forEach((on, i) => {
      if (!on) return;
      for (let a = 0; a < 3; a++) {
        const t = this.#calm ? (a + 0.5) / 3 : (this.#all * 0.42 + a / 3) % 1;
        const size = Math.sin(Math.PI * t) ** 0.6 * 0.8;
        m.makeScale(size, 1, size).setPosition(this.#before(i), 0, 4.3 - t * 1.9);
        this.#arrows.setMatrixAt(n++, m);
      }
    });
    this.#arrows.count = n;
    this.#arrows.instanceMatrix.needsUpdate = true;
  }
  /** Which door somebody went through on the way from one place to the other, from either side, or -1. */
  through(a: readonly [x: number, z: number], b: readonly [x: number, z: number]) {
    const [p, q] = [this.craft.in(...a), this.craft.in(...b)];
    if (p[1] === q[1] || p[1] > 0 === q[1] > 0) return -1;
    const t = p[1] / (p[1] - q[1]);
    const x = p[0] + (q[0] - p[0]) * t;
    return this.#doors.findIndex(({ shape }, i) => {
      const [left, right] = [shape?.corners[0]?.[0] ?? 0, shape?.corners[1]?.[0] ?? 0];
      const at = x - (PLACES[i] ?? 0);
      return at > left && at < right;
    });
  }
  #before(i: number) {
    return (PLACES[i] ?? 0) + doorway(this.#doors[i]?.shape?.corners ?? []).circle;
  }
  /** The circles before the doors, each before its opening: from there one goes straight through. And those of the reasons. */
  get pads() {
    return PLACES.map((_, i) => this.craft.spot(this.#before(i), PADS));
  }
  get reasons() {
    return [-1.9, 0, 1.9].map((x) => this.craft.spot(x, REASONS));
  }
  /** `at`: whoever plays. Upright the picture is narrow, so it goes along with whoever stands at its edge. */
  shot(upright: boolean, at: readonly [x: number, z: number], aspect: number): Shot {
    const [aside] = this.craft.in(...at);
    const by = Math.sign(aside) * Math.max(0, Math.abs(aside) - ROOM);
    return upright
      ? this.craft.shot([by, 5.4, 17], [by, aspect > LOW ? 0.5 : 1.5, 1.3], 58)
      : this.craft.shot([0, 4.8, 12.6], [0, 1.15, 1.1], 46);
  }
  dispose() {
    for (const d of this.#doors) {
      d.frame.geometry.dispose();
      d.film.geometry.dispose();
    }
    for (const m of [...this.#sides, ...this.#cuts]) m.geometry.dispose();
    for (const { face, line } of [...this.#tiles, this.#gap]) {
      face.geometry.dispose();
      line.geometry.dispose();
    }
    for (const m of this.#marks) m.dispose();
    this.craft.dispose();
  }
}
/** The side that makes it no polygon. */
const odd = ({ bent, open }: DoorShape) => bent ?? open ?? -1;
