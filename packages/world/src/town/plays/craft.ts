import * as T from "three";
import { Board } from "../../yard/signs";
import type { Shot, Stage } from "../live";
import { fromGround } from "./grounds";
import { sign } from "./paint";

/** The line around everything that is painted in the streets. */
export const INK = "#33202e";
/** Each size of part has one colour in the whole street: on the painted wall, and on whatever is built here. */
const HUES: Readonly<Record<number, string>> = {
  1: "#dd5140",
  2: "#e5a53c",
  3: "#3aa094",
  4: "#5577cc",
  5: "#e07b3a",
  6: "#c94a94",
  8: "#7d5bc0",
  9: "#b5693f",
  10: "#8a6f5c",
  12: "#5d9e4b",
};
export const hueOf = (parts: number) => HUES[parts] ?? "#6d7f95";

export type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
type Point = readonly [x: number, y: number, z: number];

/** So that the same thing is always painted the same way. */
const dice = (seed: number) => {
  let a = seed * 9301 + 49297;
  return () => {
    a = (a * 9301 + 49297) % 233280;
    return a / 233280;
  };
};
const FRUSTUM = new T.Frustum();
const SEES = new T.Matrix4();
const BALL = new T.Sphere();
/** So long the camera is on its way, in seconds. */
const ARRIVES = 0.85;
const mark = /^[+=×:<>−]$/;
/**
 * Numbers as in a book, a fraction with one number over the other: "3/4", "1 2/5", "1/2 + 1/3", "1×3/2×3". `size` is how
 * high a fraction is, and it shrinks where there is no room.
 */
export function figures(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  { color = "#fff8e6", edge = "", most = 0 }: { color?: string; edge?: string; most?: number } = {},
) {
  c.save();
  c.direction = "ltr";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = c.lineCap = "round";
  const font = (z: number) => {
    c.font = `800 ${z}px ${sign.font}`;
  };
  const bits = text.split(" ");
  const high = (b: string) => (b.includes("/") ? 0.52 : mark.test(b) ? (text.length > 1 ? 0.6 : 1.1) : 0.78);
  const widths = (s: number) =>
    bits.map((b) => {
      font(s * high(b));
      return b.includes("/")
        ? Math.max(...b.split("/").map((v) => c.measureText(v).width)) + s * 0.14
        : c.measureText(b).width;
    });
  const all = (s: number) => widths(s).reduce((a, b) => a + b, 0) + s * 0.14 * (bits.length - 1);
  const s = most ? size * Math.min(1, most / all(size)) : size;
  const one = (t: string, X: number, Y: number, z: number) => {
    font(z);
    if (edge) {
      c.lineWidth = z * 0.2;
      c.strokeStyle = edge;
      c.strokeText(t, X, Y + z * 0.05);
    }
    c.fillStyle = color;
    c.fillText(t, X, Y + z * 0.05);
  };
  let at = x - all(s) / 2;
  widths(s).forEach((w, i) => {
    const b = bits[i] as string;
    const X = at + w / 2;
    if (b.includes("/")) {
      const [n = "", of = ""] = b.split("/");
      const line = (wide: number, style: string) => {
        c.strokeStyle = style;
        c.lineWidth = wide;
        c.beginPath();
        c.moveTo(X - w / 2, y);
        c.lineTo(X + w / 2, y);
        c.stroke();
      };
      if (edge) line(s * 0.17, edge);
      one(n, X, y - s * 0.33, s * 0.52);
      one(of, X, y + s * 0.34, s * 0.52);
      line(s * 0.065, color);
    } else one(b, X, y, s * high(b));
    at += w + s * 0.14;
  });
  c.restore();
}
/** The same, in a circle on the ground. In the near half, so whoever stands there doesn't hide it. */
export const inCircle = (text: string) => (c: CanvasRenderingContext2D, w: number) =>
  figures(c, text, w / 2, w * 0.655, w * 0.53, { most: w * 0.64 });

/**
 * So that what has one plain colour is drawn together with what is painted. `plain` says it for every point of the shape:
 * the colour as it is on the screen, and 1 after it where it is meant.
 */
