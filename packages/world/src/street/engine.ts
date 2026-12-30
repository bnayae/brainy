import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Fog,
  type Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { characterById, Player, readBody } from "../characters";
import { Circles, RADIUS } from "./circles";
import { Court, grain } from "./court";
import { Gate } from "./gate";
import { type Blob3D, bytes, unpack } from "./load";
import { lookOf } from "./looks";
import type { Mark, StreetLook } from "./looks/look";
import { cornerMark, Proof, Sign } from "./marks";
import { Meter, struggles } from "./meter";
import { type Level, qualities, savedLevel, saveLevel } from "./quality";
import type { Part, Point, Scenery, Thing } from "./scenery";
import type { Sound } from "./sound";

const maps = ["near", "ground", "far", "decal"] as const;
type MapName = (typeof maps)[number];

const RUN = 5.6;
/** How quickly the explorer gets up to speed and slows down, in metres a second, every second. */
const PUSH = 34;
const BRAKE = 26;
/** How far behind the middle of the street the triangles stand. */
const PLANE = 6.6;
/** How far to us the circles lie. On a phone held upright there is more room, so they are closer and bigger. */
const NEAR = 0.6;
const CLOSE = 7.7;
/** Where the camera stands when it looks at a part of the street, sideways and upright. */
const EYE = 12.6;
const EYE_UP = 20;
/** How long one pushes against a thing until that is a touch, in seconds. Running past it isn't one. */
const PUSHED = 0.12;
/** An arm reaches a little past the edge of a thing, in metres. */
const BESIDE = 0.3;
/** How much farther the black copies stand that draw a line around the trees. */
const FARTHER = 1.04;

export interface StreetOptions {
  /** What stands where. */
  scenery: Scenery;
  /** The id of a look, or a look of its own. */
  look: string | StreetLook;
  /** Who runs in the street: an id from characters/list.ts. */
  character?: string;
  level?: Level;
  /** Less motion: no swaying camera, no wind. */
  calm: boolean;
  sound: Sound;
  /** Lowers the detail by itself when the phone can't keep up. */
  adapt: boolean;
  onProgress?(share: number): void;
  /** Someone pressed a thing in the street itself. */
  onPick?(index: number): void;
  /** The explorer came into the circle of a thing. */
  onEnter?(index: number): void;
  /** The explorer was steered up to a thing and pushes against it. */
  onTouch?(index: number): void;
  onLevel?(level: Level): void;
  /** The phone took the 3D away. */
  onLost?(): void;
  /** There is somewhere to go from here, so the gate stands in the street. */
  gate?: boolean;
  /** One arrives through the gate, and not from the middle of the street. */
  arrive?: boolean;
  /** The explorer came to the gate, or went away from it. */
  onGate?(there: boolean): void;
  /** The explorer walked through the gate. */
  onThrough?(): void;
}
export type Way = "touch" | "send";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * The street in 3D: the model, the explorer, the camera, and things to choose from. It doesn't know what is asked,
 * what stands there (scenery.ts) or how it is painted (looks/).
 */
export class Street {
  readonly meter = new Meter();
  #o: StreetOptions;
  #canvas: HTMLCanvasElement;
  #gl: WebGLRenderer;
  #scene = new Scene();
  #camera = new PerspectiveCamera(38, 1, 0.3, 900);
  #blob!: Blob3D;
  #who!: Player;
  #sky!: Mesh<BufferGeometry, MeshBasicMaterial>;
  #meshes = {} as Record<MapName, Mesh<BufferGeometry, MeshBasicMaterial>>;
  #court?: Court;
  #gate?: Gate;
  /** Going through the gate, and coming out of it. */
  #through = false;
  #bark!: Mesh<BufferGeometry, MeshBasicMaterial>;
  #leaves: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];
  /** In a drawing, black copies a little behind the trees: only their edge is seen, like a line around them. */
  #behind: Mesh[] = [];
  #textures = new Map<string, Promise<Texture>>();
  #look: StreetLook;
  #parts: Scenery["parts"];
  #level: Level;
  /** What stands in both parts of the street, and the three that are asked about now. */
  #all: Record<string, readonly Thing[]> = {};
  #things: Thing[] = [];
  #built: Record<string, Group[]> = {};
  #pop = 1;
  #circles: Record<string, Circles> = {};
  /** The circle that the explorer stood in a moment ago. */
  #in = -1;
  /** How long the explorer has been pushing against a thing. */
  #pushed = 0;
  #marks: Mark[] = [null, null, null];
  /** The corner of a square, laid on the marked corner of one thing. */
  #proof?: Proof;
  #signs = new Map<number, Sign>();
  /** The part of the street that is looked at, or "free". */
  #spot: string;
  /** The part where the question stands. The gate is looked at only while the explorer is there. */
  #home: string;
  #where: Vector3;
  #facing = Math.PI;
  #speed = new Vector2();
  #stick = new Vector2();
  #goal?: { x: number; z: number; hurry: boolean; done(): void };
  #eye = new Vector3();
  #yaw = 0;
  #size = { w: 1, h: 1 };
  #free = { top: 60, bottom: 60, sides: 0 };
  /** Pixels for a metre at the triangles, and how far down the screen the height of the eye is. */
  #zoom = 40;
  #level0 = 200;
  #raf = 0;
  #last = 0;
  #dead = false;
  #resize: ResizeObserver;
  #bin = new AbortController();
  /** Called after every frame, for what lies over the picture. */
  onFrame?: () => void;

