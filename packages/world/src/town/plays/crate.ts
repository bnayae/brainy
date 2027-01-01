import * as T from "three";
import type { Shot, Stage } from "../live";
import { Mark } from "./choices";
import { Craft, paintFace } from "./craft";

/** Before the first of the fruit stands, and it looks where the stand looks. */
const GROUND = [9.4, 1.2, -0.62] as const;
/** The circle that calls one in, the circles to choose from, and how far apart these are. */
const CALLS = 6.7;
const PADS = 5.2;
const NEXT = 1.68;
/** The lower edge of the box: how high, and how far before the stand. And how far it leans back. */
const EDGE = [0.5, 3.15] as const;
const LEANS = 0.66;
/** The most that the places for the oranges take, and the most that one of them takes. */
const ROOM = [4.3, 2.5] as const;
const PLACE = 0.46;
const RIM = 0.13;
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
const WRONG = "#ff6a4d";

/**
 * What lies in one place: an orange, one that is counted wrong, nothing, nothing where there should be one, or nothing
 * because it was taken away.
 */
export type Place = "fruit" | "lost" | "empty" | "lacks" | "gone";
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
  /** Written beside the rows, and over the parts of the box. */
  side: string;
  over: readonly string[];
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
const m4 = new T.Matrix4();

/** An orange as it is painted in the stands: light from the left above, and a line of ink around it. */
const ORANGE = {
  vertexShader:
    "varying vec3 n,e,p;varying float is;void main(){p=position;is=1.;\n#ifdef USE_INSTANCING_COLOR\nis=instanceColor.r;\n#endif\nvec4 w=modelMatrix*instanceMatrix*vec4(position,1.);n=normalize(mat3(modelMatrix)*normal);e=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
  fragmentShader: `varying vec3 n,e,p;varying float is;uniform vec3 sun;
void main(){vec3 m=normalize(n),v=normalize(e);float l=dot(m,normalize(sun))*.5+.5,edge=dot(m,v);
vec3 c=mix(vec3(.69,.27,.07),vec3(.97,.55,.13),smoothstep(.12,.62,l));c=mix(c,vec3(1.,.77,.37),smoothstep(.66,.97,l));
c=mix(c,vec3(1.,.97,.86),smoothstep(.975,.992,dot(m,normalize(normalize(sun)+v))));
float stem=length(p.xy-vec2(.05,.03))+step(p.z,0.)*9.;c=mix(c,vec3(.24,.36,.13),1.-smoothstep(.05,.075,stem));
c=mix(vec3(dot(c,vec3(.3,.5,.2)))*vec3(.52,.44,.50),c,is);c=mix(vec3(.24,.11,.06),c,smoothstep(.30,.42,edge));gl_FragColor=vec4(c,1.);}`,
};

/** A box that leans before the fruit stand, and is packed with rows of oranges that are all as long. */
export class Crate {
  readonly craft: Craft;
  readonly #calm: boolean;
  /** It leans back, and in it lies what is turned. */
  readonly #leans = new T.Group();
  readonly #turns = new T.Group();
  readonly #board: T.Mesh;
  readonly #rims: T.Mesh[];
  readonly #feet: T.Mesh[];
  readonly #parts: T.Mesh[];
  readonly #fruit: Alike;
  readonly #wells: Alike;
  readonly #rings: Alike;
  readonly #loose: Alike;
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
  #unit = PLACE;

