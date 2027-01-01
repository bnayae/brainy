import * as T from "three";
import { Mark } from "./choices";
import type { Craft } from "./craft";
import { ball, hose, orange, rod } from "./fruits";
import { Crowd, chance, flying, joined, type Paint, thing, toned } from "./inked";
import { made, metals } from "./metal";

// What lay in the box rolls out of it, row after row, falls between two rollers and runs as juice into a jug. Each fruit
// goes by its own weight: it rolls down the box, jumps, knocks against the others and is pulled in. Each row lifts the
// juice by one line, and the number beside it counts on in steps.

type Point = readonly [x: number, y: number, z: number];
/** Something that lies in the box: where, and in which row, counted from the lowest. */
export interface Seat {
  at: T.Vector3;
  row: number;
}
export interface Begins {
  rows: number;
  /** How wide one fruit is. */
  size: number;
  prize: boolean;
  /** How far the box leans back. */
  leans: number;
}
/** The middle of the press before the box, how wide it is, and from where it is rolled in. */
const Z = 4;
const WIDE = 2.1;
const FROM = -7.5;
const ROLLS = 0.55;
/** The first row goes so long after the beginning, and all rows together need no more than this. */
const FIRST = 0.5;
const ROWS = 1.25;
const G = 13;
/** Where the rollers take a fruit, and how long that takes. */
const MOUTH = 1.12;
const PULLS = 0.2;
const JUG = { x: WIDE / 2 + 0.58, z: Z + 0.2, high: 0.8, size: 1.12 } as const;
/** Its side from the foot up, as it is turned on a wheel: how wide, and how high. */
const BELLY = [
  [0, 0],
  [0.25, 0],
  [0.3, 0.05],
  [0.35, 0.2],
  [0.355, 0.32],
  [0.32, 0.52],
  [0.285, 0.64],
  [0.29, 0.72],
  [0.335, 0.8],
] as const;
const wideAt = (y: number) => {
  const i = Math.max(
    1,
    BELLY.findIndex(([, h]) => h >= y && h > 0),
  );
  const [[a, p], [b, q]] = [BELLY[i - 1] ?? BELLY[0], BELLY[i] ?? BELLY[1]];
  return a + ((b - a) * (y - p)) / (q - p || 1);
};
const turnedOn = (points: readonly (readonly [number, number])[], k = 1) =>
  new T.LatheGeometry(
    points.map(([r, y]) => new T.Vector2(r * k, y)),
    36,
  );
const BROWN = "#94705f";
/** As full as the jug gets, and what it has in it at first. */
const FULL = 0.78;
const DROPS = 72;
const MOST = 200;

interface One {
  p: T.Vector3;
  v: T.Vector3;
  /** It waits, rolls down the box, flies, is pulled in, or is juice. */
  is: "waits" | "rolls" | "flies" | "pulled" | "gone";
  row: number;
  after: number;
  /** How far it has to go down the box, and what it turned so far. */
  way: number;
  spin: number;
  axis: T.Vector3;
  time: number;
}
const M = new T.Matrix4();
const Q = new T.Quaternion();
const S = new T.Vector3();
const A = new T.Vector3();
const X = new T.Vector3(1, 0, 0);
/** The two sheets over the rollers: a point of each, and the way it looks. */
const SHEETS = [-1, 1].map((side) => ({
  at: new T.Vector3(0, 1.18, Z + side * 0.56),
  out: new T.Vector3(0, Math.sin(0.55), -side * Math.cos(0.55)),
}));

