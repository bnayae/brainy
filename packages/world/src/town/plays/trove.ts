import { dir } from "@brainy/language";
import * as T from "three";
import type { Shot, Stage } from "../live";
import { Craft, INK, paintFace } from "./craft";
import { carry, LINES } from "./grounds";
import { sign } from "./paint";
import type { Takes } from "./play";
import { Many } from "./things";

/** The field lies in the snow, beside the way, and its north is the north of the street. */
const GROUND = [5.95, -16.9, 0] as const;
/** So many steps from west to east and from north to south, and how wide and deep each of them is. */
export const COLUMNS = 5;
export const ROWS = 7;
const [STEP_X, STEP_Z] = [1.14, 1.02] as const;
/** Where the map stands, and how large it is. */
const MAP = { wide: 3.5, high: 3.9, up: 0.42, leans: 0.24 };
/** Behind the field on a screen that is higher than wide, and beside it on a wide one, or the words would cover it. */
const PLACES = {
  upright: { map: [-0.35, -4.5, 0], compass: [2.2, -4.4] },
  wide: { map: [5.05, 0, -0.3], compass: [-3.6, -2.7] },
} as const;
/** The circles of the reasons lie here, and so does the one that calls one in. */
const NEAR = 3.5;
/** One of the two sledges is a part of the field, and the sign of the polar circle makes room on its own line. */
const SLEDGE = [5.4, -17] as const;
const close = (a = 0, b = 0, [x, z]: readonly [number, number]) => Math.hypot(a - x, b - z) < 0.1;
export const troveTakes: Takes = {
  sledge: (at) => close(at[0], at[2], SLEDGE),
  "lat-sign-66": () => true,
};

/** A step of the field: how many to the east, and how many to the south, from its corner in the north and the west. */
export type Cell = readonly [column: number, row: number];
export type Thing = "flag" | "tent" | "sledge";
const THINGS: readonly Thing[] = ["flag", "tent", "sledge"];
export interface TroveLook {
  stands: Readonly<Record<Thing, Cell>>;
  /** Where somebody dug, and nothing was there. */
  dug: readonly Cell[];
  /** What was hidden came up there. */
  found: Cell | null;
  /** Somebody can dig now, so the steps are seen. */
  digs: boolean;
  map: {
    /** So many quarters it is turned, to the right. */
    turned: number;
    cross: Cell | null;
    /** Each square of the map is so many steps: it is drawn with larger ones. */
    scale: number;
    /** What is written under it. */
    says: string;
    /** A way on it, from one step to another. */
    way: readonly [Cell, Cell] | null;
  };
  /** One sees on the map where one stands. */
  dot: boolean;
}
const at = ([c, r]: Cell): [x: number, z: number] => [
  (c - (COLUMNS - 1) / 2) * STEP_X,
  (r - (ROWS - 1) / 2) * STEP_Z - 0.2,
];

/** Snow with something hidden in it, a map of it, and a compass. */
export class TroveField {
  readonly craft: Craft;
  readonly #moved: Many;
  readonly #sledge: Many;
  readonly #grid: T.ShaderMaterial;
  readonly #c: CanvasRenderingContext2D | null;
  readonly #paper: T.CanvasTexture;
  readonly #board = new T.Group();
  /** What stands there, and what one can't walk through. */
  readonly #stands = new T.Group();
  readonly #compass: T.Group;
  readonly #stop: [number, number, number, number, number];
  #upright: boolean | null = null;
  readonly #things: Record<"flag" | "tent", T.Group>;
  readonly #holes: T.Mesh[];
  readonly #chest = new T.Group();
  readonly #lid = new T.Group();
  readonly #shine: T.Mesh;
  readonly #dot: T.Mesh;
  readonly #posts: [number, number, number][];
  #look: TroveLook | null = null;
  #drawn = "";
  #seen = 0;
  #open = 0;
  #time = 0;
  readonly #calm: boolean;

