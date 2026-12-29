import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  Fog,
  type Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { Hero } from "./hero";
import { type Blob3D, bytes, unpack } from "./load";
import { Meter, struggles } from "./meter";
import { type Level, type Look, qualities, savedLevel, saveLevel } from "./quality";
import type { Sound } from "./sound";
import { SUN } from "./sun";
import { build, disposeGroup, type Mark, type Point, places, resting, type Thing } from "./things";

const file = {
  street: new URL("../../assets/street.bin", import.meta.url).href,
  hero: new URL("../../assets/hero.bin", import.meta.url).href,
  visor: new URL("../../assets/visor.webp", import.meta.url).href,
  city: {
    near: new URL("../../assets/city-near.webp", import.meta.url).href,
    ground: new URL("../../assets/city-ground.webp", import.meta.url).href,
    far: new URL("../../assets/city-far.webp", import.meta.url).href,
    decal: new URL("../../assets/city-decal.webp", import.meta.url).href,
    sky: new URL("../../assets/city-sky-only.webp", import.meta.url).href,
    skyFar: new URL("../../assets/city-sky-far.webp", import.meta.url).href,
  },
  sketch: {
    near: new URL("../../assets/sketch-near.webp", import.meta.url).href,
    ground: new URL("../../assets/sketch-ground.webp", import.meta.url).href,
    far: new URL("../../assets/sketch-far.webp", import.meta.url).href,
    decal: new URL("../../assets/sketch-decal.webp", import.meta.url).href,
    sky: null,
    skyFar: new URL("../../assets/sketch-sky-far.webp", import.meta.url).href,
  },
} as const;
const maps = ["near", "ground", "far", "decal"] as const;
type MapName = (typeof maps)[number];

/** Where the explorer may walk, and what the camera looks at. */
export type Spot = "roof" | "statue" | "free";
const spots = {
  roof: { x: 0.8, half: 10.9, high: 6.85, start: { x: 2.2, z: 1.4 } },
  statue: { x: 30, half: 10.9, high: 4.75, start: { x: 31.4, z: 1.4 } },
} as const;
const walk = { x0: -12.5, x1: 42, z0: -4.9, z1: 7.4 };
const RUN = 5.6;
/** How far behind the middle of the street the triangles stand. */
const PLANE = 6.6;
/** How much farther the black copies stand that draw a line around the trees. */
const FARTHER = 1.04;