  constructor(stage: Stage) {
    this.#calm = stage.calm;
    const craft = new Craft(stage, ...GROUND);
    this.craft = craft;
    const wood = (color: string, seed: number) =>
      craft.painted(256, 128, (c, w, h) => {
        paintFace(c, w, h, color, seed, 2);
        c.strokeStyle = "rgb(40 20 8 / 0.35)";
        c.lineWidth = 2;
        for (let i = 1; i < 6; i++) {
          c.beginPath();
          c.moveTo(0, (h * i) / 6 + 3 * Math.sin(i * 2));
          c.bezierCurveTo(w * 0.3, (h * i) / 6 - 5, w * 0.6, (h * i) / 6 + 6, w, (h * i) / 6);
          c.stroke();
        }
      });
    const [dark, light] = [wood("#6b3a1b", 5), wood("#b06a30", 8)];
    const box = craft.own(new T.BoxGeometry(1, 1, 1));
    this.#board = craft.mesh(box, dark);
    this.#rims = Array.from({ length: 4 }, () => craft.mesh(box, light));
    this.#feet = [-1, 1].map(() => craft.add(craft.mesh(box, light)));
    this.#parts = HUES.map((color) => {
      const m = craft.mesh(craft.own(new T.PlaneGeometry(1, 1)), craft.plain(color, 0.92));
      m.visible = false;
      return m;
    });
    const plain = (color: string, opacity: number) =>
      craft.own(new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
    const ball = craft.own(new T.SphereGeometry(0.43, 20, 14));
    const peel = craft.own(
      new T.ShaderMaterial({ ...ORANGE, uniforms: { sun: { value: new T.Vector3(-0.6, 0.9, 0.55) } } }),
    );
    this.#fruit = new Alike(ball, peel, MOST);
    this.#loose = new Alike(ball, peel, MOST);
    this.#wells = new Alike(craft.own(new T.CircleGeometry(0.42, 22)), plain("#1d0b03", 0.62), MOST);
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
    for (const a of [this.#fruit, this.#loose, this.#wells, this.#rings]) craft.own(a.mesh);
    this.#turns.add(
      this.#board,
      ...this.#rims,
      ...this.#parts,
      this.#wells.mesh,
      this.#fruit.mesh,
      this.#rings.mesh,
    );
    this.#leans.rotation.x = -LEANS;
    this.#leans.add(this.#turns);
    craft.add(this.#leans, 0, EDGE[0], EDGE[1]);
    craft.group.add(this.#loose.mesh);
    craft.solid(0, EDGE[1] - 0.5, 3, 1.4);
    this.#side = new Mark("", [0, 0, 0], 0.66);
    this.#over = HUES.map(() => new Mark("", [0, 0, 0], 0.66));
    for (const { mesh } of [this.#side, ...this.#over]) {
      for (const m of [mesh.material].flat()) m.depthTest = false;
      mesh.renderOrder = 8;
      stage.scene.scene.add(mesh);
      stage.scene.glows.push(mesh);
    }
  }
  show(look: CrateLook) {
    const before = this.#look;
    this.#look = look;
    const other = before?.name !== look.name;
    const same = !other && before?.rows === look.rows && before.cols === look.cols && before.out === look.out;
    this.#moves = true;
    this.#time = 0;
    if (other) this.#turn = 0;
    const { rows, cols } = look;
    const long = Math.max(rows, look.part === null ? cols : rows);
    // A box that is turned has to find room both ways, and doesn't grow or shrink meanwhile.
    this.#unit = Math.min(PLACE, ROOM[0] / cols, ROOM[1] / long);
    // What lay there already stays, and the others come one row after the other.
    this.#after = look.places.map((p, i) => {
      if (p !== "fruit" && p !== "lost") return 0;
      const was = before?.places[i];
      if (same && (was === "fruit" || was === "lost")) return -9;
      const row = Math.floor(i / cols);
      return (same ? 0 : row * Math.min(ROW, 1.1 / rows)) + (i % cols) * ONE;
    });
    this.#build(look);
    this.#side.write(look.side);
    this.#over.forEach((m, i) => void m.write(look.over[i] ?? ""));
  }
  /** The box itself, as large as what lies in it. */
  #build({ rows, cols, part, places }: CrateLook) {
    const u = this.#unit;
    const [w, h] = [cols * u, rows * u];
    this.#board.scale.set(w + 0.02, h + 0.02, 0.06);
    this.#board.position.z = -0.03;
    this.#rims.forEach((m, i) => {
      const e = i % 2 ? 1 : -1;
      const tall = 0.06 + u * 0.5;
      if (i < 2) {
        m.scale.set(RIM, h + RIM * 2, tall);
        m.position.set(e * (w / 2 + RIM / 2), 0, tall / 2 - 0.06);
      } else {
        m.scale.set(w, RIM, tall);
        m.position.set(0, e * (h / 2 + RIM / 2), tall / 2 - 0.06);
      }
    });
    this.#parts.forEach((m, i) => {
      m.visible = part !== null;
      if (part === null) return;
      const [from, to] = i ? [part, cols] : [0, part];
      m.scale.set((to - from) * u - 0.03, h - 0.02, 1);
      m.position.set(((from + to) / 2 - cols / 2) * u, 0, 0.004);
    });
    let [wells, rings] = [0, 0];
    places.forEach((p, i) => {
      const [x, y] = this.#at(i, rows, cols);
      if (p !== "gone" || part !== null) this.#wells.set(wells++, x, y, 0.008, u);
      if (p !== "lost" && p !== "lacks") return;
      this.#rings.tint(rings, WRONG);
      this.#rings.set(rings++, x, y, p === "lost" ? u * 0.62 : 0.02, u * 1.04);
    });
    this.#wells.done(wells);
    this.#rings.done(rings);
  }
  #at(i: number, rows: number, cols: number): [x: number, y: number] {
    const [r, c] = [Math.floor(i / cols), i % cols];
    return [(c - (cols - 1) / 2) * this.#unit, ((rows - 1) / 2 - r) * this.#unit];
  }
  step(dt: number, cam: T.PerspectiveCamera, on: boolean) {
    this.craft.step(dt, cam, on);
    const look = this.#look;
    if (!look) return;
    const k = (fast: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * fast));
    this.#there += ((on ? 1 : 0) - this.#there) * k(on ? 3 : 8);
    if (this.#moves) this.#go(look, dt);
    const much = (this.#calm ? 1 : Math.min(1, Math.max(0, (this.#time - 0.5) * 3))) * this.#there;
    this.#write(look, much, cam);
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
    this.#feet.forEach((m, i) => {
      m.scale.set(0.13, EDGE[0] + 0.1, 0.13);
      m.position.set((i ? 1 : -1) * (wide / 2 - 0.05), (EDGE[0] + 0.1) / 2 - 0.02, EDGE[1] - 0.02);
    });
    const comes = (after: number) => {
      if (this.#calm || after < 0) return 1;
      const q = Math.min(1, Math.max(0, (this.#time - after) / POPS));
      return q <= 0 ? 0 : 1 + 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2;
    };
    let n = 0;
    places.forEach((p, i) => {
      if (p !== "fruit" && p !== "lost") return;
      const size = comes(this.#after[i] ?? 0);
      if (size <= 0) return;
      const [x, y] = this.#at(i, rows, cols);
      // Those that weren't counted are pale, and have a ring around them.
      this.#fruit.tint(n, p === "lost" ? "#000000" : "#ffffff");
      this.#fruit.set(n++, x, y, u * (0.24 + (1 - size) * 1.4), u * size);
    });
    this.#fruit.done(n);
    for (let i = 0; i < Math.min(out, MOST); i++) {
      const [line, at] = [Math.floor(i / LINE), i % LINE];
      const many = Math.min(LINE, out - line * LINE);
      const size = comes(0.7 + i * 0.04);
      this.#loose.set(
        i,
        (at - (many - 1) / 2) * LOOSE * 1.12,
        LOOSE * 0.42,
        EDGE[1] + 0.42 + line * LOOSE * 1.1,
        Math.max(1e-4, LOOSE * 1.1 * size),
      );
    }
    this.#loose.done(out);
    if (this.#time > 2.6 && this.#turn === goal) this.#moves = false;
  }
  /** How many rows there are, and how many lie in each of them or in each part. */
  #write(look: CrateLook, much: number, cam: T.PerspectiveCamera) {
    const u = this.#unit;
    const t = this.#turn > 0.5;
    const [w, h] = t ? [look.rows * u, look.cols * u] : [look.cols * u, look.rows * u];
    const [s, c] = [Math.sin(LEANS), Math.cos(LEANS)];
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
    return upright
      ? this.craft.shot([0, 8.7, 14.1], [0, 0.35, 3.1], 54)
      : this.craft.shot([0, 4.9, 11.4], [0, 1.5, 3], 43);
  }
  dispose() {
    for (const m of [this.#side, ...this.#over]) m.dispose();
    this.craft.dispose();
  }
}
/** Where the stand is, and the circle that calls one in. */
export const FRUIT = { ground: GROUND, line: CALLS, pads: PADS } as const;