  constructor(stage: Stage, color: string) {
    this.#calm = stage.calm;
    const craft = new Craft(stage, ...GROUND);
    this.craft = craft;
    this.#moved = Many.of(stage, "lat-sign-66", 1);
    this.#moved.put(0, LINES.polar.to);
    carry(stage.data.walk, LINES.polar);
    this.#sledge = Many.of(stage, "sledge", 1);
    stage.scene.scene.add(this.#moved.mesh, this.#sledge.mesh);
    // Nothing stops one any more where the sledge stood.
    const { walk } = stage.data;
    const stood = walk.boxes.findIndex(([x, z]) => close(x, z, SLEDGE));
    if (stood >= 0) walk.boxes.splice(stood, 1);
    this.#posts = THINGS.map(() => [0, -99, 0.34]);
    walk.posts.push(...this.#posts);
    this.#stop = [0, -99, 0, MAP.wide / 2, 0.55];
    walk.boxes.push(this.#stop);

    const own = new T.Color(color);
    this.#grid = craft.own(
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
        uniforms: {
          here: { value: new T.Vector2(-9, -9) },
          hue: { value: own },
          much: { value: 0 },
          time: { value: 0 },
        },
        vertexShader:
          "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: STEPS,
      }),
    );
    const sheet = craft.mesh(
      new T.PlaneGeometry(COLUMNS * STEP_X, ROWS * STEP_Z).rotateX(-Math.PI / 2),
      this.#grid,
    );
    sheet.renderOrder = 2;
    craft.add(sheet, 0, 0.03, -0.2);

    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [720, 800];
    this.#c = canvas.getContext("2d");
    this.#paper = craft.own(new T.CanvasTexture(canvas));
    this.#paper.colorSpace = T.NoColorSpace;
    this.#paper.anisotropy = 4;
    this.#stand(stage);
    this.#things = { flag: this.#flag(), tent: this.#tent() };
    this.#compass = craft.add(this.#brass());

    const hole = craft.painted(128, 128, (c, w) => {
      c.fillStyle = "#f4f8ff";
      c.fillRect(0, 0, w, w);
      const g = c.createRadialGradient(w / 2, w / 2, 8, w / 2, w / 2, w / 2);
      g.addColorStop(0, "#54678c");
      g.addColorStop(0.62, "#8fa6cb");
      g.addColorStop(0.78, "#eef4ff");
      g.addColorStop(1, "#dfe9fb");
      c.fillStyle = g;
      c.beginPath();
      c.arc(w / 2, w / 2, w / 2, 0, 7);
      c.fill();
    });
    this.#holes = Array.from({ length: 8 }, () => {
      const m = craft.add(
        craft.mesh(new T.CircleGeometry(0.42, 22).rotateX(-Math.PI / 2), hole),
        0,
        0.045,
        0,
      );
      m.visible = false;
      return m;
    });
    const light = document.createElement("canvas");
    light.width = light.height = 128;
    const c = light.getContext("2d");
    if (c) {
      const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, "rgb(255 214 110 / 0.95)");
      g.addColorStop(0.35, "rgb(255 190 70 / 0.42)");
      g.addColorStop(1, "rgb(255 180 60 / 0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }
    const map = craft.own(new T.CanvasTexture(light));
    this.#shine = craft.mesh(
      new T.PlaneGeometry(3, 3),
      craft.plain("#ffffff", 0.99, { map, side: T.DoubleSide }),
    );
    this.#box();
    this.#dot = craft.mesh(new T.CircleGeometry(0.085, 20), craft.plain("#2f6df0"));
    this.#dot.renderOrder = 5;
    this.#dot.visible = false;
    this.#board.add(this.#dot);
  }
  #stand(stage: Stage) {
    const { craft } = this;
    const { wide, high, up, leans } = MAP;
    const wood = craft.painted(128, 128, (c, w, h) => paintFace(c, w, h, "#8a5a38", 4, 3));
    const g = this.#board;
    g.position.y = up;
    g.rotation.x = -leans;
    this.#stands.add(g);
    craft.group.add(this.#stands);
    const back = craft.mesh(new T.BoxGeometry(wide + 0.22, high + 0.22, 0.08), wood);
    back.position.set(0, high / 2, -0.05);
    const paper = craft.mesh(new T.PlaneGeometry(wide, high), craft.own(stage.scene.painted(this.#paper)));
    paper.position.set(0, high / 2, 0);
    g.add(back, paper);
    for (const x of [-1, 1]) {
      const leg = craft.mesh(new T.BoxGeometry(0.13, up + high, 0.1), wood);
      leg.position.set(x * wide * 0.32, (high - up) / 2, -0.12);
      g.add(leg);
    }
  }
  #flag() {
    const { craft } = this;
    const g = craft.add(new T.Group());
    const pole = craft.mesh(
      new T.CylinderGeometry(0.045, 0.05, 2.1, 10),
      craft.painted(16, 64, (c, w, h) => paintFace(c, w, h, "#e9dfc8", 2, 1)),
    );
    pole.position.y = 1.05;
    const shape = new T.PlaneGeometry(0.95, 0.6, 10, 1);
    const p = shape.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + 0.47) * 6) * 0.07);
    const cloth = craft.mesh(
      shape,
      craft.painted(190, 120, (c, w, h) => paintFace(c, w, h, "#d8402f", 7, 4)),
    );
    cloth.position.set(0.5, 1.76, 0);
    g.add(pole, cloth);
    return g;
  }
  #tent() {
    const { craft } = this;
    const g = craft.add(new T.Group());
    const [w, h, d] = [0.56, 0.98, 0.5];
    const v = [
      [-w, 0, d],
      [w, 0, d],
      [0, h, d],
      [-w, 0, -d],
      [w, 0, -d],
      [0, h, -d],
    ] as const;
    const faces: [number[], number[][]][] = [
      [
        [0, 1, 2],
        [
          [0, 0],
          [0.5, 0],
          [0.25, 1],
        ],
      ],
      [
        [4, 3, 5],
        [
          [0, 0],
          [0.5, 0],
          [0.25, 1],
        ],
      ],
      [
        [1, 4, 5, 2],
        [
          [0.5, 0],
          [1, 0],
          [1, 1],
          [0.5, 1],
        ],
      ],
      [
        [3, 0, 2, 5],
        [
          [0.5, 0],
          [1, 0],
          [1, 1],
          [0.5, 1],
        ],
      ],
    ];
    const [xyz, uv, index]: [number[], number[], number[]] = [[], [], []];
    for (const [ids, uvs] of faces) {
      const from = xyz.length / 3;
      ids.forEach((id, i) => {
        xyz.push(...(v[id] ?? v[0]));
        uv.push(...(uvs[i] ?? []));
      });
      index.push(from, from + 1, from + 2);
      if (ids.length > 3) index.push(from, from + 2, from + 3);
    }
    const shape = new T.BufferGeometry();
    shape.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    shape.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    shape.setIndex(index);
    const cloth = craft.painted(256, 128, (c, W, H) => {
      paintFace(c, W, H, "#f0a02c", 3, 1);
      c.fillStyle = INK;
      c.beginPath();
      c.moveTo(W * 0.15, H);
      c.lineTo(W * 0.25, H * 0.3);
      c.lineTo(W * 0.35, H);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 4;
      for (const [a, b, p, q] of [
        [0, H, W * 0.25, 0],
        [W * 0.5, H, W * 0.25, 0],
        [W * 0.5, 2, W, 2],
        [W * 0.5, H - 2, W, H - 2],
      ] as const) {
        c.beginPath();
        c.moveTo(a, b);
        c.lineTo(p, q);
        c.stroke();
      }
      c.strokeStyle = "rgb(255 255 255 / 0.5)";
      c.lineWidth = 2;
      for (let i = 1; i < 4; i++) {
        c.beginPath();
        c.moveTo(W * (0.5 + i / 8), 4);
        c.lineTo(W * (0.5 + i / 8), H - 4);
        c.stroke();
      }
    });
    g.add(craft.mesh(shape, cloth));
    return g;
  }
  /** A large compass of brass that lies in the snow. */
  #brass() {
    const { craft } = this;
    const face = craft.painted(384, 384, (c, w) => {
      const m = w / 2;
      c.translate(m, m);
      const ring = (r: number, color: string) => {
        c.fillStyle = color;
        c.beginPath();
        c.arc(0, 0, r, 0, 7);
        c.fill();
      };
      ring(m, INK);
      ring(m - 5, "#c8932f");
      ring(m - 30, INK);
      ring(m - 34, "#f7efdb");
      for (let i = 0; i < 32; i++) {
        c.save();
        c.rotate((i * Math.PI) / 16);
        c.fillStyle = "#6b5640";
        c.fillRect(-1.5, -m + 38, 3, i % 4 ? 9 : 17);
        c.restore();
      }
      const needle = (turn: number, color: string) => {
        c.save();
        c.rotate(turn);
        c.fillStyle = color;
        c.strokeStyle = INK;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(0, -m + 78);
        c.lineTo(17, 0);
        c.lineTo(-17, 0);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      };
      needle(Math.PI, "#dcd6c8");
      needle(0, "#d8402f");
      ring(9, INK);
      c.fillStyle = "#33202e";
      c.textAlign = "center";
      c.textBaseline = "middle";
      const say = (text: string, x: number, y: number, size: number, color = "#33202e") => {
        c.fillStyle = color;
        c.font = `800 ${size}px ${sign.font}`;
        c.fillText(text, x, y);
      };
      say("צפון", 0, -m + 64, 36, "#b52a1c");
      say("דרום", 0, m - 62, 34);
      say("מזרח", m - 84, 2, 32);
      say("מערב", -m + 84, 2, 32);
    });
    // On a post, above whatever stands before it, and it leans as the map does.
    const disc = craft.mesh(new T.CircleGeometry(0.86, 40), face);
    disc.rotation.x = -MAP.leans;
    disc.position.set(0, 1.75, 0);
    const post = craft.mesh(
      new T.CylinderGeometry(0.07, 0.09, 1.6, 10),
      craft.painted(32, 64, (c, w, h) => paintFace(c, w, h, "#8a5a38", 6, 1)),
    );
    post.position.set(0, 0.8, -0.14);
    const g = new T.Group();
    g.add(post, disc);
    return g;
  }
  #box() {
    const { craft } = this;
    const body = craft.brick({ wide: 0.8, high: 0.42, deep: 0.52, color: "#9a6238", seed: 5 });
    const top = craft.brick({ wide: 0.84, high: 0.2, deep: 0.56, color: "#b97a45", seed: 9 });
    const band = (x: number) => {
      const b = craft.brick({ wide: 0.09, high: 0.44, deep: 0.55, color: "#e0aa3e", seed: 2 });
      b.position.set(x, 0, 0);
      return b;
    };
    const gold = craft.mesh(
      new T.PlaneGeometry(0.66, 0.4).rotateX(-Math.PI / 2),
      craft.painted(128, 80, (c, w, h) => {
        c.fillStyle = "#c98a1e";
        c.fillRect(0, 0, w, h);
        for (let i = 0; i < 46; i++) {
          c.fillStyle = i % 3 ? "#ffd75a" : "#fff0a8";
          c.strokeStyle = "#8f5d10";
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc((i * 47) % w, (i * 29) % h, 9, 0, 7);
          c.fill();
          c.stroke();
        }
      }),
    );
    gold.position.y = 0.43;
    // The lid turns around its edge at the back.
    top.position.set(0, 0, 0.28);
    this.#lid.position.set(0, 0.42, -0.28);
    this.#lid.add(top);
    this.#shine.position.set(0, 0.8, -0.2);
    this.#shine.renderOrder = 3;
    this.#chest.add(body, band(-0.24), band(0.24), gold, this.#lid, this.#shine);
    this.#chest.visible = false;
    this.craft.add(this.#chest);
  }
  /** The step that somebody stands on, or null beside the field. */
  cell(x: number, z: number): Cell | null {
    const [a, b] = this.craft.in(x, z);
    const c = Math.round(a / STEP_X + (COLUMNS - 1) / 2);
    const r = Math.round((b + 0.2) / STEP_Z + (ROWS - 1) / 2);
    return c >= 0 && r >= 0 && c < COLUMNS && r < ROWS ? [c, r] : null;
  }
  spot(cell: Cell): [x: number, z: number] {
    return this.craft.spot(...at(cell));
  }
  show(look: TroveLook) {
    const before = this.#look;
    this.#look = look;
    THINGS.forEach((thing, i) => {
      const [x, z] = at(look.stands[thing]);
      const post = this.#posts[i];
      const [a, b] = this.craft.spot(x, z);
      if (post) [post[0], post[1]] = [a, b];
      if (thing === "sledge") {
        const to = { x: a, y: 0, z: b, turn: -0.35, size: 0.62 };
        if (before) this.#sledge.send(0, to, { high: 0.5 });
        else this.#sledge.put(0, to);
        return;
      }
      const o = this.#things[thing];
      if (before)
        this.craft.send(o, [x, 0, z], {
          high: o.position.distanceTo(new T.Vector3(x, 0, z)) > 0.1 ? 0.6 : 0,
        });
      else o.position.set(x, 0, z);
    });
    const open = [...look.dug, ...(look.found ? [look.found] : [])];
    this.#holes.forEach((h, i) => {
      const cell = open[i];
      h.visible = !!cell;
      if (cell) [h.position.x, h.position.z] = at(cell);
    });
    if (look.found && !before?.found) {
      const [x, z] = at(look.found);
      this.craft.send(this.#chest, [x, 0.02, z], {
        from: [x, -0.7, z],
        long: 0.7,
        high: 0.35,
        born: 0.6,
        after: 0.15,
      });
      this.#open = 0;
    }
    if (!look.found) this.#chest.visible = false;
    this.#draw();
  }
  /** A step, as it lies on the map: to the right and down, from 0 to 1. */
  #on([c, r]: Cell): [x: number, y: number] {
    const turned = this.#look?.map.turned ?? 0;
    let [x, y] = [(c + 0.5 - COLUMNS / 2) / ROWS, (r + 0.5 - ROWS / 2) / ROWS];
    for (let i = 0; i < turned; i++) [x, y] = [-y, x];
    return [0.5 + x * SQUARE.w, SQUARE.y + y * SQUARE.h];
  }
  #draw() {
    const c = this.#c;
    const look = this.#look;
    if (!c || !look) return;
    const key = JSON.stringify([look.stands, look.dug, look.found, look.map]);
    if (key === this.#drawn) return;
    this.#drawn = key;
    const { width: w, height: h } = c.canvas;
    const { map } = look;
    c.save();
    c.fillStyle = "#efe2c2";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      c.fillStyle = i % 2 ? "rgb(170 130 70 / 0.05)" : "rgb(255 255 255 / 0.1)";
      c.beginPath();
      c.ellipse((i * 191) % w, (i * 137) % h, 60 + ((i * 31) % 90), 30 + ((i * 17) % 50), i, 0, 7);
      c.fill();
    }
    // The field itself, turned with the map.
    const size = (SQUARE.w * w) / ROWS;
    const corner = (cell: readonly [number, number]) => {
      const [x, y] = this.#on([cell[0] - 0.5, cell[1] - 0.5]);
      return [x * w, y * h] as const;
    };
    c.fillStyle = "rgb(250 253 255 / 0.85)";
    c.beginPath();
    for (const [i, p] of (
      [
        [0, 0],
        [COLUMNS, 0],
        [COLUMNS, ROWS],
        [0, ROWS],
      ] as const
    ).entries())
      c[i ? "lineTo" : "moveTo"](...corner(p));
    c.closePath();
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.stroke();
    const line = (a: readonly [number, number], b: readonly [number, number], strong: boolean) => {
      c.strokeStyle = strong ? "rgb(70 95 140 / 0.75)" : "rgb(70 95 140 / 0.28)";
      c.lineWidth = strong ? 4 : 2.5;
      c.beginPath();
      c.moveTo(...corner(a));
      c.lineTo(...corner(b));
      c.stroke();
    };
    const plain = map.scale === 1;
    if (plain) {
      for (let i = 1; i < COLUMNS; i++) line([i, 0], [i, ROWS], false);
      for (let i = 1; i < ROWS; i++) line([0, i], [COLUMNS, i], false);
    }
    const put = (cell: Cell) => {
      const [x, y] = this.#on(cell);
      return [x * w, y * h] as const;
    };
    if (map.way) {
      const [a, b] = map.way.map(put) as [readonly [number, number], readonly [number, number]];
      c.strokeStyle = "#c1352a";
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(...a);
      c.lineTo(...b);
      c.stroke();
      const many = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / size / map.scale);
      const [dx, dy] = [(b[0] - a[0]) / many, (b[1] - a[1]) / many];
      const d = Math.hypot(dx, dy);
      for (let i = 0; i <= many; i++) {
        c.beginPath();
        c.moveTo(a[0] + dx * i - (dy / d) * 15, a[1] + dy * i + (dx / d) * 15);
        c.lineTo(a[0] + dx * i + (dy / d) * 15, a[1] + dy * i - (dx / d) * 15);
        c.stroke();
      }
    }
    for (const thing of THINGS) icon(c, thing, ...put(look.stands[thing]), size * 1.16);
    for (const cell of look.dug) {
      const [x, y] = put(cell);
      c.fillStyle = "rgb(70 95 140 / 0.5)";
      c.beginPath();
      c.ellipse(x, y, size * 0.26, size * 0.2, 0, 0, 7);
      c.fill();
    }
    const cross = map.cross ?? look.found;
    if (cross) {
      const [x, y] = put(cross);
      const k = size * 0.27;
      for (const [wide, color] of [
        [19, "#fff6e0"],
        [12, "#c1352a"],
      ] as const) {
        c.strokeStyle = color;
        c.lineWidth = wide;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(x - k, y - k);
        c.lineTo(x + k, y + k);
        c.moveTo(x + k, y - k);
        c.lineTo(x - k, y + k);
        c.stroke();
      }
    }
    // North, in the corner, on a map that may be turned.
    c.save();
    c.translate(w * 0.115, h * 0.12);
    c.rotate((map.turned * Math.PI) / 2);
    c.fillStyle = "#c1352a";
    c.strokeStyle = INK;
    c.lineWidth = 4;
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(0, -50);
    c.lineTo(24, 18);
    c.lineTo(0, 4);
    c.lineTo(-24, 18);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
    c.fillStyle = INK;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.direction = dir;
    c.font = `800 40px ${sign.font}`;
    c.fillText("צפון", w * 0.115, h * 0.235);
    if (map.says) {
      c.font = `800 50px ${sign.font}`;
      c.fillText(map.says, w / 2, h * 0.945);
    }
    c.restore();
    this.#paper.needsUpdate = true;
  }
  #place(upright: boolean) {
    if (upright === this.#upright) return;
    this.#upright = upright;
    const { map, compass } = PLACES[upright ? "upright" : "wide"];
    const [x, z, turn] = map;
    this.#stands.position.set(x, 0, z);
    this.#stands.rotation.y = turn;
    this.#compass.position.set(compass[0], 0, compass[1]);
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const [a, b] = this.craft.spot(x - s * 0.5, z - c * 0.5);
    [this.#stop[0], this.#stop[1], this.#stop[2]] = [a, b, GROUND[2] + turn];
  }
  /** `here`: where somebody stands in the street, or null. */
  step(dt: number, cam: T.Camera, here: readonly [x: number, z: number] | null) {
    this.craft.step(dt, cam, !!here);
    this.#moved.step(dt);
    this.#sledge.step(dt);
    this.#time += dt;
    this.#place((cam as T.PerspectiveCamera).aspect < 1);
    const look = this.#look;
    const k = (fast: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * fast));
    this.#seen += ((here && look?.digs ? 1 : 0) - this.#seen) * k(5);
    const u = this.#grid.uniforms as Record<"here" | "much" | "time", T.IUniform>;
    u.much.value = this.#seen;
    u.time.value = this.#calm ? 0 : this.#time;
    const cell = here && this.cell(...here);
    (u.here.value as T.Vector2).set(...(cell ?? [-9, -9]));
    this.#dot.visible = !!cell && !!look?.dot;
    if (cell) {
      const [x, y] = this.#on(cell);
      this.#dot.position.set((x - 0.5) * MAP.wide, (1 - y) * MAP.high, 0.03);
      this.#dot.scale.setScalar(this.#calm ? 1 : 1 + 0.18 * Math.sin(this.#time * 5));
    }
    if (look?.found) {
      this.#open += (1 - this.#open) * k(this.#open < 0.02 ? 0.9 : 3.5);
      this.#lid.rotation.x = -1.75 * this.#open;
      this.#shine.quaternion.copy(cam.quaternion);
      this.#shine.scale.setScalar(
        Math.max(0.001, this.#open * (this.#calm ? 1 : 1 + 0.06 * Math.sin(this.#time * 4))),
      );
    }
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 9.6, 11.3], [0, 0.5, -0.45], 62)
      : this.craft.shot([1.35, 7.6, 9.2], [1.35, 0.9, -0.3], 48);
  }
  dispose() {
    this.#moved.dispose();
    this.#sledge.dispose();
    this.craft.dispose();
  }
}
/** The circle that calls one in, and where the reasons lie. */
export const TROVE = { ground: GROUND, line: NEAR } as const;
/** Where the field is drawn on the paper: its middle, and how much of the paper seven steps are. */
const SQUARE = { w: 0.92, h: 0.828, y: 0.47 };

