import {
  Color,
  MathUtils,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { characterById, Player, readBody } from "../characters";
import { Circles, RADIUS } from "../street/circles";
import { bytes } from "../street/load";
import { Meter, struggles } from "../street/meter";
import type { Sound } from "../street/sound";
import { Beam } from "./beam";
import {
  isOn,
  leftOf,
  NEAR,
  onStage,
  type Pad,
  type Plan,
  pads,
  planOf,
  STAGE,
  type Tile,
  type YardState,
} from "./ground";
import { type YardLook, yardLook } from "./look";
import { play } from "./riff";
import { StageSet } from "./set";
import { BEAT, SHOW } from "./shine";
import { Board, dialOf, lengthOf, padDrawing } from "./signs";
import { Tiles } from "./tiles";

const RUN = 5.6;
const PUSH = 34;
const BRAKE = 26;
/** How far down the camera looks, upright and in a wide picture. */
const TILT = { up: 0.76, wide: 0.66 };
const FOV = 34;
/** Where the camera goes for the show: low, over the heads of the people. */
const SHOW_EYE = {
  up: { at: [-1.6, 2.6, 12.6], to: [0, 4.6, -9], fov: 58 },
  wide: { at: [-2.4, 2.5, 12.6], to: [0, 3.5, -9], fov: 36 },
} as const;
/** Pixels of the page: how high the length of a side is, and the dial. */
const SIGN = 34;
const DIAL = 128;
const clamp = MathUtils.clamp;

export interface YardOptions {
  look: string;
  character?: string;
  /** Less motion was asked for. */
  calm: boolean;
  sound: Sound;
  onProgress?(share: number): void;
  /** A place on the ground was pressed in the picture itself. */
  onPick?(pad: Pad): void;
  /** The explorer came to a place. */
  onEnter?(pad: Pad): void;
  /** The explorer walks over a tile of the floor. */
  onStep?(x: number, y: number): void;
  onLost?(): void;
}
/** What the camera does now. It goes from one to another softly. */
type Eye = [x: number, z: number, far: number, right: number, up: number];

/** How high one stands: on the ground, on the steps or on the stage. */
const heightAt = (z: number) => STAGE.top * clamp(1 - z / STAGE.steps.out, 0, 1);
/** One goes up only by the steps, and doesn't fall off the edge. */
function stand([fx, fz]: Tile, [x, z]: Tile): [x: number, z: number] {
  const { half, deep, steps } = STAGE;
  const back = -deep + 0.2;
  const middle = Math.abs(x) < steps.half - 0.2;
  // Next to the steps: the side of them stops who is on them, and who comes from the ground.
  if (fz > -0.15 && fz < steps.out + 0.25 && Math.abs(fx) < steps.half - 0.2)
    return [clamp(x, -steps.half + 0.21, steps.half - 0.21), Math.max(back, z)];
  if (fz >= 0) return [x, middle ? z : Math.max(steps.out + 0.25, z)];
  return [clamp(x, -half + 0.3, half - 0.3), clamp(z, back, middle ? 99 : -0.15)];
}
/** The next point on the way: between the ground and the stage it goes over the steps. */
function wayTo([x, z]: Tile, to: Tile): Tile {
  const { half, out } = STAGE.steps;
  const [up, goal] = [z < out + 0.25, to[1] < out + 0.25];
  if (up === goal) return to;
  const at = clamp(to[0], -half + 0.5, half - 0.5);
  if (Math.abs(x) > half - 0.45) return [at, up ? -0.5 : out + 0.4];
  return [clamp(x, -half + 0.4, half - 0.4), up ? out + 0.5 : -0.4];
}

/**
 * A place in the open with a floor of tiles that can be full of light, and an explorer. It doesn't know what is asked,
 * and only shows what it is told (ground.ts), painted as its look says (look.ts).
 */
export class Yard {
  readonly meter = new Meter();
  #o: YardOptions;
  #canvas: HTMLCanvasElement;
  #gl: WebGLRenderer;
  #scene = new Scene();
  #camera = new PerspectiveCamera(FOV, 1, 0.5, 400);
  #look: YardLook;
  #set: StageSet;
  #tiles: Tiles;
  #circles!: Circles;
  #drawings: Record<Pad, Board>;
  #signs: { board: Board; at: Tile; face: "near" | "far" | "left" | "right" }[] = [];
  #dial = new Board(400, 400, 22);
  #open = 0;
  #who!: Player;
  #beam: Beam;
  /** Where the ray falls now, and where it goes to. */
  #falls = new Vector3();
  #aims = new Vector3();
  #hand = new Vector3();
  #light = "#ffffff";
  #state: YardState | null = null;
  #plan: Plan = planOf({ w: 4, h: 3 }, true);
  #where = new Vector3(0, 0, 4);
  #speed = new Vector2();
  #stick = new Vector2();
  #facing = Math.PI;
  #turned = Math.PI;
  #goal?: { x: number; z: number; done(): void };
  #in: Pad | null = null;
  #tile = "";
  #eye: Eye = [0, -4, 20, 0, 0];
  /** Seconds since the show began, and how much of the camera is there. */
  #show: number | null = null;
  #away = 0;
  #music?: () => void;
  #full = 0;
  #size = { w: 1, h: 1 };
  #free = { top: 60, bottom: 60, left: 0, right: 0 };
  #raf = 0;
  #last = 0;
  #dead = false;
  #resize: ResizeObserver;
  #bin = new AbortController();
  /** Called after every frame, for what lies over the picture. */
  onFrame?: () => void;

  constructor(canvas: HTMLCanvasElement, options: YardOptions) {
    this.#canvas = canvas;
    this.#o = options;
    this.#look = yardLook(options.look);
    const who = characterById(options.character);
    this.#light = who.power.color;
    this.#gl = new WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: "high-performance",
    });
    this.#gl.outputColorSpace = SRGBColorSpace;
    this.#set = new StageSet(this.#look);
    this.#tiles = new Tiles(this.#look.tiles, this.#light);
    this.#beam = new Beam(this.#look.tiles.inked, this.#light);
    const { line, fill } = this.#look.pad;
    this.#drawings = Object.fromEntries(
      pads.map((p) => {
        const b = new Board(256, 256, 1.5);
        b.draw(padDrawing(p, line, fill));
        b.mesh.rotation.x = -Math.PI / 2;
        b.mesh.scale.setScalar(1.18);
        b.mesh.material.polygonOffset = true;
        b.mesh.material.polygonOffsetFactor = -3;
        b.mesh.material.polygonOffsetUnits = -3;
        return [p, b];
      }),
    ) as Record<Pad, Board>;
    this.#dial.mesh.visible = false;
    this.#dial.mesh.material.depthTest = false;
    canvas.addEventListener("webglcontextlost", this.#lost);
    canvas.addEventListener("pointerdown", this.#press);
    canvas.addEventListener("pointerup", this.#release);
    document.addEventListener("visibilitychange", this.#hide);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(canvas);
  }

  async load() {
    const all = 3_600_000;
    let have = 0;
    const count = (n: number) => {
      have += n;
      this.#o.onProgress?.(Math.min(0.97, have / all));
    };
    const { signal } = this.#bin;
    const who = characterById(this.#o.character);
    const [person] = await Promise.all([bytes(who.file, count, signal), this.#set.load(count, signal)]);
    if (this.#dead) return;
    const body = await readBody(person, this.#look.people, who.power.color);
    if (this.#dead) return body.dispose();
    this.#who = new Player(body, who.power, this.#look.people, () => this.#o.calm);
    this.#who.onSound = (name) => this.#o.sound.play(name);
    this.#circles = new Circles(this.#look.street.circles, who.power.color, pads.length, false);
    this.#scene.background = new Color(this.#look.haze);
    this.#scene.add(
      this.#set.group,
      this.#tiles.mesh,
      this.#circles.group,
      ...Object.values(this.#drawings).map((b) => b.mesh),
      this.#who.group,
      this.#dial.mesh,
      this.#beam.mesh,
    );
    this.#fit();
    this.#o.onProgress?.(1);
    this.#raf = requestAnimationFrame(this.#tick);
  }

  // ---- What it shows

  show(s: YardState) {
    const old = this.#state;
    const fresh = old?.id !== s.id;
    this.#state = s;
    this.#tiles.show(s, fresh);
    // The watch is held up in front, and the other hand turns it.
    if (s.aiming !== !!old?.aiming)
      this.#who?.point(s.aiming ? new Vector3(this.#where.x + 0.3, 1.2, this.#where.z + 3) : null, false);
    if (fresh) {
      this.#tiles.party(false);
      this.#endShow();
      this.#lay();
      void this.#run(...this.#point(this.#plan.start));
    }
    if (fresh || old?.lengths !== s.lengths || old?.pads.length !== s.pads.length) this.#write();
    if (old?.amount !== s.amount || fresh)
      this.#dial.draw(
        dialOf(s.amount, {
          inked: this.#look.tiles.inked,
          light: this.#light,
          font: this.#look.street.marks.sign.font,
        }),
      );
  }
  /** Puts everything where it belongs around this floor, for the way the picture is held now. */
  #lay() {
    const s = this.#state;
    if (!s) return;
    this.#plan = planOf(s.floor, this.#upright);
    this.#tiles.place(s.floor);
    pads.forEach((p, i) => {
      const [x, z] = this.#point(this.#plan.pads[p]);
      const there = s.pads.includes(p);
      this.#circles?.place(i, x, there ? z : 1e4);
      const { mesh } = this.#drawings[p];
      mesh.position.set(x, 0.02, z);
      mesh.visible = there;
    });
  }
  /** The lengths of the sides. */
  #write() {
    for (const { board } of this.#signs) {
      this.#scene.remove(board.mesh);
      board.dispose();
    }
    const s = this.#state;
    this.#signs = (s?.lengths ?? []).map(({ from, to, long, face }) => {
      const board = new Board(128, 104, 6);
      board.draw(lengthOf(`${long}`, this.#look.street.marks));
      this.#scene.add(board.mesh);
      return { board, face, at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] };
    });
    this.#lay();
  }
  /** The signs and the dial face the camera, and are as big as a finger on every screen. */
  #hang(dt: number) {
    const tilt = this.#tilt;
    const zoom = this.#zoom;
    const high = SIGN / zoom;
    const left = this.#state ? leftOf(this.#state.floor) : 0;
    for (const { board, at, face } of this.#signs) {
      const out = 0.16 + high * (face === "left" || face === "right" ? 0.62 : 0.62);
      const [dx, dy] = { near: [0, -out], far: [0, out], left: [-out, 0], right: [out, 0] }[face];
      board.mesh.scale.setScalar(high);
      board.mesh.rotation.x = -tilt;
      board.mesh.position.set(
        left + at[0] + (dx as number),
        STAGE.top + 0.05 + (high / 2) * Math.cos(tilt),
        NEAR - at[1] - (dy as number),
      );
    }
    const open = this.#state?.aiming ? 1 : 0;
    this.#open = this.#o.calm ? open : this.#open + (open - this.#open) * (1 - Math.exp(-dt * 13));
    const { mesh } = this.#dial;
    mesh.visible = this.#open > 0.02;
    if (!mesh.visible) return;
    // It grows out of the wrist, and stands where nothing of the floor is behind it.
    const [x, z] = this.#point(this.#plan.dial);
    const k = this.#open;
    const big = (Math.min(DIAL, this.#size.h * 0.34) / zoom) * (0.2 + 0.8 * k);
    mesh.position.set(
      this.#where.x + (x - this.#where.x) * k,
      1.5 + (0.5 - 1.5) * k,
      this.#where.z + (z - this.#where.z) * k,
    );
    mesh.rotation.x = -tilt;
    mesh.scale.setScalar(big);
    mesh.material.opacity = k;
  }

  // ---- What happens

  /** The place where the explorer stands, or null. On the way to somewhere else it doesn't count. */
  get at(): Pad | null {
    const s = this.#state;
    const to = this.#goal;
    return (
      s?.pads.find((p) => {
        const [x, z] = this.#point(this.#plan.pads[p]);
        return (
          Math.hypot(x - this.#where.x, z - this.#where.z) <= RADIUS &&
          (!to || Math.hypot(x - to.x, z - to.z) <= RADIUS)
        );
      }) ?? null
    );
  }
  approach(pad: Pad) {
    void this.#run(...this.#point(this.#plan.pads[pad]));
  }
  beckon() {
    this.#circles?.beckon();
  }
  setStick(x: number, y: number) {
    this.#stick.set(x, y);
    if (this.#stick.lengthSq() > 1) this.#stick.normalize();
    if (this.#stick.lengthSq() > 0.02) this.#stop();
  }
  #stop() {
    const { done } = this.#goal ?? {};
    this.#goal = undefined;
    done?.();
  }
  /** The ray falls on a tile, or anywhere between tiles. */
  #onto([x, y]: Tile) {
    const left = this.#state ? leftOf(this.#state.floor) : 0;
    this.#aims.set(left + x, STAGE.top + 0.05, NEAR - y);
  }
  /** Lifts the hand to a place on the ground, and turns the ray on. */
  async #ray(first: Tile) {
    this.#o.sound.quiet(false);
    this.#onto(first);
    this.#falls.copy(this.#aims);
    this.#who.point(this.#falls);
    await this.wait(0.36);
    if (this.#dead) return;
    this.#o.sound.play("throw");
    this.#beam.on(true);
    await this.wait(0.08);
  }
  #rest() {
    this.#beam.on(false);
    if (!this.#dead) this.#who.point(null);
  }
  /** Moves the ray along a line on the ground, and the tiles under it shine for a moment. */
  async sweep(from: Tile, to: Tile) {
    await this.#ray(from);
    const long = Math.max(1, Math.hypot(to[0] - from[0], to[1] - from[1]));
    const n = Math.ceil(long * 2);
    for (let i = 0; i <= n && !this.#dead; i++) {
      const at: Tile = [from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n];
      this.#onto(at);
      this.#tiles.spark([Math.floor(at[0]), Math.floor(at[1])]);
      if (i % 2 && !this.#o.calm) this.#o.sound.play("tap");
      await this.wait(this.#o.calm ? 0 : 0.055);
    }
    this.#rest();
  }
  /** The ray fills the ground, tile after tile. With `around`, it first runs around the floor like a fence. */
  async pour(lit: readonly Tile[], all_: readonly Tile[], around: readonly Tile[]) {
    // What doesn't fall on the stage isn't seen.
    const { floor } = this.#state ?? { floor: { w: 4, h: 3 } };
    const spilled = all_.filter((t) => onStage(floor, t));
    const all = [...lit.map((t) => [t, true] as const), ...spilled.map((t) => [t, false] as const)];
    const middle = ([x, y]: Tile): Tile => [x + 0.5, y + 0.5];
    const first = (this.#o.calm ? undefined : around[0]) ?? all[0]?.[0];
    if (first) await this.#ray(middle(first));
    if (!this.#o.calm)
      for (const t of around) {
        if (this.#dead) return;
        this.#onto(middle(t));
        this.#tiles.spark(t);
        await this.wait(0.9 / around.length);
      }
    const each = Math.min(0.085, 2.6 / all.length);
    let heard = 0;
    for (const [i, [t, inside]] of all.entries()) {
      if (this.#dead) return;
      this.#onto(middle(t));
      this.#tiles.light(t, inside);
      if (this.#o.calm) continue;
      if (i * each >= heard) {
        this.#o.sound.play(inside ? "tap" : "place");
        heard += 0.075;
      }
      await this.wait(each);
    }
    this.#rest();
    await this.wait(0.35);
  }
  /** The show: music, lamps and people, and the camera goes down to see it. Ends when it is over, or when it is left. */
  async celebrate(): Promise<void> {
    this.#tiles.party(true);
    this.#who?.cheer();
    this.#show = 0;
    const { mixer } = this.#o.sound;
    if (mixer) this.#music = play(mixer.context, mixer.out, this.#state?.id ?? 0);
    const mine = this.#state?.id;
    for (let t = 0; t < SHOW + 0.7; t += 0.1) {
      await this.wait(0.1);
      if (this.#dead || this.#show === null || this.#state?.id !== mine) return;
      if (Math.abs(t - 0.4) < 0.05 || Math.abs(t - BEAT * 16) < 0.05) this.#set.fire();
    }
    this.#endShow(true);
  }
  /** `softly`: the last chord rings on. */
  #endShow(softly = false) {
    if (!softly) {
      this.#music?.();
      this.#set.quiet();
    }
    this.#music = undefined;
    this.#show = null;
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

  // ---- Where things are

  /** What lies over the picture, in pixels. The floor and the circles stay between them. */
  setInsets(top: number, bottom: number, left = 0, right = left) {
    this.#free = { top, bottom, left, right };
    this.#eye = this.#aim();
  }
  get #upright() {
    return this.#size.w < this.#size.h;
  }
  get #tilt() {
    return this.#upright ? TILT.up : TILT.wide;
  }
  /** Pixels for a metre around the middle of the picture. */
  get #zoom() {
    return this.#size.h / 2 / Math.tan(MathUtils.degToRad(FOV / 2)) / this.#eye[2];
  }
  /** The middle of the floor. */
  get #middle() {
    const f = this.#state?.floor;
    return f ? leftOf(f) + f.w / 2 : 0;
  }
  /** A tile of the floor, or a place of the plan, in the world. */
  #point([x, y]: Tile): [x: number, z: number] {
    return [this.#middle + x, NEAR - y];
  }
  /** A place as it is seen: its middle, and how wide and high. */
  circle(pad: Pad): [x: number, y: number, w: number, h: number] | null {
    if (!this.#state?.pads.includes(pad)) return null;
    const [x, z] = this.#point(this.#plan.pads[pad]);
    const [left, right, top, bottom] = [
      this.#project(x - RADIUS, z)[0],
      this.#project(x + RADIUS, z)[0],
      this.#project(x, z - RADIUS)[1],
      this.#project(x, z + RADIUS)[1],
    ];
    return [(left + right) / 2, (top + bottom) / 2, right - left, bottom - top];
  }
  #project(x: number, z: number): [number, number] {
    const v = new Vector3(x, 0, z).project(this.#camera);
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
    this.#tiles.step(dt, this.#o.calm);
    const to = this.#aim();
    const k = this.#o.calm ? 1 : 1 - Math.exp(-dt * 3.4);
    this.#eye = this.#eye.map((v, i) => v + ((to[i] as number) - v) * k) as Eye;
    if (this.#show !== null) this.#show += dt;
    const go = this.#show === null ? 0 : 1;
    this.#away = this.#o.calm ? 0 : this.#away + (go - this.#away) * (1 - Math.exp(-dt * (go ? 4.2 : 3)));
    this.#put(this.#eye);
    const { floor, lit } = this.#state ?? { floor: { w: 4, h: 3 }, lit: [] };
    this.#full += ((lit.length ? 1 : 0) - this.#full) * (1 - Math.exp(-dt * 2));
    this.#set.step(dt, {
      eye: this.#camera.position,
      show: this.#show,
      floor: { x: this.#middle, z: NEAR - floor.h / 2, w: floor.w, h: floor.h },
      full: this.#full,
      calm: this.#o.calm,
    });
    this.#tiles.mirror(this.#set.tubes, this.#set.bright);
    this.#falls.lerp(this.#aims, 1 - Math.exp(-dt * 30));
    this.#beam.step(dt, this.#who.hand(this.#hand), this.#falls, this.#camera.position, this.#o.calm);
    this.#hang(dt);
    this.#gl.render(this.#scene, this.#camera);
    this.onFrame?.();
    if (struggles(this.meter.times)) {
      // Fewer pixels, and the same yard.
      this.meter.reset();
      const ratio = this.#gl.getPixelRatio();
      if (ratio > 1) {
        this.#gl.setPixelRatio(Math.max(1, ratio * 0.8));
        this.#gl.setSize(this.#size.w, this.#size.h, false);
      }
    } else if (this.meter.times.length > 2000) this.meter.times.splice(0, 1000);
  };

  #walk(dt: number) {
    const want = new Vector2(this.#stick.x, -this.#stick.y).multiplyScalar(RUN);
    const v = this.#speed;
    if (this.#goal) {
      const last = [this.#goal.x, this.#goal.z] as const;
      const [tx, tz] = wayTo([this.#where.x, this.#where.z], last);
      const dx = tx - this.#where.x;
      const dz = tz - this.#where.z;
      const far = Math.hypot(dx, dz);
      const there = tx === last[0] && tz === last[1];
      if (there && far < Math.max(0.06, v.length() * dt)) {
        this.#where.set(this.#goal.x, heightAt(this.#goal.z), this.#goal.z);
        v.set(0, 0);
        this.#stop();
      } else
        want
          .set(dx / far, dz / far)
          .multiplyScalar(
            Math.min(far > 8 ? RUN * 1.8 : RUN * 1.15, there ? Math.sqrt(2 * BRAKE * far) : RUN),
          );
    }
    const more = want.sub(v);
    v.add(more.clampLength(0, (more.dot(v) < 0 ? BRAKE : PUSH) * dt));
    const { x0, x1, y0 } = this.#plan.view;
    const from = this.#where.clone();
    const mid = this.#middle;
    const wide = clamp(from.x + v.x * dt, mid + x0 + 0.4, mid + x1 - 0.4);
    const [x, z] = stand([from.x, from.z], [wide, Math.min(from.z + v.y * dt, NEAR - y0 - 0.2)]);
    this.#where.set(x, heightAt(z), z);
    const speed = dt > 0 ? Math.min(v.length(), Math.hypot(x - from.x, z - from.z) / dt) : 0;
    if (speed > 0.3) this.#facing = Math.atan2(v.x, v.y);
    else if (this.#who.wants !== null) this.#facing = this.#who.wants;
    const before = this.#turned;
    const turn = Math.atan2(Math.sin(this.#facing - this.#turned), Math.cos(this.#facing - this.#turned));
    this.#turned += turn * (1 - Math.exp(-dt * (speed > 0.3 ? 11 : 8)));
    this.#who.move(
      dt,
      {
        x,
        y: this.#where.y,
        z,
        facing: this.#turned,
        speed,
        turn: dt > 0 ? (this.#turned - before) / dt : 0,
      },
      { upright: this.#upright },
    );
  }
  #feel(dt: number) {
    const { at } = this;
    this.#circles.step(dt, at ? pads.indexOf(at) : -1, this.#o.calm);
    if (at !== this.#in && at) {
      this.#o.sound.play("tap");
      this.#o.onEnter?.(at);
    }
    this.#in = at;
    const f = this.#state?.floor;
    if (!f) return;
    const x = Math.floor(this.#where.x - leftOf(f));
    const y = Math.floor(NEAR - this.#where.z);
    const tile = isOn(f, x, y) ? `${x},${y}` : "";
    if (tile && tile !== this.#tile) this.#o.onStep?.(x, y);
    this.#tile = tile;
  }

  /** From how far the whole plan is seen between what lies over the picture, and how the picture is slid to be there. */
  #aim(): Eye {
    const { w, h } = this.#size;
    const { top, bottom, left, right } = this.#free;
    const { x0, x1, y0, y1 } = this.#plan.view;
    const [mx, mz] = this.#point([(x0 + x1) / 2, (y0 + y1) / 2]);
    const tilt = this.#tilt;
    const tan = Math.tan(MathUtils.degToRad(FOV / 2));
    const a = w / h;
    const corners = ([x0, x1] as const).flatMap((x) => ([y0, y1] as const).map((y) => [x, y] as const));
    const seen = (far: number) => {
      const at = corners.map(([x, y]) => {
        const [px, pz] = this.#point([x, y]);
        const back = pz - mz;
        const high = y > NEAR ? STAGE.top : 0;
        const deep = far - back * Math.cos(tilt) - high * Math.sin(tilt);
        return [
          (px - mx) / (deep * tan * a),
          (high * Math.cos(tilt) - back * Math.sin(tilt)) / (deep * tan),
        ] as const;
      });
      const xs = at.map((p) => p[0]);
      const ys = at.map((p) => p[1]);
      return { l: Math.min(...xs), r: Math.max(...xs), b: Math.min(...ys), t: Math.max(...ys) };
    };
    const room = { w: (2 * Math.max(60, w - left - right)) / w, h: (2 * Math.max(60, h - top - bottom)) / h };
    let [near, far] = [6, 90];
    for (let i = 0; i < 24; i++) {
      const mid = (near + far) / 2;
      const s = seen(mid);
      if (s.r - s.l <= room.w && s.t - s.b <= room.h) far = mid;
      else near = mid;
    }
    const s = seen(far);
    return [mx, mz, far, (left - right) / w - (s.l + s.r) / 2, (bottom - top) / h - (s.b + s.t) / 2];
  }
  #put([x, z, far, right, up]: Eye) {
    const c = this.#camera;
    const tilt = this.#tilt;
    c.fov = FOV;
    c.aspect = this.#size.w / this.#size.h;
    c.updateProjectionMatrix();
    c.projectionMatrix.elements[8] = -right;
    c.projectionMatrix.elements[9] = -up;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    c.position.set(x, far * Math.sin(tilt), z + far * Math.cos(tilt));
    c.rotation.set(-tilt, 0, 0);
    if (this.#away > 0.002) this.#lower(this.#away);
    c.updateMatrixWorld();
  }
  /** Brings the camera down to the people, by this much. */
  #lower(much: number) {
    const c = this.#camera;
    const k = MathUtils.smootherstep(much, 0, 1);
    const { at, to, fov } = this.#upright ? SHOW_EYE.up : SHOW_EYE.wide;
    const t = this.#show ?? 0;
    const from = c.quaternion.clone();
    c.position.lerp(new Vector3(at[0] + Math.sin(t * 0.55) * 1.6, at[1] + t * 0.12, at[2] - t * 0.16), k);
    const look = new PerspectiveCamera();
    look.position.copy(c.position);
    look.lookAt(to[0], to[1], to[2]);
    c.quaternion.copy(from).slerp(look.quaternion, k);
    // The picture is no longer slid to the side of what lies over it.
    const [, , , right, up] = this.#eye;
    c.fov = MathUtils.lerp(FOV, fov, k);
    c.updateProjectionMatrix();
    c.projectionMatrix.elements[8] = -right * (1 - k);
    c.projectionMatrix.elements[9] = -up * (1 - k);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }
  #fit() {
    const w = this.#canvas.clientWidth;
    const h = this.#canvas.clientHeight;
    if (!w || !h) return;
    const turned = this.#size.w < this.#size.h !== w < h;
    this.#size = { w, h };
    this.#gl.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.#gl.setSize(w, h, false);
    if (turned) this.#lay();
    this.#eye = this.#aim();
  }

  // ---- The page

  #down: [number, number] = [0, 0];
  #press = (e: PointerEvent) => {
    this.#down = [e.offsetX, e.offsetY];
  };
  #release = (e: PointerEvent) => {
    if (Math.hypot(e.offsetX - this.#down[0], e.offsetY - this.#down[1]) > 12) return;
    for (const p of this.#state?.pads ?? []) {
      const c = this.circle(p);
      if (c && Math.hypot((e.offsetX - c[0]) / c[2], (e.offsetY - c[1]) / c[3]) <= 0.55) this.#o.onPick?.(p);
    }
  };
  #lost = (e: Event) => {
    e.preventDefault();
    this.#o.onLost?.();
  };
  #hide = () => {
    if (document.hidden) {
      this.meter.rest();
      this.#stick.set(0, 0);
      this.#o.sound.sleep();
    }
    this.#last = 0;
  };
  dispose() {
    this.#dead = true;
    cancelAnimationFrame(this.#raf);
    this.#bin.abort();
    this.#resize.disconnect();
    document.removeEventListener("visibilitychange", this.#hide);
    this.#canvas.removeEventListener("webglcontextlost", this.#lost);
    this.#canvas.removeEventListener("pointerdown", this.#press);
    this.#canvas.removeEventListener("pointerup", this.#release);
    this.#stop();
    this.#who?.dispose();
    this.#circles?.dispose();
    this.#tiles.dispose();
    this.#beam.dispose();
    this.#endShow();
    this.#set.dispose();
    this.#dial.dispose();
    for (const b of Object.values(this.#drawings)) b.dispose();
    for (const { board } of this.#signs) board.dispose();
    this.#gl.dispose();
  }
}