  constructor(canvas: HTMLCanvasElement, options: StreetOptions) {
    this.#canvas = canvas;
    this.#o = options;
    this.#look = typeof options.look === "string" ? lookOf(options.look) : options.look;
    const { parts, first } = options.scenery;
    this.#parts = parts;
    this.#spot = first;
    this.#home = first;
    const { x, z } = (parts[first] as Part).start;
    this.#where = new Vector3(x, 0, z);
    for (const [stand, part] of Object.entries(parts)) this.#all[stand] = part.resting;
    this.#level = options.level ?? savedLevel();
    this.#gl = new WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: "high-performance",
    });
    this.#gl.outputColorSpace = SRGBColorSpace;
    canvas.addEventListener("webglcontextlost", this.#lost);
    canvas.addEventListener("pointerdown", this.#press);
    canvas.addEventListener("pointerup", this.#release);
    document.addEventListener("visibilitychange", this.#hide);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(canvas);
  }

  get level() {
    return this.#level;
  }
  get pixels() {
    return this.#gl.getPixelRatio();
  }
  get drawn() {
    const { calls, triangles } = this.#gl.info.render;
    return { calls, triangles };
  }
  get graphics(): string {
    const gl = this.#gl.getContext();
    const e = gl.getExtension("WEBGL_debug_renderer_info");
    return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  }

  async load() {
    const all = 8_600_000 + (this.#o.gate ? 700_000 : 0);
    let have = 0;
    const count = (n: number) => {
      have += n;
      this.#o.onProgress?.(Math.min(0.97, have / all));
    };
    const { signal } = this.#bin;
    const who = characterById(this.#o.character);
    const [street, person, gate, gateMap, gateShadow] = await Promise.all([
      bytes(this.#look.street, count, signal),
      bytes(who.file, count, signal),
      this.#o.gate ? bytes(gateFiles.model, count, signal) : null,
      this.#o.gate ? this.#texture(this.#look.maps.gate, 2048, count) : null,
      this.#o.gate ? this.#texture(gateFiles.shadow, 512, count) : null,
      this.#paint(count),
    ]);
    if (this.#dead) return;
    const body = await readBody(person, this.#look.people, who.power.color);
    if (this.#dead) return body.dispose();
    this.#blob = unpack(street);
    for (const name of maps) {
      const g = this.#geometry(name);
      g.setAttribute("uv", new BufferAttribute(this.#blob[`${name}U`] as Uint16Array, 2, true));
      g.setIndex(new BufferAttribute(this.#blob[`${name}I`] as Uint16Array, 1));
      const m = new Mesh(g, new MeshBasicMaterial({ transparent: name === "decal", fog: name === "far" }));
      if (name === "decal") {
        m.material.depthWrite = false;
        m.material.polygonOffset = true;
        m.material.polygonOffsetFactor = -1;
        m.renderOrder = 1;
      }
      this.#meshes[name] = m;
      this.#scene.add(m);
      this.#place(m, name);
    }
    if (!this.#look.court.inked) rough(this.#meshes.ground.material);
    const { ground } = this.#o.scenery;
    if (ground) {
      this.#court = new Court(ground.court, ground.map, this.#look.court);
      this.#scene.add(...this.#court.meshes);
    }
    const bark = this.#geometry("bark");
    bark.setAttribute("color", new BufferAttribute(this.#blob.barkC as Uint8Array, 4, true));
    bark.setIndex(new BufferAttribute(this.#blob.barkI as Uint32Array, 1));
    this.#bark = new Mesh(bark, new MeshBasicMaterial({ vertexColors: this.#look.trees === "painted" }));
    this.#place(this.#bark, "bark");
    this.#scene.add(this.#bark);
    this.#sky = new Mesh(dome(), new MeshBasicMaterial({ fog: false, depthWrite: false }));
    this.#sky.renderOrder = -1;
    this.#scene.add(this.#sky);

    const door = this.#gatePart;
    if (gate && gateMap && gateShadow && door) {
      this.#gate = new Gate(unpack(gate), this.#look.gate);
      this.#gate.dress(gateMap, gateShadow);
      const { x, y, z } = door.places[0] as Part["places"][number];
      this.#gate.group.position.set(x, y, z);
      this.#scene.add(this.#gate.group);
      if (this.#o.arrive) this.#arrive();
    }

    this.#who = new Player(body, who.power, this.#look.people, () => this.#o.calm);
    this.#who.onSound = (name) => this.#o.sound.play(name);
    this.#scene.add(this.#who.group);
    for (const [stand, part] of Object.entries(this.#parts)) {
      if (part === this.#gatePart && !this.#gate) continue;
      const circles = new Circles(this.#look.circles, who.power.color, part.places.length);
      this.#circles[stand] = circles;
      this.#scene.add(circles.group);
    }
    const haze = new Color(this.#look.haze);
    this.#scene.background = haze;
    this.#scene.fog = new Fog(haze, 70, this.#look.sight);
    await this.#dress();
    if (this.#dead) return;
    for (const stand of Object.keys(this.#parts)) this.#rebuild(stand);
    this.#fit();
    this.#snap();
    this.#o.onProgress?.(1);
    this.#raf = requestAnimationFrame(this.#tick);
  }

  // ---- What stands in the street

  async setLevel(level: Level) {
    this.#level = level;
    await this.#paint();
    await this.#dress();
    this.#fit();
    this.#o.onLevel?.(level);
  }
  setAdapt(adapt: boolean) {
    this.#o.adapt = adapt;
  }
  setCalm(calm: boolean) {
    this.#o.calm = calm;
  }

  /** Puts things in one part of the street, in the places that wait for them. */
  setThings(things: Thing[]) {
    const stand = things[0]?.stand;
    if (!stand) return;
    if (!this.#parts[stand]) throw new Error(`Nothing can stand in "${stand}"`);
    const other = this.#things[0]?.stand;
    this.#things = things;
    this.#all[stand] = things;
    this.#marks = things.map(() => null);
    this.prove(null);
    things.forEach((_, i) => {
      this.sign(i, null);
    });
    things.forEach((_, i) => {
      this.#circles[stand]?.shut(i, false);
    });
    if (other && other !== stand) this.#rebuild(other);
    this.#rebuild(stand);
    this.#pop = this.#o.calm ? 1 : 0;
  }
  mark(index: number, mark: Mark) {
    const stand = this.#things[index]?.stand;
    if (!stand || this.#marks[index] === mark) return;
    this.#marks[index] = mark;
    this.#circles[stand]?.shut(index, mark === "wrong");
    if (mark === "right") this.#who?.glad();
    this.#rebuild(stand);
  }
  /** Lays the corner of a square on the marked corner of a thing, to show how wide it is. */
  prove(index: number | null) {
    if (this.#proof) {
      this.#scene.remove(this.#proof.group);
      disposeGroup(this.#proof.group);
      this.#proof = undefined;
    }
    const t = index === null ? undefined : this.#things[index];
    if (!t?.corner || index === null) return;
    const { marks, front } = this.#look;
    this.#proof = new Proof(t.points, t.corner, front[t.stand] ?? 0, marks, this.#o.calm);
    const { x, y, z } = this.#at(t, index);
    this.#proof.group.position.set(x, y, z);
    this.#scene.add(this.#proof.group);
  }
  /** Hangs a sign with a word under a thing, or takes it down. */
  sign(index: number, text: string | null) {
    const old = this.#signs.get(index);
    if (old) {
      this.#scene.remove(old.mesh);
      old.dispose();
      this.#signs.delete(index);
    }
    if (text === null || !this.#things[index]) return;
    const s = new Sign(text, this.#look.marks);
    this.#signs.set(index, s);
    this.#scene.add(s.mesh);
    this.#hang(index, s);
  }
  #hang(index: number, sign: Sign) {
    const t = this.#things[index];
    if (!t) return;
    const { x, y, z } = this.#at(t, index);
    const front = z + this.#part(t).sign;
    // The zoom is counted at the triangles, and a sign may hang closer to us.
    sign.hang(x, y, front, (this.#zoom * (this.#eye.z + PLANE)) / Math.max(1, this.#eye.z - front));
  }
  #rebuild(stand: string) {
    for (const g of this.#built[stand] ?? []) {
      this.#scene.remove(g);
      disposeGroup(g);
    }
    const things = this.#all[stand] ?? [];
    const now = things === this.#things;
    const build = this.#look.models[stand];
    if (!things.length) return;
    if (!build) throw new Error(`This look has no model for "${stand}"`);
    const built = things.map((t, i) => {
      const g = build(t.points, i, now ? (this.#marks[i] ?? null) : null);
      if (t.corner) g.add(cornerMark(t.corner, this.#look.front[stand] ?? 0, this.#look.marks));
      const { x, y, z } = this.#at(t, i);
      g.position.set(x, y, z);
      return g;
    });
    this.#built[stand] = built;
    if (built.length) this.#scene.add(...built);
  }
  #part(thing: Thing) {
    return this.#parts[thing.stand] as Part;
  }
  /** Where a thing stands. */
  #at(thing: Thing, index: number) {
    return this.#part(thing).places[index] as Part["places"][number];
  }

  // ---- The explorer

  /** The parts of the screen that something lies over, in pixels. The triangles and the explorer stay between them. */
  setInsets(top: number, bottom: number, sides = 0) {
    const f = this.#free;
    if (top === f.top && bottom === f.bottom && sides === f.sides) return;
    this.#free = { top, bottom, sides };
    if (this.#sky) this.#snap();
  }
  get #upright() {
    return this.#size.w < this.#size.h;
  }
  get spot() {
    return this.#spot;
  }
  // ---- The gate to another place

  get #gatePart(): Part | undefined {
    const { gate } = this.#o.scenery;
    return gate && this.#parts[gate.part];
  }
  /** Whether the explorer is at the gate, and not where the question stands. */
  get away(): boolean {
    return !!this.#gate && this.#spot === this.#o.scenery.gate?.part;
  }
  /** Whether the explorer stands in front of the gate, where the action goes in. */
  get atGate(): boolean {
    return this.away && !this.#through && this.#inside(this.#spot) === 0;
  }
  /** On which side of the screen the gate is, when one can't see it from here. */
  get gateSide(): "left" | "right" | null {
    const p = this.#gatePart?.places[0];
    if (!this.#gate || !p || this.away) return null;
    const [x] = this.#project(p.x, 2, p.z);
    const seen = this.#zoom * 1.1;
    return x < seen ? "left" : x > this.#size.w - seen ? "right" : null;
  }
  /** Runs to stand in front of the gate. */
  async toGate(): Promise<void> {
    const door = this.#o.scenery.gate;
    if (!this.#gate || !door) return;
    const { x, z } = this.#circle(door.part, 0);
    await this.#run(x, z);
  }
  /** Runs back to where the question stands. */
  toQuestion(): Promise<void> {
    return this.goToSpot(this.#home);
  }
  /** Runs through the gate. Ends when the explorer can't be seen any more. */
  async goThrough(): Promise<void> {
    const p = this.#gatePart?.places[0];
    if (!this.#gate || !p || this.#through) return;
    this.#o.sound.quiet(false);
    if (!this.atGate) await this.toGate();
    // Who took the stick on the way there went somewhere else.
    if (this.#dead || !this.atGate) return;
    this.#through = true;
    this.#stick.set(0, 0);
    this.#o.sound.play("throw");
    await this.#run(p.x, p.z - 0.9);
    if (!this.#dead) this.#o.onThrough?.();
  }
  /** Stands behind the opening, and comes out of it. */
  #arrive() {
    const door = this.#o.scenery.gate;
    const p = this.#gatePart?.places[0];
    if (!door || !p) return;
    this.#spot = door.part;
    this.#where.set(p.x, 0, p.z - 0.6);
    this.#facing = 0;
    this.#through = true;
    const { x, z } = this.#circle(door.part, 0);
    void this.#run(x, z).then(() => {
      this.#through = false;
    });
  }
  /** The camera turns to the gate when the explorer comes to it, and back to the question on the way there. */
  #roam() {
    const door = this.#o.scenery.gate;
    const view = this.#gatePart?.view;
    if (!this.#gate || !door || !view || this.#spot === "free") return;
    const { x } = this.#where;
    const there = this.away ? x < view.x + LEAVE : x < view.x + COME;
    if (there === this.away) return;
    this.#spot = there ? door.part : this.#home;
    this.#o.onGate?.(there);
  }
  /** Goes to look at another part of the street. The explorer runs there, or is there at once. */
  goToSpot(spot: string, now = false): Promise<void> {
    if (spot !== this.#o.scenery.gate?.part) this.#home = spot;
    // From the gate the camera comes along once the explorer has left it.
    if (!this.away || now) this.#spot = spot;
    const s = this.#parts[spot]?.start;
    if (!s) return Promise.resolve();
    const start = this.#upright ? { x: s.x, z: CLOSE } : s;
    if (now || this.#o.calm) {
      this.#where.set(start.x, 0, start.z);
      this.#facing = Math.PI;
      this.#goal?.done();
      this.#goal = undefined;
      this.#snap();
      return Promise.resolve();
    }
    return this.#run(start.x, start.z);
  }
  /** x to the right, y forward, each from -1 to 1. */
  setStick(x: number, y: number) {
    this.#stick.set(x, y);
    if (this.#stick.lengthSq() > 1) this.#stick.normalize();
    if (this.#stick.lengthSq() > 0.02) {
      this.#goal?.done();
      this.#goal = undefined;
    }
  }
  /** Runs to stand in the circle of a thing. This isn't an answer. */
  approach(index: number) {
    if (!this.#things[index]) return;
    const { x, z } = this.#circle(this.#home, index);
    void this.#run(x, z);
  }
  /**
   * The middle of the circle of a thing. Closer to us everything is farther apart, so this is counted from where the
   * camera looks: on the screen the circle lies right below its thing.
   */
  #circle(spot: string, index: number): { x: number; z: number } {
    const { view, foot, places } = this.#parts[spot] as Part;
    const { x } = places[index] as Part["places"][number];
    const [z, eye] = this.#upright ? [CLOSE, EYE_UP] : [NEAR, EYE];
    return { x: view.x + ((x - view.x) * (eye - z)) / (eye - foot), z };
  }
  /** The thing whose circle the explorer stands in, or -1. Only there the action reaches it. */
  get chosen(): number {
    return this.away ? -1 : this.#inside(this.#spot);
  }
  #inside(spot: string): number {
    const { x, z } = this.#where;
    const to = this.#goal;
    return (this.#parts[spot]?.places ?? []).findIndex((_, i) => {
      const c = this.#circle(spot, i);
      // On the way to somewhere else it doesn't count, or the action would answer with a circle that is only passed.
      return Math.hypot(c.x - x, c.z - z) <= RADIUS && (!to || Math.hypot(c.x - to.x, c.z - to.z) <= RADIUS);
    });
  }
  /** Shows where the circles are. */
  beckon() {
    this.#circles[this.#spot]?.beckon();
  }

  /** Runs up to a thing and lights it up from close, or sends the energy to it from its circle. Ends when it was reached. */
  async answer(index: number, way: Way): Promise<void> {
    const thing = this.#things[index];
    if (!thing) return;
    const { x, y, z } = this.#at(thing, index);
    const target = { points: thing.points, at: new Vector3(x, y, z + 0.22) };
    this.#o.sound.quiet(false);
    if (way === "touch") {
      const { touch } = this.#part(thing);
      await this.#run(x + touch.x, touch.z);
      if (this.#dead) return;
      await this.#who.touch(target);
      // Back to where one sees who answered.
      void this.wait(0.45).then(() => {
        if (!this.#dead && this.#things.includes(thing) && !this.#goal && !this.#stick.lengthSq())
          this.approach(index);
      });
      return;
    }
    // Just came in: a last step to the middle.
    const c = this.#circle(thing.stand, index);
    await this.#run(c.x, c.z, true);
    if (!this.#dead) await this.#who.send(target);
  }
  cheer() {
    this.#who.cheer();
  }
  wait(seconds: number): Promise<void> {
    return new Promise((done) => {
      setTimeout(done, seconds * 1000);
    });
  }
  #run(x: number, z: number, hurry = false): Promise<void> {
    this.#goal?.done();
    return new Promise((done) => {
      this.#goal = { x, z, hurry, done };
    });
  }

  // ---- Where things are on the screen

  /** The corners of a thing, in pixels of the canvas. The camera looks straight at them, so angles stay true. */
  corners(index: number): Point[] | null {
    const t = this.#things[index];
    if (!t) return null;
    const { x, y, z } = this.#at(t, index);
    return t.points.map((p) => this.#project(x + p[0], y + p[1], z + 0.03));
  }
  /** The circle of a thing, around its middle: x, y, and how wide and high it is seen. */
  circle(index: number): [x: number, y: number, w: number, h: number] | null {
    if (!this.#things[index] || !this.#parts[this.#home]) return null;
    const { x, z } = this.#circle(this.#home, index);
    const [left, right, top, bottom] = [
      this.#project(x - RADIUS, 0, z)[0],
      this.#project(x + RADIUS, 0, z)[0],
      this.#project(x, 0, z - RADIUS)[1],
      this.#project(x, 0, z + RADIUS)[1],
    ];
    return [(left + right) / 2, (top + bottom) / 2, right - left, bottom - top];
  }
  #project(x: number, y: number, z: number): Point {
    const v = new Vector3(x, y, z).project(this.#camera);
    return [((v.x + 1) / 2) * this.#size.w, ((1 - v.y) / 2) * this.#size.h];
  }

  // ---- Each frame

  #tick = (now: number) => {
    if (this.#dead) return;
    this.#raf = requestAnimationFrame(this.#tick);
    const dt = clamp((now - (this.#last || now)) / 1000, 0, 0.05);
    this.#last = now;
    this.meter.frame(now);
    this.#walk(dt);
    this.#feel(dt);
    this.#rise(dt);
    this.#proof?.step(dt);
    this.#roam();
    this.#look_(dt);
    this.#gate?.step(dt, this.atGate || this.#through, this.#eye, this.#o.calm);
    for (const [i, s] of this.#signs) this.#hang(i, s);
    this.#gl.render(this.#scene, this.#camera);
    this.onFrame?.();
    if (!this.#o.adapt) return;
    if (struggles(this.meter.times)) this.#lighten();
    else if (this.meter.times.length > 2000) this.meter.times.splice(0, 1000);
  };
  #lighten() {
    this.meter.reset();
    const max = this.#gl.getPixelRatio();
    if (max > 1.3) {
      this.#gl.setPixelRatio(Math.max(1, max * 0.8));
      this.#draw();
      return;
    }
    if (this.#level === 0) {
      this.#o.adapt = false;
      this.#gl.setPixelRatio(1);
      this.#draw();
      return;
    }
    const level = (this.#level - 1) as Level;
    saveLevel(level);
    void this.setLevel(level);
  }

  #walk(dt: number) {
    const want = new Vector2(this.#stick.x, -this.#stick.y).multiplyScalar(RUN);
    // Up on the stick is up on the screen: from a circle one gets straight to the thing above it.
    if (this.#spot !== "free")
      want.x -= ((this.#where.x - this.#eye.x) * want.y) / (this.#eye.z - this.#where.z);
    const v = this.#speed;
    if (this.#goal) {
      const dx = this.#goal.x - this.#where.x;
      const dz = this.#goal.z - this.#where.z;
      const far = Math.hypot(dx, dz);
      if (far < Math.max(0.06, v.length() * dt)) {
        this.#where.set(this.#goal.x, 0, this.#goal.z);
        v.set(0, 0);
        const { done } = this.#goal;
        this.#goal = undefined;
        done();
      } else {
        const quick = Math.min(
          far > 9 || this.#goal.hurry ? RUN * 1.9 : RUN * 1.15,
          Math.sqrt(2 * BRAKE * far),
        );
        want.set(dx / far, dz / far).multiplyScalar(quick);
      }
    }
    // Speed comes and goes in a moment, and not at once, so the feet can follow it.
    const more = want.sub(v);
    const most = (more.dot(v) < 0 ? BRAKE : PUSH) * dt;
    v.add(more.clampLength(0, most));
    const { walk } = this.#o.scenery;
    const from = this.#where.clone();
    const x = clamp(from.x + v.x * dt, walk.x0, walk.x1);
    let z = clamp(
      from.z + v.y * dt,
      this.#through ? walk.z0 - 2 : walk.z0,
      this.#upright ? CLOSE + 1 : walk.z1,
    );
    if (this.#stick.lengthSq() > 0)
      for (const part of Object.values(this.#parts)) {
        const { places, solid } = part;
        if (part === this.#gatePart && !this.#gate) continue;
        if (solid && z < solid.z && places.some((p) => Math.abs(x - p.x) < solid.half)) z = solid.z;
      }
    this.#where.set(x, 0, z);
    // How fast it really went: a wall in the way stops the legs too.
    const speed = dt > 0 ? Math.min(v.length(), Math.hypot(x - from.x, z - from.z) / dt) : 0;
    if (speed > 0.3) this.#facing = Math.atan2(v.x, v.y);
    else if (this.#who.wants !== null) this.#facing = this.#who.wants;
    const before = this.#turned;
    this.#turned += angle(this.#facing - this.#turned) * (1 - Math.exp(-dt * (speed > 0.3 ? 11 : 8)));
    this.#who.move(
      dt,
      {
        x,
        // Up on the pavement, one low step, and another one into the gate.
        y:
          clamp((-1.55 - z) / 0.25, 0, 1) * 0.12 +
          (this.#through ? clamp((-4.3 - z) / 0.25, 0, 1) * 0.16 : 0),
        z,
        facing: this.#turned,
        speed,
        turn: dt > 0 ? (this.#turned - before) / dt : 0,
      },
      {
        upright: this.#upright,
      },
    );
  }
  #turned = Math.PI;
  /** What the explorer stands in, and what it is pushed against. */
  #feel(dt: number) {
    for (const [stand, circles] of Object.entries(this.#circles))
      circles.step(dt, this.#inside(stand), this.#o.calm);
    const inside = this.chosen;
    if (this.away) this.#push(dt);
    if (inside !== this.#in && inside >= 0 && this.#marks[inside] !== "wrong") {
      this.#o.sound.play("tap");
      this.#o.onEnter?.(inside);
    }
    this.#in = inside;
    const { x, z } = this.#where;
    const part = this.#parts[this.#spot];
    const { walk } = this.#o.scenery;
    const at =
      part && !this.away && this.#stick.y > 0.3 && z < (part.solid?.z ?? walk.z0) + 0.05
        ? part.places.findIndex((p) => Math.abs(x - p.x) < (part.solid?.half ?? p.width / 2) + BESIDE)
        : -1;
    const before = this.#pushed;
    this.#pushed = at < 0 ? 0 : before + dt;
    if (before < PUSHED && this.#pushed >= PUSHED) this.#o.onTouch?.(at);
  }

  /** At the gate one can also simply walk in, without the action. */
  #push(dt: number) {
    const door = this.#o.scenery.gate;
    const part = this.#gatePart;
    const { x, z } = this.#where;
    const in_ =
      !!door &&
      !!part &&
      !this.#through &&
      this.#stick.y > 0.3 &&
      z < (part.solid?.z ?? 0) + 0.05 &&
      Math.abs(x - part.view.x) < door.open;
    this.#entering = in_ ? this.#entering + dt : 0;
    if (this.#entering > PUSHED) void this.goThrough();
  }
  #entering = 0;

  /** New triangles come up from their place, and stand still at their true shape after a third of a second. */
  #rise(dt: number) {
    const stand = this.#things[0]?.stand;
    if (this.#pop >= 1 || !stand) return;
    this.#pop = Math.min(1, this.#pop + dt / 0.35);
    const k = 1 - (1 - this.#pop) ** 3;
    for (const g of this.#built[stand] ?? []) g.scale.set(1, Math.max(0.01, k), 1);
  }

  /** The camera is always turned straight at the wall when there is a question, and only slides with the explorer. */
  #look_(dt: number) {
    const to = this.#aim();
    // The last centimetre at once: the numbers over the street come to rest, and don't creep.
    const k = this.#eye.distanceTo(to.eye) < 0.01 ? 1 : 1 - Math.exp(-dt * 3.2);
    this.#eye.lerp(to.eye, k);
    this.#yaw += (to.yaw - this.#yaw) * k * 0.6;
    this.#zoom += (to.zoom - this.#zoom) * k;
    this.#level0 += (to.level - this.#level0) * k;
    this.#put();
  }
  #aim() {
    const a = this.#size.w / this.#size.h;
    const upright = a < 1;
    const eye = new Vector3();
    const s = this.#parts[this.#spot]?.view;
    if (!s) {
      eye.set(this.#where.x, upright ? 3.6 : 3, this.#where.z + (upright ? 10.5 : 8.6));
      const yaw = this.#o.calm ? 0 : clamp(-this.#stick.x * 0.3, -0.3, 0.3);
      return {
        eye,
        yaw,
        zoom: (this.#size.h / (upright ? 2.6 : 2)) * (1 / (eye.z + PLANE) / 0.36),
        level: this.#size.h * 0.42,
      };
    }
    const far = this.#goal && Math.abs(this.#goal.x - this.#where.x) > 9;
    // Whoever walks out of the picture takes it along.
    const off = this.#where.x - s.x;
    const out = this.#gate && !far ? Math.sign(off) * Math.max(0, Math.abs(off) - s.half + 0.6) : 0;
    const slide = this.#o.calm || far ? 0 : (this.#where.x - s.x) * (this.#free.sides ? 0.04 : 0.1);
    eye.set(
      (far ? this.#where.x : s.x + out) + slide,
      upright ? 4.4 : 3.2,
      upright ? EYE_UP : EYE + clamp((this.#where.z - 1.4) * 0.12, -0.8, 0.6),
    );
    // As big as fits: three triangles across, and from their tops down to the feet of the explorer.
    const { w, h } = this.#size;
    const { top, bottom, sides } = this.#free;
    const near = (eye.z + PLANE) / (eye.z - (upright ? 3.6 : 1.7));
    const tall = s.high - eye.y + eye.y * near;
    const zoom = Math.min((w - 2 * sides) / (2 * s.half), (h - top - bottom) / tall);
    const spare = Math.max(0, h - top - bottom - tall * zoom);
    return { eye, yaw: 0, zoom, level: top + (s.high - eye.y) * zoom + spare * 0.45 };
  }
  #snap() {
    this.#turned = this.#facing;
    const to = this.#aim();
    this.#eye.copy(to.eye);
    this.#yaw = to.yaw;
    this.#zoom = to.zoom;
    this.#level0 = to.level;
    this.#put();
  }
  #put() {
    const c = this.#camera;
    const a = this.#size.w / this.#size.h;
    c.fov = (Math.atan(this.#size.h / 2 / this.#zoom / (this.#eye.z + PLANE)) * 360) / Math.PI;
    c.aspect = a;
    c.updateProjectionMatrix();
    // The picture is slid down, and the camera isn't tilted: tilting would bend the angles.
    c.projectionMatrix.elements[9] = (2 * this.#level0) / this.#size.h - 1;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    c.position.copy(this.#eye);
    c.rotation.set(0, this.#yaw, 0);
    c.updateMatrixWorld();
    this.#sky.position.copy(this.#eye);
    // A little bigger around the eye: the same place on the screen, only farther.
    for (const m of this.#behind) {
      m.position.copy(m.userData.from as Vector3).lerp(this.#eye, 1 - FARTHER);
      m.updateMatrix();
    }
  }

  // ---- Pictures and models

  #geometry(name: string) {
    const p = this.#blob[`${name}P`] as Int16Array;
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(p, 4));
    return g;
  }
  #place(m: Mesh, name: string) {
    const how = this.#blob[name] as { scale: number; move: [number, number, number] };
    m.position.set(...how.move);
    m.scale.setScalar(how.scale);
    m.frustumCulled = false;
    m.updateMatrix();
    m.matrixAutoUpdate = false;
  }
  #texture(url: string, max: number, count?: (n: number) => void): Promise<Texture> {
    const key = `${url} ${max}`;
    const old = this.#textures.get(key);
    if (old) return old;
    const made = (async () => {
      const blob = new Blob([await bytes(url, count, this.#bin.signal)], { type: "image/webp" });
      let image = await createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "none" });
      const big = Math.max(image.width, image.height);
      if (big > max) {
        const k = max / big;
        const less = await createImageBitmap(image, {
          resizeWidth: Math.round(image.width * k),
          resizeHeight: Math.round(image.height * k),
          resizeQuality: "medium",
        });
        image.close();
        image = less;
      }
      const t = new Texture(image);
      t.flipY = false;
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 4;
      t.needsUpdate = true;
      // The picture is on the graphics chip after this, and doesn't need a second place in memory.
      t.onUpdate = () => image.close();
      return t;
    })();
    made.catch(() => this.#textures.delete(key));
    this.#textures.set(key, made);
    return made;
  }
  /** Brings the maps this look and level need, and lets go of the ones they don't. */
  async #paint(count?: (n: number) => void) {
    const q = qualities[this.#level];
    const f = this.#look.maps;
    const want: [string, number][] = [
      [f.near, q.map],
      [f.ground, q.map],
      [f.decal, q.map],
      ...(q.far ? ([[f.far, 2048]] as [string, number][]) : []),
      ...(q.far && !f.sky ? [] : ([[q.far ? (f.sky as string) : f.skyFar, 4096]] as [string, number][])),
    ];
    await Promise.all(want.map(([url, max]) => this.#texture(url, max, count)));
    const keep = new Set(
      [...want, [f.gate, 2048], [gateFiles.shadow, 512]].map(([url, max]) => `${url} ${max}`),
    );
    for (const [key, t] of this.#textures)
      if (!keep.has(key)) {
        this.#textures.delete(key);
        void t.then((old) => old.dispose());
      }
  }
  async #dress() {
    const q = qualities[this.#level];
    const f = this.#look.maps;
    const [near, ground, decal, far, sky] = await Promise.all([
      this.#texture(f.near, q.map),
      this.#texture(f.ground, q.map),
      this.#texture(f.decal, q.map),
      q.far ? this.#texture(f.far, 2048) : null,
      q.far && !f.sky ? null : this.#texture(q.far ? (f.sky as string) : f.skyFar, 4096),
    ]);
    if (this.#dead || !this.#who) return;
    for (const [name, map] of Object.entries({ near, ground, decal, far }) as [MapName, Texture | null][]) {
      const m = this.#meshes[name];
      m.visible = !!map;
      if (!!m.material.map !== !!map) m.material.needsUpdate = true;
      m.material.map = map;
    }
    this.#court?.dress(ground);
    this.#sky.visible = !!sky;
    if (!!this.#sky.material.map !== !!sky) this.#sky.material.needsUpdate = true;
    this.#sky.material.map = sky;
    this.#grow(q.leaves, q.leafSize, this.#look.trees === "inked");
  }
  /** Fewer leaves, each a little bigger, so that a tree keeps its shape. */
  #grow(share: number, size: number, inked: boolean) {
    const p = this.#blob.leafP as Int16Array;
    const c = this.#blob.leafC as Uint8Array;
    const n = Math.floor((c.length / 4) * share);
    const xyz = new Int16Array(n * 16);
    const rgb = new Uint8Array(n * 16);
    const index = new Uint32Array(n * 6);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        let mid = 0;
        for (let v = 0; v < 4; v++) mid += (p[i * 16 + v * 4 + k] as number) / 4;
        for (let v = 0; v < 4; v++)
          xyz[i * 16 + v * 4 + k] = clamp(
            mid + ((p[i * 16 + v * 4 + k] as number) - mid) * size,
            -32767,
            32767,
          );
      }
      const ink = inked && (i * 7919) % 100 < 5 ? 40 : 255;
      for (let v = 0; v < 4; v++)
        for (let k = 0; k < 4; k++)
          rgb[i * 16 + v * 4 + k] = k === 3 ? 255 : inked ? ink : (c[i * 4 + k] as number);
      index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    }
    for (const old of [...this.#leaves, ...this.#behind]) this.#scene.remove(old);
    this.#leaves[0]?.geometry.dispose();
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(xyz, 4));
    g.setAttribute("color", new BufferAttribute(rgb, 4, true));
    g.setIndex(new BufferAttribute(index, 1));
    const leaves = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
    this.#place(leaves, "leaf");
    this.#leaves = [leaves];
    this.#behind = [];
    if (inked) {
      const black = new MeshBasicMaterial({ color: 0x111111, side: DoubleSide });
      for (const [name, geometry, moves] of [
        [
          "leaf",
          g,
          [
            [-0.05, -0.05],
            [0.05, 0.05],
          ],
        ],
        [
          "bark",
          this.#bark.geometry,
          [
            [-0.035, 0],
            [0.035, 0],
          ],
        ],
      ] as [string, BufferGeometry, [number, number][]][])
        for (const [x, y] of moves) {
          const m = new Mesh(geometry, black);
          this.#place(m, name);
          m.userData.from = m.position.clone().add(new Vector3(x, y, 0));
          m.scale.multiplyScalar(FARTHER);
          this.#behind.push(m);
        }
    }
    this.#scene.add(...this.#leaves, ...this.#behind);
  }
  #fit() {
    const w = this.#canvas.clientWidth;
    const h = this.#canvas.clientHeight;
    if (!w || !h) return;
    const turned = w < h !== this.#upright;
    this.#size = { w, h };
    for (const [stand, circles] of Object.entries(this.#circles))
      this.#parts[stand]?.places.forEach((_, i) => {
        const { x, z } = this.#circle(stand, i);
        circles.place(i, x, z);
      });
    this.#gl.setPixelRatio(Math.min(devicePixelRatio, qualities[this.#level].pixels));
    this.#gl.setSize(w, h, false);
    if (!this.#sky) return;
    // The phone was turned: there is another place to stand.
    if (turned && this.#spot !== "free" && !this.away) void this.goToSpot(this.#spot, true);
    this.#snap();
    this.#draw();
  }
  /** A new size empties the picture, so it is drawn again at once: waiting for the next frame would flash. */
  #draw() {
    this.#gl.render(this.#scene, this.#camera);
  }

  // ---- Touch, and leaving

  #down?: { x: number; y: number; t: number };
  #press = (e: PointerEvent) => {
    this.#o.sound.wake();
    this.#down = { x: e.offsetX, y: e.offsetY, t: e.timeStamp };
  };
  /** A press on a triangle picks it, and a press on the ground sends the explorer there. */
  #release = (e: PointerEvent) => {
    const d = this.#down;
    this.#down = undefined;
    if (!d || !this.#who || Math.hypot(e.offsetX - d.x, e.offsetY - d.y) > 14 || e.timeStamp - d.t > 600)
      return;
    for (let i = 0; i < this.#things.length; i++) {
      const c = this.corners(i);
      if (!c || !this.#parts[this.#spot] || this.away) continue;
      const { x } = this.#at(this.#things[i] as Thing, i);
      const [, foot] = this.#project(x, 0, this.#part(this.#things[i] as Thing).foot);
      const xs = c.map((p) => p[0]);
      const top = Math.min(...c.map((p) => p[1]));
      if (
        e.offsetX > Math.min(...xs) - 12 &&
        e.offsetX < Math.max(...xs) + 12 &&
        e.offsetY > top - 14 &&
        e.offsetY < foot
      )
        return this.#o.onPick?.(i);
    }
    const ray = new Raycaster();
    ray.setFromCamera(
      new Vector2((e.offsetX / this.#size.w) * 2 - 1, 1 - (e.offsetY / this.#size.h) * 2),
      this.#camera,
    );
    // The gate itself: up to it, and from its circle also in.
    if (this.#gate && ray.intersectObject(this.#gate.group).some((h) => h.point.y > 0.4)) {
      void (this.atGate ? this.goThrough() : this.toGate());
      return;
    }
    const at = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3());
    const { walk } = this.#o.scenery;
    if (at) void this.#run(clamp(at.x, walk.x0, walk.x1), clamp(at.z, walk.z0, walk.z1));
  };
  #hide = () => {
    this.meter.rest();
    this.#last = 0;
    if (document.hidden) this.#o.sound.sleep();
    else this.#o.sound.wake();
  };
  #lost = (e: Event) => {
    e.preventDefault();
    if (this.#dead) return;
    this.dispose();
    this.#o.onLost?.();
  };
  dispose() {
    if (this.#dead) return;
    this.#dead = true;
    this.#bin.abort();
    cancelAnimationFrame(this.#raf);
    this.#resize.disconnect();
    document.removeEventListener("visibilitychange", this.#hide);
    this.#canvas.removeEventListener("webglcontextlost", this.#lost);
    this.#canvas.removeEventListener("pointerdown", this.#press);
    this.#canvas.removeEventListener("pointerup", this.#release);
    this.#goal?.done();
    for (const t of this.#textures.values()) t.then((x) => x.dispose()).catch(() => {});
    this.#who?.dispose();
    for (const c of Object.values(this.#circles)) c.dispose();
    for (const g of Object.values(this.#built).flat()) disposeGroup(g);
    this.#court?.dispose();
    this.prove(null);
    for (const s of this.#signs.values()) s.dispose();
    this.#scene.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.#gl.dispose();
  }
}

const gateFiles = {
  model: new URL("../../assets/gate.bin", import.meta.url).href,
  shadow: new URL("../../assets/gate-shadow.webp", import.meta.url).href,
};
/** How near to the gate the camera turns to it, and how far away it turns back. */
const COME = 2.6;
const LEAVE = 4.2;

/** Gives the ground the small stones that its map is too coarse for. */
function rough(material: MeshBasicMaterial) {
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vStone;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvStone = (modelMatrix * vec4(position, 1.0)).xz;",
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec2 vStone;\n${grain}`)
      .replace(
        "#include <map_fragment>",
        "#include <map_fragment>\ndiffuseColor.rgb *= grain(vec2(vStone.x, -vStone.y));",
      );
  };
}

function disposeGroup(g: Group) {
  g.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat()) m.dispose();
  });
}
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The part of the sky that model/street.py drew: 200 degrees around, from 8 below to 60 above. */
function dome() {
  const across = 40;
  const up = 14;
  const xyz: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= up; j++)
    for (let i = 0; i <= across; i++) {
      const lon = ((-100 + (200 * i) / across) * Math.PI) / 180;
      const lat = ((-8 + (68 * j) / up) * Math.PI) / 180;
      xyz.push(
        Math.sin(lon) * Math.cos(lat) * 600,
        Math.sin(lat) * 600,
        -Math.cos(lon) * Math.cos(lat) * 600,
      );
      uv.push(i / across, j / up);
      if (i < across && j < up) {
        const k = j * (across + 1) + i;
        index.push(k, k + 1, k + across + 2, k, k + across + 2, k + across + 1);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}
export function has3D(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