export function withPlain<M extends T.Material>(paint: M, colour = "plain"): M {
  if (!(paint instanceof T.ShaderMaterial)) return paint;
  paint.vertexShader = `attribute vec4 plain;varying vec4 vPlain;${paint.vertexShader.replace("void main(){", `void main(){vPlain=${colour};`)}`;
  paint.fragmentShader = `varying vec4 vPlain;${paint.fragmentShader.replace("vP),1.);", "vP),1.);if(vPlain.a>.5)gl_FragColor=vec4(vPlain.rgb,1.);")}`;
  return paint;
}
/** Every point of the shape has this colour, or its painting. */
export function plainly(g: T.BufferGeometry, color?: T.ColorRepresentation): T.BufferGeometry {
  const many = g.getAttribute("position").count;
  const { r, g: green, b } = new T.Color(color).getRGB({ r: 0, g: 0, b: 0 }, T.SRGBColorSpace);
  const all = Float32Array.from(
    { length: many * 4 },
    (_, i) => [r, green, b, color ? 1 : 0][i % 4] as number,
  );
  if (!g.getAttribute("shade"))
    g.setAttribute("shade", new T.BufferAttribute(new Float32Array(many).fill(1), 1));
  return g.setAttribute("plain", new T.BufferAttribute(all, 4));
}

/** A painted face: a wash of one colour, worn, with a line of ink around it. */
export function paintFace(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  seed = 1,
  line = 6,
) {
  const r = dice(seed);
  c.fillStyle = color;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 22; i++) {
    c.globalAlpha = 0.05 + r() * 0.06;
    c.fillStyle = r() > 0.5 ? "#fff" : "#2a1030";
    c.beginPath();
    c.ellipse(r() * w, r() * h, 16 + r() * w * 0.16, 10 + r() * h * 0.13, r() * 3, 0, 7);
    c.fill();
  }
  c.globalAlpha = 0.5;
  c.strokeStyle = "#fff";
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(line + 4, h - line - 4);
  c.lineTo(line + 4, line + 4);
  c.lineTo(w - line - 4, line + 4);
  c.stroke();
  c.globalAlpha = 0.55;
  c.fillStyle = INK;
  for (let i = 0; i < 7; i++) {
    c.beginPath();
    c.ellipse(r() * w, r() * h, 1 + r() * 2.4, 1 + r() * 1.6, r() * 3, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
  c.strokeStyle = INK;
  c.lineWidth = line * 2;
  c.strokeRect(0, 0, w, h);
}

export interface Brick {
  wide: number;
  high: number;
  deep: number;
  color: string;
  /** Written on it, as `figures` reads it. */
  top?: string;
  front?: string;
  /** Of two that are alike in everything one may be worn in another way. */
  seed?: number;
}
/** Points of a metre on a brick. */
const SHARP = 110;

interface Way {
  /** From where it comes, if not from where it is. */
  from?: Point;
  after?: number;
  long?: number;
  /** How high it jumps on its way. */
  high?: number;
  /** How large it is at the end. At 0 it is gone. */
  size?: number;
  /** How large it is when it begins. */
  born?: number;
}
interface Going {
  a: T.Vector3;
  b: T.Vector3;
  s: [number, number];
  time: number;
  long: number;
  high: number;
}

/** What is built in one place of a street, and everything in it is let go together. To the right is x, and z comes nearer. */
export class Craft {
  readonly group = new T.Group();
  readonly #stage: Stage;
  readonly #turn: number;
  readonly #own: { dispose(): void }[] = [];
  readonly #bricks = new Map<string, { shape: T.BufferGeometry; paint: T.Material }>();
  readonly #going = new Map<T.Object3D, Going>();
  readonly #words: Board["mesh"][] = [];
  /** For how long somebody is there. */
  #there = 0;

  constructor(stage: Stage, x: number, z: number, turn = 0) {
    this.#stage = stage;
    this.#turn = turn;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = turn;
    stage.scene.scene.add(this.group);
    stage.scene.glows.push(this.group);
  }
  /** A point of this place, in the street. */
  out([x, y, z]: Point): [x: number, y: number, z: number] {
    const [c, s] = [Math.cos(this.#turn), Math.sin(this.#turn)];
    const { position: p } = this.group;
    return [p.x + x * c + z * s, y, p.z - x * s + z * c];
  }
  /** On the ground. */
  spot(x: number, z: number): [x: number, z: number] {
    const [a, , b] = this.out([x, 0, z]);
    return [a, b];
  }
  /** And the other way: a point of the street, as this place sees it. */
  in(x: number, z: number): [x: number, z: number] {
    const { position: p } = this.group;
    return fromGround([p.x, p.z, this.#turn], x, z);
  }
  shot(from: Point, to: Point, fov: number): Shot {
    return { from: this.out(from), to: this.out(to), fov };
  }
  /** Nobody walks through it. */
  solid(x: number, z: number, wide: number, deep: number) {
    this.#stage.data.walk.boxes.push([...this.spot(x, z), this.#turn, wide / 2, deep / 2]);
  }
  own<D extends { dispose(): void }>(d: D): D {
    this.#own.push(d);
    return d;
  }
  /** A painting that is lit with the street. */
  painted(wide: number, high: number, draw: Draw): T.Material {
    const canvas = document.createElement("canvas");
    canvas.width = wide;
    canvas.height = high;
    const c = canvas.getContext("2d");
    if (c) draw(c, wide, high);
    const map = this.own(new T.CanvasTexture(canvas));
    map.anisotropy = 4;
    map.colorSpace = T.NoColorSpace;
    return this.own(this.#stage.scene.painted(map));
  }
  /** Light, glass, or a line: what the sun does nothing to. */
  plain(color: string, opacity = 1, more: T.MeshBasicMaterialParameters = {}): T.MeshBasicMaterial {
    return this.own(
      new T.MeshBasicMaterial({
        color,
        opacity,
        transparent: opacity < 1,
        depthWrite: opacity === 1,
        ...more,
      }),
    );
  }
  add<O extends T.Object3D>(o: O, x = 0, y = 0, z = 0): O {
    o.position.set(x, y, z);
    this.group.add(o);
    return o;
  }
  mesh(shape: T.BufferGeometry, paint: T.Material): T.Mesh {
    this.own(shape);
    if (!shape.getAttribute("shade"))
      shape.setAttribute(
        "shade",
        new T.Float32BufferAttribute(new Float32Array(shape.getAttribute("position").count).fill(1), 1),
      );
    return new T.Mesh(shape, paint);
  }
  /**
   * Many that are alike, drawn in one go. Its paintings are for it alone: they are told to ask for the place of each.
   * Whoever uses it says where they stand, with `setMatrixAt` and `count`.
   */
  many(shape: T.BufferGeometry, paint: T.Material | T.Material[], most: number): T.InstancedMesh {
    const all = Array.isArray(paint) ? paint : [paint];
    for (const p of all)
      if (p instanceof T.ShaderMaterial)
        p.vertexShader = p.vertexShader.replace(
          "modelMatrix*vec4(position,1.)",
          "modelMatrix*instanceMatrix*vec4(position,1.)",
        );
    const mesh = this.own(new T.InstancedMesh(this.mesh(shape, all[0] as T.Material).geometry, paint, most));
    mesh.frustumCulled = false;
    mesh.count = 0;
    return this.add(mesh);
  }
  /** A brick with its middle on the floor. Those that are alike share one painting. */
  brick(b: Brick): T.Mesh {
    const key = JSON.stringify(b);
    let made = this.#bricks.get(key);
    if (!made) {
      made = this.#bake(b);
      this.#bricks.set(key, made);
    }
    return new T.Mesh(made.shape, made.paint);
  }
  #bake({ wide, high, deep, color, top, front, seed = 1 }: Brick) {
    const px = (v: number) => Math.max(28, Math.min(900, Math.round(v * SHARP)));
    const [w, h, d] = [px(wide), px(high), px(deep)];
    const line = Math.min(6, w / 9);
    const paint = this.painted(w + d, d + h, (c) => {
      const face = (x: number, y: number, a: number, b: number, n: number, text?: string) => {
        c.save();
        c.translate(x, y);
        c.beginPath();
        c.rect(0, 0, a, b);
        c.clip();
        paintFace(c, a, b, color, seed + n, line);
        if (text)
          figures(c, text, a / 2, b / 2, Math.min(b * 0.8, a * 1.1), {
            color: "#fff8e8",
            edge: "rgb(51 32 46 / 0.45)",
            most: a * 0.8,
          });
        c.restore();
      };
      face(0, 0, w, d, 1, top);
      face(0, d, w, h, 2, front);
      face(w, d, d, h, 3);
      c.fillStyle = color;
      c.fillRect(w, 0, d, d);
    });
    const shape = new T.BoxGeometry(wide, high, deep).translate(0, high / 2, 0);
    const uv = shape.getAttribute("uv");
    // The sides, then the top and the bottom, then the front and the back.
    const at = [
      [w, d, d, h],
      [w, d, d, h],
      [0, 0, w, d],
      [0, 0, w, d],
      [0, d, w, h],
      [0, d, w, h],
    ];
    for (let i = 0; i < uv.count; i++) {
      const [x = 0, y = 0, a = 1, b = 1] = at[Math.floor(i / 4)] ?? [];
      uv.setXY(i, (x + uv.getX(i) * a) / (w + d), 1 - (y + (1 - uv.getY(i)) * b) / (d + h));
    }
    return { shape: this.mesh(shape, paint).geometry, paint };
  }
  /** Numbers that stand in the air and look at the camera. No box, only a soft shade. */
  words(text: string, high: number, color = "#ffffff"): T.Mesh {
    const { mesh, say } = this.label(text.length, high);
    say(text, color);
    return mesh;
  }
  /** The same where they change again and again: one painting for all of them, with room for so many letters. */
  label(letters: number, high: number): { mesh: T.Mesh; say(text: string, color?: string): void } {
    const board = this.own(new Board(140 + letters * 44, 200, 30));
    board.mesh.material.depthTest = false;
    board.mesh.scale.setScalar(high);
    this.#words.push(board.mesh);
    let said = "";
    const say = (text: string, color = "#ffffff") => {
      board.mesh.userData.silent = !text;
      if (!text || said === text + color) return;
      said = text + color;
      board.draw((c, w, h) => {
        const shade = c.createRadialGradient(0, 0, 0, 0, 0, h / 2);
        shade.addColorStop(0, "rgb(14 20 34 / 0.6)");
        shade.addColorStop(0.6, "rgb(14 20 34 / 0.38)");
        shade.addColorStop(1, "rgb(14 20 34 / 0)");
        c.save();
        c.translate(w / 2, h / 2);
        // As wide as what is said, and not as the room that there is.
        c.scale(Math.min(w, 140 + text.length * 44) / h, 1);
        c.fillStyle = shade;
        c.fillRect(-h / 2, -h / 2, h, h);
        c.restore();
        figures(c, text, w / 2, h / 2, h * 0.68, { color, edge: "rgb(14 20 34 / 0.75)", most: w * 0.9 });
      });
    };
    return { mesh: board.mesh, say };
  }
  dashes(color: string, thick = 0.045): Dashes {
    const d = this.own(new Dashes(color, thick));
    this.group.add(d.mesh);
    return d;
  }
  /** A line of light from one point to the next ones. */
  beam(points: readonly Point[], color = "#ffe08a", thick = 0.035): T.Group {
    const way = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    const g = new T.Group();
    for (const [r, a] of [
      [1, 1],
      [2.6, 0.28],
      [5, 0.12],
    ] as const) {
      const o = this.mesh(
        new T.TubeGeometry(way, points.length * 10, thick * r, 8),
        this.plain(color, a, a < 1 ? { blending: T.AdditiveBlending } : {}),
      );
      o.renderOrder = 6;
      g.add(o);
    }
    this.group.add(g);
    return g;
  }
  /** It goes there, and is there at once where nothing may move. */
  send(o: T.Object3D, to: Point, { from, after = 0, long = 0.45, high = 0, size = 1, born }: Way = {}) {
    const b = new T.Vector3(...to);
    if (this.#stage.calm) {
      o.position.copy(b);
      o.scale.setScalar(Math.max(size, 1e-4));
      o.visible = size > 0;
      this.#going.delete(o);
      return;
    }
    const a = from ? new T.Vector3(...from) : o.position.clone();
    const begins = born ?? o.scale.x;
    o.position.copy(a);
    o.scale.setScalar(Math.max(begins, 1e-4));
    o.visible = begins > 0.001;
    this.#going.set(o, { a, b, s: [begins, size], time: -after, long, high });
  }
  /**
   * All of it is inside this ball, as this place sees it. What is behind whoever looks, or beside the picture, isn't drawn
   * then: a whole stand is many things, and a street has several.
   */
  bounds: T.Sphere | null = null;
  #hides(cam: T.Camera) {
    if (!this.bounds) return;
    this.group.updateWorldMatrix(true, false);
    FRUSTUM.setFromProjectionMatrix(SEES.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    this.group.visible = FRUSTUM.intersectsSphere(
      BALL.copy(this.bounds).applyMatrix4(this.group.matrixWorld),
    );
  }
  /** `on`: somebody is here. Words in the air are only for them. */
  step(dt: number, cam?: T.Camera, on = true) {
    if (cam) this.#hides(cam);
    for (const [o, g] of this.#going) {
      g.time += dt;
      const k = Math.min(1, Math.max(0, g.time / g.long));
      const e = k * k * (3 - 2 * k);
      o.position.lerpVectors(g.a, g.b, e);
      o.position.y += g.high * 4 * k * (1 - k);
      const s = g.s[0] + (g.s[1] - g.s[0]) * e;
      o.scale.setScalar(Math.max(s, 1e-4));
      o.visible = s > 0.001;
      if (k >= 1) this.#going.delete(o);
    }
    // On the way there the words would stand before the whole picture, so they wait until the camera came.
    this.#there = on ? this.#there + dt : 0;
    const clear = Math.min(1, Math.max(0, (this.#there - ARRIVES) * 4));
    if (cam)
      for (const w of this.#words) {
        w.visible = clear > 0 && !w.userData.silent;
        w.material.opacity = clear;
        w.quaternion.copy(this.group.quaternion).invert().multiply(cam.quaternion);
      }
  }
  /** Something is still on its way. */
  get moves() {
    return this.#going.size > 0;
  }
  dispose() {
    for (const d of this.#own) d.dispose();
  }
}

/** A frame that lies flat: its middle, how wide and deep it is, and how high it lies. */
export type Frame = readonly [x: number, z: number, wide: number, deep: number, y: number];
/** A shape that lies flat, from corner to corner, and how high it lies. */
export interface Round {
  y: number;
  at: readonly (readonly [x: number, z: number])[];
}
/** Broken lines around what isn't there yet. They are drawn again only when something else is asked for. */
export class Dashes {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  readonly #thick: number;
  #said = "";
  constructor(color: string, thick: number) {
    this.#thick = thick;
    this.mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }
  show(frames: readonly Frame[], color?: string) {
    const rounds = frames.map(([x, z, wide, deep, y]): Round => {
      const [a, b, c, d] = [x - wide / 2, x + wide / 2, z - deep / 2, z + deep / 2];
      return {
        y,
        at: [
          [a, c],
          [b, c],
          [b, d],
          [a, d],
        ],
      };
    });
    this.around(rounds, color);
  }
  /** The same around any shape, from one corner to the next. */
  around(rounds: readonly Round[], color?: string) {
    const key = `${JSON.stringify(rounds)}${color}`;
    if (key === this.#said) return;
    this.#said = key;
    if (color) this.mesh.material.color.set(color);
    const xyz: number[] = [];
    const index: number[] = [];
    const t = this.#thick / 2;
    const line = (x: number, z: number, p: number, q: number, y: number) => {
      const long = Math.hypot(p - x, q - z);
      const many = Math.max(1, Math.round(long / 0.34));
      const [u, v] = [(p - x) / long, (q - z) / long];
      for (let i = 0; i < many; i++) {
        const [a, b] = [((i + 0.2) / many) * long, ((i + 0.8) / many) * long];
        const o = xyz.length / 3;
        for (const s of [a, b])
          for (const side of [-t, t]) xyz.push(x + u * s - v * side, y, z + v * s + u * side);
        index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
    };
    for (const { y, at } of rounds)
      at.forEach(([x, z], i) => {
        const [p, q] = at[(i + 1) % at.length] as readonly [number, number];
        line(x, z, p, q, y);
      });
    this.mesh.geometry.dispose();
    this.mesh.geometry = new T.BufferGeometry();
    this.mesh.geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    this.mesh.geometry.setIndex(index);
    this.mesh.visible = rounds.length > 0;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
