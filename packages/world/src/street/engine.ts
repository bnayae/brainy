import {
  Color,
  Fog,
  Group,
  Mesh,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { build } from "../ahead";
import { characterById, type Player, summon } from "../characters";
import { learn } from "../characters/learn";
import { Warm } from "../characters/warm";
import { pacer } from "../pace";
import { REACH } from "../town/crossings";
import { AFTER, Circles, RADIUS } from "./circles";
import { gateFiles } from "./files";
import { type Fine, fineOf } from "./fine";
import { Gate } from "./gate";
import { bytes, unpack } from "./load";
import { lookOf } from "./looks";
import type { Mark, StreetLook } from "./looks/look";
import { cornerMark, Proof, Sign } from "./marks";
import { Meter } from "./meter";
import { Pictures, type Place } from "./place/place";
import { type Level, qualities, savedLevel, saveLevel } from "./quality";
import type { Corner, Part, Point, Scenery, Thing } from "./scenery";
import type { Sound } from "./sound";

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
/** How high the pavement is. */
const STEP = 0.12;
/** An arm reaches a little past the edge of a thing, in metres. */
const BESIDE = 0.3;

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
  #place: Place;
  #pictures: Pictures;
  #spare?: Group;
  /** Everything has come, and the street is there. */
  #ready = false;
  #who!: Player;
  readonly #warm = new Warm();
  /** Answers on their way, so nobody is changed now. */
  #answers = 0;
  #gate?: Gate;
  /** Going through the gate, and coming out of it. */
  #through = false;
  #look: StreetLook;
  #parts: Scenery["parts"];
  #level: Level;
  readonly #fine: Fine;
  /** What stands in both parts of the street, and the three that are asked about now. */
  #all: Record<string, readonly Thing[]> = {};
  #things: Thing[] = [];
  #built: Record<string, Group[]> = {};
  #pop = 1;
  #circles: Record<string, Circles> = {};
  /** There is nothing to choose now, so the circles of the question are away. */
  #settled = false;
  /** The circle that the explorer stood in a moment ago. */
  #in = -1;
  /** The last one, and how long ago it was, in seconds. */
  #left = { index: -1, since: 0 };
  /** How long the explorer has been pushing against a thing. */
  #pushed = 0;
  #marks: Mark[] = [null, null, null];
  /** The corner of a square, laid on the marked corner of one thing. */
  #proof?: Proof;
  #signs = new Map<number, Sign>();
  /** What the circles stand for, below each of them. */
  #floor = new Map<number, Sign>();
  /** One of the things is looked at from closer, or none. */
  #about: number | null = null;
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
    this.#place = this.#look.place(this.#bin.signal);
    this.#pictures = new Pictures(this.#bin.signal);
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
    this.#fine = fineOf(canvas, this.#gl.getContext(), {
      level: this.#level,
      adapt: options.adapt,
      // Fewer leaves and smaller shadows, before the picture gets coarser.
      spare: () => {
        if (!this.#level) return false;
        const level = (this.#level - 1) as Level;
        saveLevel(level);
        void this.setLevel(level);
        return true;
      },
    });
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
    const built = build();
    try {
      await this.#load();
    } finally {
      built();
    }
  }
  async #load() {
    const place = this.#place;
    const all = place.size + 1_000_000 + (this.#o.gate ? 270_000 : 0);
    let have = 0;
    const count = (n: number) => {
      have += n;
      this.#o.onProgress?.(Math.min(0.97, have / all));
    };
    const { signal } = this.#bin;
    const { id } = characterById(this.#o.character);
    const [who, gate, gateMap, gateShadow] = await Promise.all([
      this.#summon(id, count),
      this.#o.gate ? bytes(gateFiles.model, count, signal) : null,
      this.#o.gate ? this.#pictures.get(this.#look.gateMap, 2048, count) : null,
      this.#o.gate ? this.#pictures.get(gateFiles.shadow, 512, count) : null,
      place.load(count).then(() => place.dress(qualities[this.#level])),
    ]);
    if (this.#dead) return who.dispose();
    this.#scene.add(place.group);
    this.#scene.background = new Color(place.air.color);
    this.#scene.fog = new Fog(place.air.color, 70, place.air.far);

    const door = this.#gatePart;
    if (gate && gateMap && gateShadow && door) {
      this.#gate = new Gate(unpack(gate), this.#look.gate);
      this.#gate.dress(gateMap, gateShadow);
      const { x, y, z } = door.places[0] as Part["places"][number];
      this.#gate.group.position.set(x, y, z);
      this.#scene.add(this.#gate.group);
      if (this.#o.arrive) this.#arrive();
    }

    for (const [stand, part] of Object.entries(this.#parts)) {
      if (part === this.#gatePart && !this.#gate) continue;
      const paint = this.#look.circles;
      const fill = paint.parts?.[stand] ?? paint.fill;
      const circles = new Circles({ ...paint, fill }, who.color, part.places.length);
      this.#circles[stand] = circles;
      this.#scene.add(circles.group);
    }
    this.#become(who);
    for (const stand of Object.keys(this.#parts)) this.#rebuild(stand);
    place.open(this.#gl, Object.values(this.#built).flat());
    this.#fit();
    this.#snap();
    // Every program of the graphics chip is built now, also of what is hidden, such as the light of a power. Built when
    // it is first seen, each one would stop the game for a moment.
    this.#spare = this.#spares();
    await this.#gl.compileAsync(this.#scene, this.#camera);
    await this.#gl.compileAsync(this.#spare, this.#camera, this.#scene);
    if (this.#dead) return;
    this.#ready = true;
    this.#snap();
    // The first picture takes the longest, so it is drawn before anyone is told that the street is there.
    this.#tick(performance.now());
    this.#o.onProgress?.(1);
    void this.#learn(who);
    // Someone else was chosen while this one was on the way.
    if (characterById(this.#o.character).id !== id) void this.wear(this.#o.character);
  }

  /**
   * One of everything that a mark turns a thing into. It is never drawn. As long as it is here its programs stay on the
   * graphics chip, and a new roof doesn't wait for them.
   */
  #spares() {
    const spare = new Group();
    for (const [stand, things] of Object.entries(this.#all)) {
      const build = this.#look.models[stand];
      const [thing] = things;
      if (!build || !thing) continue;
      for (const mark of [null, "right", "wrong"] as const) {
        const g = build(thing.points, 0, mark, this.#place.cover);
        g.add(cornerMark(CORNER, 0, this.#look.marks));
        spare.add(g);
      }
    }
    // The square that is laid on a corner after an answer.
    spare.add(new Proof(SQUARE, CORNER, 0, this.#look.marks, true).group);
    return spare;
  }

  // ---- Who plays

  #summon(id: string | undefined, onBytes?: (n: number) => void) {
    const { people } = this.#look;
    return summon(characterById(id), people, () => this.#o.calm, this.#bin.signal, onBytes);
  }
  /** Its other powers come after a while (characters/learn.ts). */
  #learn(who: Player) {
    return learn(who, {
      gl: this.#gl,
      scene: this.#scene,
      camera: this.#camera,
      warm: this.#warm,
      mixer: () => this.#o.sound.mixer,
      gone: () => this.#dead || this.#who !== who,
      busy: () => this.#answers > 0,
    });
  }
  /** Which power whoever plays uses next. */
  get next() {
    return this.#who?.next;
  }
  /** Which powers can be chosen now. */
  get powers() {
    return this.#who?.powers;
  }
  /** From here on this one plays, with its own light. */
  #become(who: Player) {
    const old = this.#who as Player | undefined;
    this.#who = who;
    who.onSound = (name) => this.#o.sound.play(name);
    for (const circles of Object.values(this.#circles)) circles.paint(who.color);
    this.#scene.add(who.group);
    old?.group.removeFromParent();
    old?.dispose();
  }
  /**
   * Another character plays, in the same place and with the same question. The one before stays until the new one is
   * here and until an answer that is on its way has landed.
   */
  async wear(id?: string): Promise<void> {
    this.#o.character = id;
    if (!this.#ready || this.#dead) return;
    try {
      const who = await this.#summon(id);
      // What it looks like is got ready now, so that nothing stops when it comes.
      await this.#gl.compileAsync(who.group, this.#camera, this.#scene);
      while (this.#answers && !this.#dead) await this.wait(0.1);
      // Meanwhile somebody else was chosen, or one went away.
      if (this.#dead || this.#o.character !== id) return who.dispose();
      this.#become(who);
      void this.#learn(who);
      who.glad();
    } catch (e) {
      if (!this.#dead) console.warn("This character can't come:", e);
    }
  }

  // ---- What stands in the street

  async setLevel(level: Level) {
    this.#level = level;
    await this.#place.dress(qualities[level]);
    if (this.#dead) return;
    this.#place.open(this.#gl, Object.values(this.#built).flat());
    this.#fit();
    this.#o.onLevel?.(level);
  }
  setAdapt(adapt: boolean) {
    this.#fine.adapt = adapt;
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
      this.#circles[stand]?.show(i, true);
    });
    this.#settled = false;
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
  /** What is explained is seen landing, so it waits until one looks there, and then takes its time. */
  #lands(dt: number) {
    const p = this.#proof;
    if (!p) return;
    const told = this.#about !== null && !this.#o.calm;
    if (told && !p.started && Math.abs(this.#eye.x - this.#aim().eye.x) > 1) {
      p.group.visible = false;
      return;
    }
    p.group.visible = true;
    p.step(told ? dt * 0.6 : dt);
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
  /**
   * Words on the ground, one below each circle: then the circles are what one chooses from. Where there are none the
   * circle is away. Null: they stand in front of the things again.
   */
  floor(words: readonly (string | null)[] | null, next = -1) {
    for (const s of this.#floor.values()) {
      this.#scene.remove(s.mesh);
      s.dispose();
    }
    this.#floor.clear();
    this.#hidden = words?.map((w) => !w) ?? [];
    const circles = this.#circles[this.#things[0]?.stand ?? ""];
    if (circles) circles.next = words ? next : -1;
    words?.forEach((text, i) => {
      if (!text) return;
      const s = new Sign(text, this.#look.marks);
      // It lies in front of the pavement, and nobody can stand on it.
      s.mesh.material.depthTest = false;
      this.#floor.set(i, s);
      this.#scene.add(s.mesh);
      this.#lay(i, s);
    });
  }
  #hidden: boolean[] = [];
  #lay(index: number, sign: Sign) {
    const { x, z } = this.#circle(this.#home, index);
    const front = z + RADIUS;
    sign.hang(x, -0.06, front, (this.#zoom * (this.#eye.z + PLANE)) / Math.max(1, this.#eye.z - front));
  }
  /**
   * This one is explained: whoever plays runs to stand right below it, and upright one looks at it from closer. Null
   * when nothing is. It ends when the explorer has come there, or went somewhere else.
   */
  explain(index: number | null): Promise<void> {
    this.#about = index;
    const place = index === null ? undefined : this.#parts[this.#home]?.places[index];
    if (index === null || !place) return Promise.resolve();
    const { x, z } = this.#circle(this.#home, index);
    // Right below it is where the camera looks, and that is another place once it is closer.
    return this.#run(this.#upright ? place.x : x, z);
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
      const g = build(t.points, i, now ? (this.#marks[i] ?? null) : null, this.#place.cover);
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
    if (this.#ready) this.#snap();
  }
  get #upright() {
    return this.#size.w < this.#size.h;
  }
  /** What the camera shows of a part. On a phone held upright it comes as close as the three things let it. */
  #view(spot: string): Part["view"] | undefined {
    const view = this.#parts[spot]?.view;
    return view && this.#upright ? { ...view, ...view.upright } : view;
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
  /** Whether the explorer is close to the gate, so that its door leads in: anywhere before it, as at every crossing. */
  get atGate(): boolean {
    const door = this.#o.scenery.gate;
    if (!door || !this.away || this.#through) return false;
    const { x, z } = this.#circle(door.part, 0);
    return Math.abs(this.#where.x - x) < door.open + REACH && this.#where.z < z + REACH;
  }
  /** On which side of the screen the gate is, when one can't see it from here. */
  get gateSide(): "left" | "right" | null {
    const p = this.#gatePart?.places[0];
    if (!this.#gate || !p || this.away) return null;
    const [x] = this.#project(p.x, 2, p.z);
    const seen = this.#zoom * 1.1;
    return x < seen ? "left" : x > this.#size.w - seen ? "right" : null;
  }
  /**
   * The explorer walked away from the question, and it isn't before them any more: on which side it lies, and the other part
   * where they are now. Null: they are at it, or on the way that was asked for.
   */
  get strays(): { side: "left" | "right"; at: string | null } | null {
    const view = this.#view(this.#home);
    if (!view || this.away || this.#through || this.#goal || this.#spot === "free") return null;
    const { x } = this.#where;
    const off = x - view.x;
    if (Math.abs(off) < view.half + STRAYS) return null;
    const at = Object.entries(this.#parts).find(
      ([stand, part]) =>
        stand !== this.#home && part !== this.#gatePart && Math.abs(x - part.view.x) < part.view.half,
    );
    return { side: off > 0 ? "left" : "right", at: at?.[0] ?? null };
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
    // From the side one comes to its middle first, and not into its post.
    if (!this.atGate || Math.abs(this.#where.x - p.x) > (this.#o.scenery.gate?.open ?? 0))
      await this.toGate();
    // Who took the stick on the way there went somewhere else.
    if (this.#dead || !this.atGate || Math.abs(this.#where.x - p.x) > 1.2) return;
    this.#through = true;
    this.#stick.set(0, 0);
    this.#o.sound.play("enter");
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
    const { foot, places } = this.#parts[spot] as Part;
    const view = this.#view(spot) as Part["view"];
    const { x } = places[index] as Part["places"][number];
    const [z, eye] = this.#upright ? [CLOSE, EYE_UP] : [NEAR, EYE];
    return { x: view.x + ((x - view.x) * (eye - z)) / (eye - foot), z };
  }
  /** The thing whose circle the explorer stands in, or -1. Only there the action reaches it. */
  get chosen(): number {
    const i = this.away || this.#settled ? -1 : this.#inside(this.#spot);
    return this.#hidden[i] ? -1 : i;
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
  /**
   * The one that a press of the action answers with: also when the explorer ran out of its circle just now, because a hand is
   * slower than the feet. On the way to somewhere else it is over.
   */
  get within(): number {
    const { chosen } = this;
    if (chosen >= 0 || this.away || this.#settled || this.#goal || this.#left.since > AFTER) return chosen;
    return this.#left.index;
  }
  /** Something was found, and there is nothing to choose until the next question: its circles fade away. */
  settle(settled: boolean) {
    this.#settled = settled;
    const { stand } = this.#things[0] ?? {};
    if (stand)
      this.#things.forEach((_, i) => {
        this.#circles[stand]?.show(i, !settled && !this.#hidden[i]);
      });
  }
  /** Shows where the circles are. */
  beckon() {
    this.#circles[this.#spot]?.beckon();
  }

  /** Runs up to a thing and lights it up from close, or sends the energy to it from its circle. Ends when it was reached. */
  async answer(index: number, way: Way): Promise<void> {
    this.#answers++;
    try {
      await this.#answer(index, way);
    } finally {
      this.#answers--;
    }
  }
  async #answer(index: number, way: Way): Promise<void> {
    const thing = this.#things[index];
    if (!thing) return;
    const { x, y, z } = this.#at(thing, index);
    const target = { points: thing.points, at: new Vector3(x, y, z + 0.22), floor: STEP };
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
  /** Stands still, silent and without drawing, as long as something covers all of it, such as the map. */
  rest(on: boolean) {
    if (this.#rests === on) return;
    this.#rests = on;
    if (on) this.setStick(0, 0);
    if (!this.#raf || this.#dead) return;
    cancelAnimationFrame(this.#raf);
    this.meter.rest();
    this.#fine.rest();
    this.#last = 0;
    if (!on) this.#raf = requestAnimationFrame(this.#tick);
  }
  #rests = false;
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

  #steps = pacer();
  #tick = (now: number) => {
    if (this.#dead) return;
    this.#raf = requestAnimationFrame(this.#tick);
    const gone = (now - (this.#last || now)) / 1000;
    this.#last = now;
    this.meter.frame(now);
    this.#steps(gone, (dt) => {
      if (!this.#dead) this.#step(dt);
    });
    if (this.#dead) return;
    for (const [i, s] of this.#signs) this.#hang(i, s);
    for (const [i, s] of this.#floor) this.#lay(i, s);
    if (!this.#answers && this.#speed.lengthSq() < 0.01) this.#warm.step(this.#gl, this.#camera);
    this.#gl.render(this.#scene, this.#camera);
    this.onFrame?.();
    if (this.#fine.frame(now)) {
      this.#gl.setPixelRatio(this.#fine.pixels);
      this.#draw();
    }
    if (this.#fine.adapts && this.meter.times.length > 2000) this.meter.times.splice(0, 1000);
  };
  #step(dt: number) {
    this.#walk(dt);
    this.#feel(dt);
    this.#rise(dt);
    this.#lands(dt);
    this.#place.step(dt, this.#o.calm);
    this.#roam();
    this.#look_(dt);
    this.#gate?.step(dt, this.atGate || this.#through, this.#eye, this.#o.calm);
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
          clamp((-1.55 - z) / 0.25, 0, 1) * STEP +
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
    // The light before the gate is there for whoever is close to it.
    for (const [stand, circles] of Object.entries(this.#circles)) {
      const gate = stand === this.#o.scenery.gate?.part && this.atGate;
      circles.step(dt, gate ? 0 : this.#inside(stand), this.#o.calm);
    }
    const inside = this.chosen;
    if (this.away) this.#push(dt);
    if (inside >= 0) this.#left = { index: inside, since: 0 };
    else this.#left.since += dt;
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
    for (const g of this.#built[stand] ?? []) {
      g.scale.set(1, Math.max(0.01, k), 1);
      // What lies on the ground stays there.
      for (const c of g.children)
        if (typeof c.userData.ground === "number") c.position.y = c.userData.ground / g.scale.y;
    }
  }

  /** The camera is always turned straight at the wall when there is a question, and only slides with the explorer. */
  #look_(dt: number) {
    const to = this.#aim();
    // The last centimetre at once: the numbers over the street come to rest, and don't creep.
    const k = this.#eye.distanceTo(to.eye) < 0.01 ? 1 : 1 - Math.exp(-dt * FOLLOWS);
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
    const s = this.#closer(this.#view(this.#spot), upright);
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
    // Farther than from the first circle to the last: on the way to another part.
    const far = this.#goal && Math.abs(this.#goal.x - this.#where.x) > 11;
    // Whoever walks out of the picture takes it along.
    const off = this.#where.x - s.x;
    const eyeZ = upright ? EYE_UP : EYE;
    // Closer to us less of the street is in the picture than at the things.
    const room = (s.half * (eyeZ - this.#where.z)) / (eyeZ + PLANE) - 0.6;
    // The camera comes a moment after, so it goes to where whoever runs will be then.
    const soon = off + this.#speed.x / FOLLOWS;
    const out = !far ? Math.sign(soon) * Math.max(0, Math.abs(soon) - room) : 0;
    const slide =
      this.#o.calm || far ? 0 : (this.#where.x - s.x) * (upright ? 0.02 : this.#free.sides ? 0.04 : 0.1);
    eye.set(
      (far ? this.#where.x : s.x + out) + slide,
      upright ? 4.4 : 3.2,
      upright ? EYE_UP : EYE + clamp((this.#where.z - 1.4) * 0.12, -0.8, 0.6),
    );
    // As big as fits: three triangles across, and from their tops down to the feet of the explorer, or upright to the front of the circles.
    const { w, h } = this.#size;
    const { top, bottom, sides } = this.#free;
    const near = (eye.z + PLANE) / (eye.z - (upright ? CLOSE + RADIUS : 1.7));
    const tall = s.high - eye.y + eye.y * near;
    // What is written under the circles is nearer than the things, and all three have to be read.
    const back = this.#floor.size ? (upright ? 0.84 : 0.9) : 1;
    const zoom = back * Math.min((w - 2 * sides) / (2 * s.half), (h - top - bottom) / tall);
    const spare = Math.max(0, h - top - bottom - tall * zoom);
    return { eye, yaw: 0, zoom, level: top + (s.high - eye.y) * zoom + spare * (upright ? 0.85 : 0.45) };
  }
  /** Upright three things side by side are small, so the one that is talked about fills the picture. */
  #closer(view: Part["view"] | undefined, upright: boolean): Part["view"] | undefined {
    const place =
      this.#about === null || this.away ? undefined : this.#parts[this.#spot]?.places[this.#about];
    if (!view || !place || !upright) return view;
    return { ...view, x: place.x, half: place.width / 2 + 1.9 };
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
    this.#place.follow(this.#eye);
  }

  // ---- The size of the picture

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
    // Whoever measures a level gets the pixels of that level.
    const { level } = this.#o;
    this.#gl.setPixelRatio(
      level === undefined ? this.#fine.pixels : Math.min(devicePixelRatio, qualities[this.#level].pixels),
    );
    this.#gl.setSize(w, h, false);
    if (!this.#ready) return;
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
    this.#fine.rest();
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
    this.#pictures.dispose();
    this.#warm.stop();
    this.#who?.dispose();
    for (const c of Object.values(this.#circles)) c.dispose();
    for (const g of Object.values(this.#built).flat()) disposeGroup(g);
    if (this.#spare) disposeGroup(this.#spare);
    this.#place.dispose();
    this.prove(null);
    for (const s of [...this.#signs.values(), ...this.#floor.values()]) s.dispose();
    this.#scene.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.#gl.dispose();
    // The phone gets the memory back now, and not when the browser comes to it: the next place needs it.
    this.#gl.forceContextLoss();
  }
}

/** Any corner will do for a thing that is never drawn. */
const SQUARE: Point[] = [
  [0, 0],
  [1, 0],
  [0, 1],
];
const CORNER: Corner = { at: [0, 0], from: 0, sweep: 1, side: 1 };
/** How near to the gate the camera turns to it, and how far away it turns back. */
const COME = 2.6;
const LEAVE = 4.2;
/** How fast the camera comes after the explorer: in a third of a second it is most of the way. */
const FOLLOWS = 3.2;
/** So far past the edge of what is asked about one has walked away from it, in metres. */
const STRAYS = 1.4;

function disposeGroup(g: Group) {
  g.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    // What the place is covered with stays for the next thing.
    if (!o.userData.shared) for (const m of [o.material].flat()) m.dispose();
  });
}
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