export class Juice {
  readonly #craft: Craft;
  readonly #press = new T.Group();
  readonly #rollers: Crowd;
  readonly #wheel: T.Group;
  readonly #fruit: Crowd;
  readonly #drops: Crowd;
  readonly #fill: T.Group;
  readonly #top: T.Group;
  readonly #stream: T.Group;
  readonly #cup: T.Group;
  readonly #light: T.Sprite;
  readonly #count: Mark;
  /** The lines on the jug belong to the task, and are made again for each. */
  #lines: T.Group | null = null;
  #all: One[] = [];
  #drop: { p: T.Vector3; v: T.Vector3; age: number; size: number }[] = [];
  #o: Begins = { rows: 1, size: 0.4, prize: false, leans: 0 };
  #time = 0;
  #level = 0;
  #runs = 0;
  #full = 99;
  #goes = false;
  /** The jug stands on the side where nobody is: 1 to the right. */
  #side = 1;
  #me: readonly [x: number, z: number] = [0, 5];

  constructor(craft: Craft) {
    this.#craft = craft;
    const part = (shape: T.BufferGeometry, paint: Paint = {}) => thing(craft, shape, paint);
    const w = WIDE;
    const map = metals(craft);
    const [flat, half] = [Math.PI / 2, 0.06];
    const box = (...size: Point) => new T.BoxGeometry(...size);
    const bar = (r: number, long: number, n = 18) => new T.CylinderGeometry(r, r, long, n);
    // The two cheeks are cast: wide feet, a waist, and a round head.
    const cheek = new T.Shape();
    cheek.moveTo(-0.66, 0);
    cheek.lineTo(-0.34, 0);
    cheek.quadraticCurveTo(0, 0.34, 0.34, 0);
    cheek.lineTo(0.66, 0);
    cheek.bezierCurveTo(0.6, 0.3, 0.42, 0.36, 0.42, 0.62);
    cheek.bezierCurveTo(0.42, 0.86, 0.66, 0.9, 0.66, 1.16);
    cheek.quadraticCurveTo(0.62, 1.34, 0.42, 1.3);
    cheek.quadraticCurveTo(0, 1.02, -0.42, 1.3);
    cheek.quadraticCurveTo(-0.62, 1.34, -0.66, 1.16);
    cheek.bezierCurveTo(-0.66, 0.9, -0.42, 0.86, -0.42, 0.62);
    cheek.bezierCurveTo(-0.42, 0.36, -0.6, 0.3, -0.66, 0);
    const cast = () =>
      new T.ExtrudeGeometry(cheek, {
        depth: half * 2 - 0.03,
        bevelSize: 0.015,
        bevelThickness: 0.015,
        bevelSegments: 2,
        curveSegments: 8,
      }).translate(0, 0, -half + 0.015);
    this.#press.add(
      part(
        joined([
          ...[-1, 1].flatMap((e) => [
            made("paint", cast(), [e * (w / 2 + half), 0, 0], [0, flat, 0], "#cf9f98"),
            // What holds the rollers, and a nut on each.
            ...[-0.2, 0.2].flatMap((z) => [
              made("iron", bar(0.15, 0.09), [e * (w / 2 + 0.15), 0.8, z], [0, 0, flat]),
              made("brass", bar(0.075, 0.08, 6), [e * (w / 2 + 0.22), 0.8, z], [0, 0, flat]),
            ]),
            // Each sheet ends in a rolled edge.
            made("steel", box(w, 0.52, 0.04), [0, 1.18, e * 0.56], [e * 0.55, 0, 0]),
            made("brass", bar(0.042, w + 0.26), [0, 1.4, e * 0.7], [0, 0, flat]),
            made("steel", box(0.46, 0.14, 0.025), [w / 2 + 0.36, 0.84, 0.12 + e * 0.13], [0, 0, -0.14]),
          ]),
          made("sign", box(w, 0.5, 0.04), [0, 0.4, 0.57], [-0.42, 0, 0], "#dfc9b4"),
          made("wood", box(w, 0.14, 0.05), [0, 0.13, 0.6], [0, 0, 0], BROWN),
          made("wood", box(w, 0.05, 0.84), [0, 0.11, 0], [0, 0, 0], BROWN),
          made("iron", bar(0.03, w), [0, 0.66, 0.46], [0, 0, flat]),
          // The juice comes out over a small channel, and the jug stands on a board.
          made("steel", box(0.46, 0.03, 0.26), [w / 2 + 0.36, 0.78, 0.12], [0, 0, -0.14]),
          made("wood", box(0.95, 0.06, 0.86), [w / 2 + 0.55, 0.05, 0.2], [0, 0, 0], BROWN),
        ]),
        { map },
      ),
    );
    const roller = [made("brass", bar(0.17, w), [0, 0, 0], [0, 0, flat])];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI;
      roller.push(
        made(
          "brass",
          bar(0.035, w, 7),
          [0, Math.cos(a) * 0.175, Math.sin(a) * 0.175],
          [0, 0, flat],
          "#f2d9b0",
        ),
      );
    }
    this.#rollers = new Crowd(craft, joined(roller), 2, { shine: 0.35, map, line: 0.0011 });
    const spokes = [0, 1, 2, 3, 4].map((i) => {
      const a = (i * 2 * Math.PI) / 5;
      return made(
        "iron",
        new T.CylinderGeometry(0.02, 0.034, 0.36, 8),
        [0, Math.cos(a) * 0.2, Math.sin(a) * 0.2],
        [a, 0, 0],
      );
    });
    this.#wheel = part(
      joined([
        made("iron", new T.TorusGeometry(0.4, 0.042, 10, 40), [0, 0, 0], [0, flat, 0]),
        ...spokes,
        made("brass", bar(0.08, 0.16), [0, 0, 0], [0, 0, flat]),
        made("iron", bar(0.022, 0.12, 8), [-0.06, 0.4, 0], [0, 0, flat]),
        made("wood", new T.CapsuleGeometry(0.05, 0.14, 4, 12), [-0.18, 0.4, 0], [0, 0, flat]),
      ]),
      { shine: 0.3, map },
    );
    this.#wheel.position.set(-w / 2 - 0.34, 0.86, 0.2);
    // The jug stands beside it and comes with it.
    const jug = new T.Group();
    jug.position.set(JUG.x, 0.09, JUG.z - Z);
    const glass = part(
      joined([
        toned(turnedOn(BELLY), "#dcebf3"),
        toned(new T.TorusGeometry(0.335, 0.016, 8, 40).rotateX(flat).translate(0, JUG.high, 0), "#f4fbff"),
        // A handle on the far side from the press, a little towards whoever looks.
        hose(
          [
            [0.3, 0.7, 0],
            [0.44, 0.73, 0],
            [0.53, 0.6, 0],
            [0.5, 0.36, 0],
            [0.34, 0.24, 0],
          ],
          0.034,
          "#dcebf3",
          22,
        ).rotateY(-0.5),
      ]),
      { clear: 0.14, glass: true, both: true, line: 0 },
    );
    for (const m of glass.children) m.renderOrder = 4;
    this.#fill = part(toned(turnedOn(BELLY, 0.93), "#f0800f"), { line: 0, shine: 0.25, upto: this.#upto });
    this.#top = part(rod(1, 1, 0.012, "#ffc453", [0, 0, 0]), { line: 0 });
    this.#stream = part(
      hose(
        [
          [-0.34, 0.8, 0],
          [-0.16, 0.77, 0],
          [-0.04, 0.6, 0],
          [0, 0.05, 0],
        ],
        0.045,
        "#ffab2e",
      ),
      { shine: 0.6, line: 0 },
    );
    jug.add(this.#fill, this.#top, this.#stream, glass);
    jug.scale.setScalar(JUG.size);
    this.#jug = jug;
    const dark = new T.Mesh(
      craft.own(new T.PlaneGeometry(1, 1).rotateX(-flat)),
      craft.own(
        new T.MeshBasicMaterial({ map: craft.own(soft("6 8 20")), transparent: true, depthWrite: false }),
      ),
    );
    dark.scale.set(w + 2.4, 1, 2.5);
    dark.position.set(0.25, 0.03, 0.1);
    this.#press.add(dark);
    this.#press.add(this.#rollers.group, this.#wheel, jug);
    this.#press.position.set(0, 0, Z);
    this.#fruit = new Crowd(craft, orange(), MOST, { shine: 1 });
    this.#drops = new Crowd(craft, ball(0.5, "#ffa726", [0, 0, 0], [10, 8]), DROPS, {
      shine: 1,
      line: 0,
    });
    this.#cup = this.#glass();
    this.#light = new T.Sprite(
      craft.own(
        new T.SpriteMaterial({
          map: craft.own(soft("255 205 110")),
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      ),
    );
    this.#light.renderOrder = 7;
    craft.group.add(this.#press, this.#fruit.group, this.#drops.group, this.#cup, this.#light);
    this.#count = new Mark("", [0, 0, 0], 0.86);
    for (const m of [this.#count.mesh.material].flat()) m.depthTest = false;
    this.#count.mesh.renderOrder = 9;
    craft.group.parent?.add(this.#count.mesh);
    this.stop();
  }
  readonly #jug: T.Group;
  /** How high the juice stands in the jug. */
  readonly #upto = { value: 0 };
  #turns = 0;
  get #jugZ() {
    return JUG.z;
  }
  /** What one gets of it: a glass with a straw, and a slice on its edge. */
  #glass() {
    const { thing: make } = { thing: (g: T.BufferGeometry, p: Paint) => thing(this.#craft, g, p) };
    const all = new T.Group();
    const side = [
      [0, 0],
      [0.18, 0],
      [0.21, 0.04],
      [0.27, 0.62],
    ] as const;
    const clear = make(
      joined([
        toned(turnedOn(side), "#dcebf3"),
        toned(new T.TorusGeometry(0.27, 0.014, 8, 36).rotateX(Math.PI / 2).translate(0, 0.62, 0), "#f4fbff"),
      ]),
      { clear: 0.14, glass: true, both: true, line: 0 },
    );
    for (const m of clear.children) m.renderOrder = 4;
    const rays = [0, 1, 2, 3].map((i) =>
      toned(
        new T.BoxGeometry(0.28, 0.014, 0.05).rotateZ((i * Math.PI) / 4).translate(0.27, 0.62, 0.02),
        "#ffe2a6",
      ),
    );
    all.add(
      make(
        joined([
          rod(0.245, 0.19, 0.5, "#f0800f", [0, 0.28, 0]),
          rod(0.244, 0.244, 0.012, "#ffc453", [0, 0.535, 0]),
          rod(0.022, 0.022, 0.42, "#e8483a", [-0.13, 0.72, 0], [0, 0, 0.22]),
          rod(0.17, 0.17, 0.045, "#f58a1f", [0.27, 0.62, 0.02], [Math.PI / 2, 0, 0]),
          rod(0.148, 0.148, 0.052, "#ffae3d", [0.27, 0.62, 0.02], [Math.PI / 2, 0, 0]),
          ...rays,
        ]),
        { shine: 0.4, line: 0.0012 },
      ),
      clear,
    );
    return all;
  }
  /** It still goes on. */
  /** The glass is on its way to whoever plays. */
  get got() {
    return this.#o.prize && this.#time > this.#full + 0.2;
  }
  get goes() {
    return this.#goes;
  }
  stop() {
    this.#goes = false;
    this.#full = 99;
    this.#time = 0;
    this.#all = [];
    this.#drop = [];
    for (const o of [this.#press, this.#cup, this.#light]) o.visible = false;
    this.#fruit.done(0);
    this.#drops.done(0);
    this.#count.mesh.visible = false;
  }
  start(seats: readonly Seat[], o: Begins) {
    this.#o = o;
    this.#goes = true;
    this.#time = this.#level = this.#runs = 0;
    this.#full = 99;
    this.#press.visible = true;
    this.#side = this.#me[0] > 0.3 ? -1 : 1;
    // It is turned over like in a mirror, so its front always looks to whoever plays.
    this.#press.scale.x = this.#side;
    this.#turns = 0;
    const apart = Math.min(0.32, ROWS / o.rows);
    const wide = Math.max(...seats.map(({ at }) => Math.abs(at.x)));
    const fits = Math.min(1, (WIDE / 2 - o.size * 0.6) / Math.max(0.01, wide));
    this.#all = seats.map(({ at, row }, i) => ({
      p: at.clone(),
      // Whoever lies far out comes a little nearer to the middle on the way.
      v: new T.Vector3(at.x * (fits - 1) * 1.6 + (((i * 0.382) % 1) - 0.5) * 0.9, 0, 0),
      is: "waits",
      row,
      after: FIRST + row * apart + ((i * 0.618) % 1) * 0.16,
      way: 0,
      spin: i,
      axis: new T.Vector3(1, 0.1 * Math.sin(i * 3), 0.1 * Math.cos(i * 5)).normalize(),
      time: 0,
    }));
    this.#write(o.rows);
    this.#count.write("");
  }
  /** One line on the jug for each row. */
  #write(rows: number) {
    if (this.#lines) this.#jug.remove(this.#lines);
    const lines = Array.from({ length: rows }, (_, i) => {
      const y = (FULL * JUG.high * (i + 1)) / rows;
      // Every line is a short arc in front.
      const long = 0.9;
      return toned(
        new T.TorusGeometry(wideAt(y) * 1.01, 0.0085, 6, 14, long)
          .rotateZ(-long / 2 + Math.PI / 2)
          .rotateX(Math.PI / 2)
          .translate(0, y, 0),
        "#ffffff",
      );
    });
    this.#lines = thing(this.#craft, joined(lines), { line: 0 });
    for (const m of this.#lines.children) m.renderOrder = 5;
    this.#jug.add(this.#lines);
  }
  step(dt: number, cam: T.PerspectiveCamera, me: readonly [x: number, z: number] | null) {
    if (me) this.#me = me;
    if (!this.#goes) return;
    this.#time += dt;
    const t = this.#time;
    // The press is rolled in, goes a little too far, and stands.
    const k = Math.min(1, t / ROLLS);
    const on = 1 - (1 - k) ** 3;
    this.#press.position.x = FROM * (1 - on) + 0.12 * Math.sin(k * Math.PI) * k;
    for (let i = 0; i < 4; i++) this.#move(dt / 4, t);
    this.#runs = Math.max(0, this.#runs - dt);
    // It turns fast as long as there is something to squeeze, and comes to rest.
    const busy = this.#all.some((f) => f.is !== "gone")
      ? Math.min(1, t / FIRST)
      : Math.exp(-(t - this.#full) * 3);
    this.#turns += dt * 11 * busy;
    const gone = this.#all.filter((f) => f.is === "gone").length;
    const many = this.#all.length || 1;
    this.#level += ((gone / many) * FULL - this.#level) * (1 - Math.exp(-dt * 9));
    this.#show(gone, many, cam);
    if (gone === many && this.#full > 90) this.#full = t;
    this.#gift(t - this.#full, me, dt);
    if (t - this.#full > (this.#o.prize ? 2.2 : 1.1)) this.#goes = this.#drop.length > 0;
  }
  #move(dt: number, t: number) {
    const { size, leans } = this.#o;
    const r = size / 2;
    const [down, near] = [-Math.cos(leans), Math.sin(leans)];
    const pulls = G * Math.cos(leans) * 0.72;
    for (const f of this.#all) {
      if (f.is === "waits" && t > f.after) {
        f.is = "rolls";
        // To the lower edge of the box, and over its rim.
        f.way = f.p.y / Math.cos(leans);
      }
      if (f.is === "rolls") {
        f.time += pulls * dt;
        const s = f.time * dt;
        f.p.y += down * s;
        f.p.z += near * s;
        f.p.x += f.v.x * dt;
        f.spin += s / r;
        if (f.p.z > EDGE_Z + 0.02 || f.p.y < EDGE_Y) {
          f.is = "flies";
          f.v.set(f.v.x * 0.6, down * f.time * 0.35 + 0.5, near * f.time * 0.62);
        }
      } else if (f.is === "flies") {
        f.v.y -= G * dt;
        f.p.addScaledVector(f.v, dt);
        f.spin += f.v.length() * dt * 1.6;
        for (const { at, out } of SHEETS) {
          const deep = r - A.copy(f.p).sub(at).dot(out);
          if (deep > 0 && deep < r * 2.4 && f.p.y < 1.62) {
            f.p.addScaledVector(out, deep);
            const into = f.v.dot(out);
            if (into < 0) f.v.addScaledVector(out, -1.35 * into);
          }
        }
        const side = WIDE / 2 - r;
        if (Math.abs(f.p.x) > side) {
          f.p.x = Math.sign(f.p.x) * side;
          f.v.x *= -0.4;
        }
        if (f.p.y < MOUTH) {
          f.is = "pulled";
          f.time = 0;
          this.#splash(f.p);
        }
      } else if (f.is === "pulled") {
        f.time += dt;
        f.p.y -= dt * 1.5;
        f.p.z += (Z - f.p.z) * Math.min(1, dt * 20);
        if (f.time > PULLS) {
          f.is = "gone";
          this.#runs = 0.3;
        }
      }
    }
    const free = this.#all.filter((f) => f.is === "flies");
    for (let i = 0; i < free.length; i++)
      for (let j = i + 1; j < free.length; j++) {
        const [a, b] = [free[i] as One, free[j] as One];
        A.subVectors(b.p, a.p);
        const far = A.length();
        if (far >= size || far < 1e-4) continue;
        A.divideScalar(far);
        const half = (size - far) / 2;
        a.p.addScaledVector(A, -half);
        b.p.addScaledVector(A, half);
        const into = S.subVectors(b.v, a.v).dot(A);
        if (into < 0) {
          a.v.addScaledVector(A, into * 0.65);
          b.v.addScaledVector(A, -into * 0.65);
        }
      }
    for (const d of this.#drop) {
      d.age += dt;
      d.v.y -= 9 * dt;
      d.p.addScaledVector(d.v, dt);
    }
    this.#drop = this.#drop.filter((d) => d.p.y > 0.02 && d.age < 1.4);
  }
  #splash({ x, y }: T.Vector3) {
    for (let i = 0; i < 4 && this.#drop.length < DROPS; i++) {
      const [n, m] = [chance(this.#time * 97 + i * 5 + x), chance(this.#time * 61 + i * 9 + x * 3)];
      const a = Math.PI * (0.16 + 0.68 * n);
      const fast = 1.6 + m * 2.2;
      this.#drop.push({
        p: new T.Vector3(x + (n - 0.5) * 0.3, y + 0.1, Z + (m - 0.5) * 0.3),
        v: new T.Vector3(Math.cos(a) * fast, Math.sin(a) * fast, (m - 0.3) * 1.6),
        age: 0,
        size: 0.032 + n * m * 0.09,
      });
    }
  }
  #show(gone: number, many: number, cam: T.PerspectiveCamera) {
    let n = 0;
    const { size, rows } = this.#o;
    for (const f of this.#all) {
      if (f.is === "gone") continue;
      const flat = f.is === "pulled" ? Math.min(1, f.time / PULLS) : 0;
      Q.setFromAxisAngle(f.axis, f.spin + 0.9);
      S.set(size * (1 + flat * 0.35), size * (1 - flat * 0.55), size * (1 - flat * 0.75));
      this.#fruit.set(n++, flat ? M.compose(f.p, Q.identity(), S) : M.compose(f.p, Q, S));
    }
    this.#fruit.done(n);
    this.#drop.forEach((d, i) => {
      this.#drops.set(i, flying(M, d.p, d.v, d.size));
    });
    this.#drops.done(this.#drop.length);
    [-1, 1].forEach((side, i) => {
      Q.setFromAxisAngle(X, -side * this.#turns);
      this.#rollers.set(i, M.compose(A.set(0, 0.8, side * 0.2), Q, S.set(1, 1, 1)));
    });
    this.#rollers.done(2);
    this.#wheel.rotation.x = this.#turns * 0.55;
    const high = Math.max(0.004, this.#level) * JUG.high;
    this.#upto.value = high;
    const r = wideAt(high) * 0.93;
    this.#top.scale.set(r, 1, r);
    this.#top.position.y = high;
    this.#fill.visible = this.#top.visible = this.#level > 0.01;
    this.#stream.visible = this.#runs > 0;
    // It counts on by a whole row whenever a row became juice.
    const row = Math.min(rows, Math.floor((gone / many) * rows + 0.001));
    if (row) this.#count.write(`${(many / rows) * row}`);
    this.#count.move(this.#craft.out([this.#side * JUG.x + this.#press.position.x, 1.5, this.#jugZ]));
    this.#count.mesh.visible = row > 0;
    this.#count.step(row ? 1 : 0, cam);
  }
  /** The glass comes out of the jug, goes up in its light, and flies to whoever it is for. */
  #gift(t: number, me: readonly [x: number, z: number] | null, dt: number) {
    const on = this.#o.prize && t > 0.25 && !!me;
    this.#cup.visible = on && t < 1.75;
    this.#light.visible = on && t < 2;
    if (!on || !me) return;
    const up = Math.min(1, (t - 0.25) / 0.55);
    const over = Math.min(1, Math.max(0, (t - 1.05) / 0.65));
    const e = over * over * (3 - 2 * over);
    const rise = 1 - (1 - up) ** 3;
    A.set(this.#side * (JUG.x - 0.75 * rise), 0.7 + 1.0 * rise, this.#jugZ + 0.5 * rise);
    S.set(me[0], 1.05, me[1] + 0.25);
    this.#cup.position.lerpVectors(A, S, e);
    this.#cup.position.y += Math.sin(Math.PI * e) * 0.55;
    this.#cup.scale.setScalar(Math.max(0.001, (0.4 + 1.3 * rise) * (1 - 0.75 * e)));
    this.#cup.rotation.y += dt * (2.2 + 5 * over);
    this.#cup.rotation.z = -0.16;
    this.#light.position.copy(this.#cup.position);
    // Behind the glass, or its colour would be gone.
    this.#light.position.y += 0.35 * (1 - e);
    this.#light.position.z -= 0.55;
    this.#light.scale.setScalar(t < 1.7 ? 3 * rise * (1 - 0.5 * e) : 1.2 + (t - 1.7) * 5);
    this.#light.material.opacity = t < 1.7 ? 0.7 : Math.max(0, 0.9 - (t - 1.7) * 3);
  }
  shot(upright: boolean): [from: Point, to: Point, fov: number] {
    const x = this.#side * 0.1;
    return upright ? [[x * 2, 7.5, 13.7], [x, 1.5, 3.5], 49] : [[x * 8, 4.9, 12.4], [x, 1.75, 3.1], 38];
  }
  dispose() {
    this.#count.dispose();
  }
}
/** Where a fruit leaves the box that was lifted. */
const EDGE_Z = 3.3;
const EDGE_Y = 1.45;

/** A soft light. */
function soft(color: string): T.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  if (c) {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [
      [0, 0.9],
      [0.4, 0.32],
      [1, 0],
    ] as const)
      g.addColorStop(at, `rgb(${color} / ${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.NoColorSpace;
  return t;
}