export interface StreetOptions {
  look: Look;
  level?: Level;
  /** Less motion: no swaying camera, no wind. */
  calm: boolean;
  sound: Sound;
  /** Lowers the detail by itself when the phone can't keep up. */
  adapt: boolean;
  onProgress?(share: number): void;
  /** Someone pressed a thing in the street itself. */
  onPick?(index: number): void;
  onLevel?(level: Level): void;
  /** The phone took the 3D away. */
  onLost?(): void;
}
export type Way = "touch" | "throw";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** The street in 3D: the model, the explorer, the camera, and three things to choose from. */
export class Street {
  readonly meter = new Meter();
  #o: StreetOptions;
  #canvas: HTMLCanvasElement;
  #gl: WebGLRenderer;
  #scene = new Scene();
  #camera = new PerspectiveCamera(38, 1, 0.3, 900);
  #blob!: Blob3D;
  #hero!: Hero;
  #ball!: Mesh;
  #ballMaps!: Record<Look, CanvasTexture>;
  #sky!: Mesh<BufferGeometry, MeshBasicMaterial>;
  #meshes = {} as Record<MapName, Mesh<BufferGeometry, MeshBasicMaterial>>;
  #bark!: Mesh<BufferGeometry, MeshBasicMaterial>;
  #leaves: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];
  /** In the sketch, black copies a little behind the trees: only their edge is seen, like a line around them. */
  #behind: Mesh[] = [];
  #sun = new DirectionalLight(0xffe2bd, 2.5);
  #air = new HemisphereLight(0xdfe9ff, 0x9a8474, 2.1);
  #textures = new Map<string, Promise<Texture>>();
  #look: Look;
  #level: Level;
  /** What stands in both parts of the street, and the three that are asked about now. */
  #all: Record<Thing["stand"], Thing[]> = { ...resting };
  #things: Thing[] = [];
  #built: Record<Thing["stand"], Group[]> = { roof: [], statue: [] };
  #pop = 1;
  #chosen = -1;
  #marks: Mark[] = [null, null, null];
  #spot: Spot = "roof";
  #where = new Vector3(2.2, 0, 1.4);
  #facing = Math.PI;
  #speed = 0;
  #stick = new Vector2();
  #goal?: { x: number; z: number; done(): void };
  #flight?: { from: Vector3; to: Vector3; t: number; done(): void };
  #drop = { v: new Vector3(), on: false };
  #eye = new Vector3(0.2, 3.2, 12.6);
  #yaw = 0;
  #center = 0.8;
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
    this.#look = options.look;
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
    const all = 9_000_000;
    let have = 0;
    const count = (n: number) => {
      have += n;
      this.#o.onProgress?.(Math.min(0.97, have / all));
    };
    const { signal } = this.#bin;
    const [street, hero, face] = await Promise.all([
      bytes(file.street, count, signal),
      bytes(file.hero, count, signal),
      this.#texture(file.visor, 512, count),
      this.#paint(count),
    ]);
    if (this.#dead) return;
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
    const bark = this.#geometry("bark");
    bark.setAttribute("color", new BufferAttribute(this.#blob.barkC as Uint8Array, 4, true));
    bark.setIndex(new BufferAttribute(this.#blob.barkI as Uint32Array, 1));
    this.#bark = new Mesh(bark, new MeshBasicMaterial({ vertexColors: true }));
    this.#place(this.#bark, "bark");
    this.#scene.add(this.#bark);
    this.#sky = new Mesh(dome(), new MeshBasicMaterial({ fog: false, depthWrite: false }));
    this.#sky.renderOrder = -1;
    this.#scene.add(this.#sky);

    this.#hero = new Hero(unpack(hero), face);
    this.#hero.onStep = () => this.#o.sound.play("step");
    this.#scene.add(this.#hero.group);
    this.#sun.position.copy(SUN);
    this.#scene.add(this.#sun, this.#air);
    this.#ballMaps = { city: ballMap("#ee7a2c", "#20140c"), sketch: ballMap("#ffffff", "#111111") };
    this.#ball = new Mesh(
      new SphereGeometry(0.17, 20, 14),
      new MeshBasicMaterial({ map: this.#ballMaps.city }),
    );
    this.#scene.add(this.#ball);
    await this.#dress();
    if (this.#dead) return;
    this.#rebuild("roof");
    this.#rebuild("statue");
    this.#fit();
    this.#snap();
    this.#o.onProgress?.(1);
    this.#raf = requestAnimationFrame(this.#tick);
  }

  // ---- What stands in the street

  async setLook(look: Look) {
    this.#look = look;
    await this.#paint();
    await this.#dress();
    if (this.#dead) return;
    this.#rebuild("roof");
    this.#rebuild("statue");
  }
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

  /** Puts three triangles in the street, on the houses or on the stands. */
  setThings(things: Thing[]) {
    const stand = things[0]?.stand;
    if (!stand) return;
    const other = this.#things[0]?.stand;
    this.#things = things;
    this.#all[stand] = things;
    this.#marks = things.map(() => null);
    this.#chosen = -1;
    if (other && other !== stand) this.#rebuild(other);
    this.#rebuild(stand);
    this.#pop = this.#o.calm ? 1 : 0;
  }
  mark(index: number, mark: Mark) {
    const stand = this.#things[index]?.stand;
    if (!stand || this.#marks[index] === mark) return;
    this.#marks[index] = mark;
    this.#rebuild(stand);
  }
  #rebuild(stand: Thing["stand"]) {
    for (const g of this.#built[stand]) {
      this.#scene.remove(g);
      disposeGroup(g);
    }
    const now = this.#all[stand] === this.#things;
    this.#built[stand] = this.#all[stand].map((t, i) =>
      build(t, i, this.#look, now ? (this.#marks[i] ?? null) : null),
    );
    this.#scene.add(...this.#built[stand]);
  }

  // ---- The explorer

  /** The parts of the screen that something lies over, in pixels. The triangles and the explorer stay between them. */
  setInsets(top: number, bottom: number, sides = 0) {
    const f = this.#free;
    if (top === f.top && bottom === f.bottom && sides === f.sides) return;
    this.#free = { top, bottom, sides };
    if (this.#sky) this.#snap();
  }
  get spot() {
    return this.#spot;
  }
  /** Goes to look at another part of the street. The explorer runs there, or is there at once. */
  goToSpot(spot: Spot, now = false): Promise<void> {
    this.#spot = spot;
    if (spot === "free") return Promise.resolve();
    const s = spots[spot].start;
    // Upright, the numbers stand close together: a step back and between two of them leaves them clear.
    const start = this.#size.w < this.#size.h ? { x: s.x + 1.3, z: 3.4 } : s;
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
      this.#chosen = -1;
    }
  }
  /** Runs to stand in front of a thing, and keeps it chosen. This isn't an answer. */
  approach(index: number) {
    const t = this.#things[index];
    if (!t) return;
    this.#chosen = index;
    const { x } = places[t.stand][index] as { x: number };
    // Upright, the explorer stops between two of them, where no number is in front.
    if (this.#size.w < this.#size.h) void this.#run(x + (index === 2 ? -3.2 : 3.2), 3.4);
    else void this.#run(x + 0.9, 0.9);
  }
  /** What the big button works on: what was chosen, or else what stands closest. */
  get chosen(): number {
    return this.#chosen >= 0 ? this.#chosen : this.nearest();
  }
  /** The thing the explorer stands closest to, for the one big button. */
  nearest(): number {
    if (this.#spot === "free" || !this.#things.length) return -1;
    let best = 0;
    this.#things.forEach((t, i) => {
      const at = (k: number) => Math.abs((places[t.stand][k] as { x: number }).x - this.#where.x);
      if (at(i) < at(best)) best = i;
    });
    return best;
  }

  /** Runs to a thing and touches it, or stays and throws the ball at it. Ends when it was reached. */
  async answer(index: number, way: Way): Promise<void> {
    const thing = this.#things[index];
    if (!thing) return;
    const place = places[thing.stand][index] as { x: number; y: number; z: number };
    const middle = center(thing.points);
    const target = new Vector3(place.x + middle[0], place.y + middle[1], place.z + 0.25);
    this.#o.sound.quiet(false);
    if (way === "touch") {
      await this.#run(place.x + (thing.stand === "roof" ? 0.1 : 0), thing.stand === "roof" ? -4.75 : -2.95);
      this.#facing = Math.PI;
      this.#hero.act("touch");
      await this.wait(0.22);
      this.#o.sound.play("touch");
      return;
    }
    this.#goal?.done();
    this.#goal = undefined;
    this.#facing = Math.atan2(target.x - this.#where.x, target.z - this.#where.z);
    await this.wait(0.12);
    this.#hero.act("throw");
    this.#o.sound.play("throw");
    await this.wait(0.36);
    if (this.#dead) return;
    const from = this.#hero.hand.getWorldPosition(new Vector3());
    await new Promise<void>((done) => {
      this.#flight = { from, to: target, t: 0, done };
    });
    this.#o.sound.play("hit");
    this.#drop.on = true;
    this.#drop.v.set(-1.2, 1.4, 4.2);
  }
  cheer() {
    this.#facing = 0;
    this.#hero.act("cheer");
  }
  wait(seconds: number): Promise<void> {
    return new Promise((done) => {
      setTimeout(done, seconds * 1000);
    });
  }
  #run(x: number, z: number): Promise<void> {
    this.#goal?.done();
    return new Promise((done) => {
      this.#goal = { x, z, done };
    });
  }

  // ---- Where things are on the screen

  /** The three corners of a thing, in pixels of the canvas. The camera looks straight at them, so angles stay true. */
  corners(index: number): [Point, Point, Point] | null {
    const t = this.#things[index];
    if (!t) return null;
    const place = places[t.stand][index] as { x: number; y: number; z: number };
    return t.points.map((p) => this.#project(place.x + p[0], place.y + p[1], place.z + 0.03)) as [
      Point,
      Point,
      Point,
    ];
  }
  /** The ground in front of a thing, where its number is shown. */
  foot(index: number): Point | null {
    const t = this.#things[index];
    if (!t) return null;
    const place = places[t.stand][index] as { x: number; z: number };
    return this.#project(place.x, 0.1, t.stand === "roof" ? -5.6 : -3.3);
  }
  #project(x: number, y: number, z: number): Point {
    const v = new Vector3(x, y, z).project(this.#camera);
    return [((v.x + 1) / 2) * this.#size.w, ((1 - v.y) / 2) * this.#size.h];
  }

  // ---- Each frame

  #tick = (now: number) => {
    if (this.#dead) return;
    this.#raf = requestAnimationFrame(this.#tick);
    const dt = Math.min(0.05, (now - (this.#last || now)) / 1000);
    this.#last = now;
    this.meter.frame(now);
    this.#walk(dt);
    this.#fly(dt);
    this.#rise(dt);
    this.#look_(dt);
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
    let vx = this.#stick.x * RUN;
    let vz = -this.#stick.y * RUN;
    if (this.#goal) {
      const dx = this.#goal.x - this.#where.x;
      const dz = this.#goal.z - this.#where.z;
      const far = Math.hypot(dx, dz);
      const quick = far > 9 ? RUN * 1.9 : RUN * 1.15;
      if (far < Math.max(0.08, quick * dt)) {
        this.#where.set(this.#goal.x, 0, this.#goal.z);
        const { done } = this.#goal;
        this.#goal = undefined;
        done();
      } else {
        vx = (dx / far) * quick;
        vz = (dz / far) * quick;
      }
    }
    this.#speed = Math.hypot(vx, vz);
    if (this.#speed > 0.3) this.#facing = Math.atan2(vx, vz);
    const x = clamp(this.#where.x + vx * dt, walk.x0, walk.x1);
    const z = clamp(this.#where.z + vz * dt, walk.z0, walk.z1);
    if (!this.#goal && Math.hypot(x - this.#where.x, z - this.#where.z) < this.#speed * dt * 0.3)
      this.#speed = 0;
    this.#where.set(x, 0, z);
    const stand =
      [...places.statue].some((p) => Math.abs(x - p.x) < 1.6) && z < -2.9 && this.#stick.lengthSq() > 0;
    if (stand) this.#where.z = -2.9;
    // Up on the pavement, one low step.
    this.#hero.group.position.set(
      this.#where.x,
      clamp((-1.55 - this.#where.z) / 0.25, 0, 1) * 0.12,
      this.#where.z,
    );
    this.#turned += angle(this.#facing - this.#turned) * (1 - Math.exp(-dt * 11));
    this.#hero.turn(this.#turned);
    this.#hero.move(dt, this.#speed);
  }
  #turned = Math.PI;

  /** New triangles come up from their place, and stand still at their true shape after a third of a second. */
  #rise(dt: number) {
    const stand = this.#things[0]?.stand;
    if (this.#pop >= 1 || !stand) return;
    this.#pop = Math.min(1, this.#pop + dt / 0.35);
    const k = 1 - (1 - this.#pop) ** 3;
    for (const g of this.#built[stand]) g.scale.set(1, Math.max(0.01, k), 1);
  }
  #fly(dt: number) {
    const b = this.#ball.position;
    if (this.#flight) {
      const f = this.#flight;
      f.t += dt / 0.62;
      const t = Math.min(1, f.t);
      b.lerpVectors(f.from, f.to, t);
      b.y += Math.sin(t * Math.PI) * 1.5;
      this.#ball.rotation.x -= dt * 11;
      if (t >= 1) {
        this.#flight = undefined;
        f.done();
      }
    } else if (this.#drop.on) {
      const { v } = this.#drop;
      v.y -= 9.8 * dt;
      b.addScaledVector(v, dt);
      const floor = b.z < -1.6 ? 0.29 : 0.17;
      if (b.y < floor) {
        b.y = floor;
        v.y = Math.abs(v.y) * 0.55;
        v.x *= 0.7;
        v.z *= 0.7;
      }
      this.#ball.rotation.x += v.z * dt * 5;
      if (v.lengthSq() < 0.12 || b.z > 5) this.#drop.on = false;
    } else {
      this.#hero.hand.getWorldPosition(b);
      b.y -= 0.12;
    }
  }

  /** The camera is always turned straight at the wall when there is a question, and only slides with the explorer. */
  #look_(dt: number) {
    const k = 1 - Math.exp(-dt * 3.2);
    const to = this.#aim();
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
    if (this.#spot === "free") {
      eye.set(this.#where.x, upright ? 3.6 : 3, this.#where.z + (upright ? 10.5 : 8.6));
      const yaw = this.#o.calm ? 0 : clamp(-this.#stick.x * 0.3, -0.3, 0.3);
      return {
        eye,
        yaw,
        zoom: (this.#size.h / (upright ? 2.6 : 2)) * (1 / (eye.z + PLANE) / 0.36),
        level: this.#size.h * 0.42,
      };
    }
    const s = spots[this.#spot];
    const far = this.#goal && Math.abs(this.#goal.x - this.#where.x) > 9;
    // The buttons on the right of a phone take more room than the stick on the left.
    const middle = s.x + (this.#free.sides && this.#spot === "statue" ? 1 : 0);
    this.#center = far ? this.#where.x : middle;
    const slide = this.#o.calm || far ? 0 : (this.#where.x - s.x) * (this.#free.sides ? 0.04 : 0.1);
    eye.set(
      this.#center + slide,
      upright ? 4.4 : 3.2,
      upright ? 20 : 12.6 + clamp((this.#where.z - 1.4) * 0.12, -0.8, 0.6),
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
    const f = file[this.#look];
    const want: [string, number][] = [
      [f.near, q.map],
      [f.ground, q.map],
      [f.decal, q.map],
      ...(q.far ? ([[f.far, 2048]] as [string, number][]) : []),
      ...(q.far && !f.sky ? [] : ([[q.far ? (f.sky as string) : f.skyFar, 4096]] as [string, number][])),
    ];
    await Promise.all(want.map(([url, max]) => this.#texture(url, max, count)));
    const keep = new Set([...want.map(([url, max]) => `${url} ${max}`), `${file.visor} 512`]);
    for (const [key, t] of this.#textures)
      if (!keep.has(key)) {
        this.#textures.delete(key);
        void t.then((old) => old.dispose());
      }
  }
  async #dress() {
    const q = qualities[this.#level];
    const f = file[this.#look];
    const sketch = this.#look === "sketch";
    const [near, ground, decal, far, sky] = await Promise.all([
      this.#texture(f.near, q.map),
      this.#texture(f.ground, q.map),
      this.#texture(f.decal, q.map),
      q.far ? this.#texture(f.far, 2048) : null,
      q.far && !f.sky ? null : this.#texture(q.far ? (f.sky as string) : f.skyFar, 4096),
    ]);
    if (this.#dead || !this.#hero) return;
    for (const [name, map] of Object.entries({ near, ground, decal, far }) as [MapName, Texture | null][]) {
      const m = this.#meshes[name];
      m.visible = !!map;
      if (!!m.material.map !== !!map) m.material.needsUpdate = true;
      m.material.map = map;
    }
    this.#sky.visible = !!sky;
    if (!!this.#sky.material.map !== !!sky) this.#sky.material.needsUpdate = true;
    this.#sky.material.map = sky;
    const haze = new Color(sketch ? "#ffffff" : "#c3c1cc");
    this.#scene.background = haze;
    this.#scene.fog = new Fog(haze, 70, sketch ? 330 : 620);
    this.#bark.material.vertexColors = !sketch;
    this.#bark.material.needsUpdate = true;
    this.#grow(q.leaves, q.leafSize, sketch);
    // On paper there is no colour in the light.
    this.#sun.color.set(sketch ? 0xffffff : 0xffe2bd);
    this.#air.color.set(sketch ? 0xffffff : 0xdfe9ff);
    this.#air.groundColor.set(sketch ? 0xe0e0e0 : 0x9a8474);
    this.#hero.setLook(this.#look);
    this.#ball.material = new MeshBasicMaterial({ map: this.#ballMaps[this.#look] });
  }
  /** Fewer leaves, each a little bigger, so that a tree keeps its shape. */
  #grow(share: number, size: number, sketch: boolean) {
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
      const ink = sketch && (i * 7919) % 100 < 5 ? 40 : 255;
      for (let v = 0; v < 4; v++)
        for (let k = 0; k < 4; k++)
          rgb[i * 16 + v * 4 + k] = k === 3 ? 255 : sketch ? ink : (c[i * 4 + k] as number);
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
    if (sketch) {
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
    this.#size = { w, h };
    this.#gl.setPixelRatio(Math.min(devicePixelRatio, qualities[this.#level].pixels));
    this.#gl.setSize(w, h, false);
    if (!this.#sky) return;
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
    if (!d || !this.#hero || Math.hypot(e.offsetX - d.x, e.offsetY - d.y) > 14 || e.timeStamp - d.t > 600)
      return;
    for (let i = 0; i < this.#things.length; i++) {
      const c = this.corners(i);
      const foot = this.foot(i);
      if (!c || !foot || this.#spot === "free") continue;
      const xs = c.map((p) => p[0]);
      const top = Math.min(...c.map((p) => p[1]));
      if (
        e.offsetX > Math.min(...xs) - 12 &&
        e.offsetX < Math.max(...xs) + 12 &&
        e.offsetY > top - 14 &&
        e.offsetY < foot[1]
      )
        return this.#o.onPick?.(i);
    }
    const ray = new Raycaster();
    ray.setFromCamera(
      new Vector2((e.offsetX / this.#size.w) * 2 - 1, 1 - (e.offsetY / this.#size.h) * 2),
      this.#camera,
    );
    const at = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3());
    this.#chosen = -1;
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
    this.#flight?.done();
    for (const t of this.#textures.values()) t.then((x) => x.dispose()).catch(() => {});
    this.#hero?.dispose();
    for (const g of [...this.#built.roof, ...this.#built.statue]) disposeGroup(g);
    this.#scene.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.#gl.dispose();
  }
}

const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The middle of the circle inside a triangle: always well within it. */
export function center(p: readonly Point[]): Point {
  const [a, b, c] = p as [Point, Point, Point];
  const la = Math.hypot(b[0] - c[0], b[1] - c[1]);
  const lb = Math.hypot(a[0] - c[0], a[1] - c[1]);
  const lc = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const s = la + lb + lc;
  return [(a[0] * la + b[0] * lb + c[0] * lc) / s, (a[1] * la + b[1] * lb + c[1] * lc) / s];
}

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
function ballMap(paint: string, line: string) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  x.fillStyle = paint;
  x.fillRect(0, 0, 256, 128);
  x.strokeStyle = line;
  x.lineWidth = 5;
  for (const u of [0, 64, 128, 192, 256]) {
    x.beginPath();
    x.moveTo(u, 0);
    x.lineTo(u, 128);
    x.stroke();
  }
  x.beginPath();
  x.moveTo(0, 64);
  x.lineTo(256, 64);
  x.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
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