/** What stands in the snow, as it is drawn on a map. */
function icon(c: CanvasRenderingContext2D, what: Thing, x: number, y: number, size: number) {
  c.save();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  c.lineJoin = c.lineCap = "round";
  c.strokeStyle = INK;
  c.lineWidth = 1.5;
  const path = (d: string, fill?: string) => {
    const p = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    c.stroke(p);
  };
  if (what === "flag") {
    path("M7 3.500h12l-3 4 3 4H7z", "#d8402f");
    path("M7 2.500V21.500");
  } else if (what === "tent") {
    path("M12 4 22 20H2z", "#f0a02c");
    path("M12 10.500 16 20H8z", INK);
  } else {
    path("M4 9h13v6H4z", "#b0502f");
    path("M8 9v6M13 9v6");
    path("M2 18.500h17c2.500 0 3.500-1.500 3-4M6 15v3.500M15 15v3.500");
  }
  c.restore();
}

/** The steps in the snow: a soft line round each, and light in the one that somebody stands on. */
const STEPS = `varying vec2 vU;uniform vec2 here;uniform vec3 hue;uniform float much,time;
float box(vec2 p,float r){vec2 d=abs(p)-vec2(.5-r);return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){vec2 p=vec2(vU.x*${COLUMNS}.,(1.-vU.y)*${ROWS}.),cell=floor(p),q=fract(p)-.5;
float d=box(q*1.0,.16)+.055,f=fwidth(p.x)*1.2;
float line=1.-smoothstep(.012,.012+f,abs(d)),in_=1.-smoothstep(-f,f,d);
float on=1.-step(.5,length(cell-here));
vec3 snow=vec3(.9,.95,1.);
vec3 c=mix(mix(snow,vec3(.2,.34,.58),line),mix(hue,vec3(1.),line*.5),on);
float a=max(line*mix(.62,1.,on),in_*mix(.5,.62+.08*sin(time*4.),on));
gl_FragColor=vec4(c,a*much);
#include <colorspace_fragment>
}`;
