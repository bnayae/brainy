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
import { type Band, LAST, loadBand, type Member, type Spots } from "../band";
import { type Charge, characterById, type Player, summon } from "../characters";
import { Lacquer } from "../instruments";
import { Circles, RADIUS } from "../street/circles";
import { Meter, struggles } from "../street/meter";
import { qualities, savedLevel } from "../street/quality";
import type { Sound } from "../street/sound";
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
import { BEAT, BEFORE, SHOW } from "./shine";
import { Board, lengthOf, padDrawing } from "./signs";
import { Tiles } from "./tiles";

const RUN = 5.6;
const PUSH = 34;
const BRAKE = 26;
/** How far down the camera looks, upright and in a wide picture. */
const TILT = { up: 0.62, wide: 0.5 };
const FOV = 34;
/** The way of the camera in the show: it comes from behind the people, over their heads, and up to the band. */
const SHOW_EYE = {
  up: { from: [-1.6, 3, 14.6], till: [0.9, 2.7, 1.2], look: [0, 4.4, -9], end: [0, 3.0, -10], fov: 54 },
  wide: { from: [-2.4, 2.9, 14.4], till: [1.3, 2.5, 0.4], look: [0, 3.5, -9], end: [0, 2.7, -10], fov: 34 },
} as const;
/** Where the band stands: three on the squares, and the keyboard and the drums behind them. */
const BAND: Spots = {
  decoder: { x: 0, y: STAGE.top, z: -9.3, facing: 0 },
  runner: { x: -2.7, y: STAGE.top, z: -10.1, facing: 0.22 },
  surfer: { x: 2.7, y: STAGE.top, z: -10.1, facing: -0.22 },
  android: { x: -5.1, y: STAGE.top, z: -12.4, facing: 0.42 },
  builder: { x: 0, y: STAGE.top + 0.44, z: -13.5, facing: 0 },
};
/** Seconds after the stage is there, so that nothing stops while the first thing is read. */
const BAND_AFTER = 2.5;
/** Pictures a second in a show. With fewer, only two of the band play from then on. */
const SMOOTH = 26;
/** Pixels of the page: how high the length of a side is, and the dial. */
const SIGN = { most: 34, least: 26 };
const DIAL = { under: 136, beside: 104 };
const clamp = MathUtils.clamp;

export interface YardOptions {
  look: string;
  character?: string;
  /** Less motion was asked for. */
  calm: boolean;
  sound: Sound;
  /** One comes from another place, so the explorer runs in from the side. */
  arrive?: boolean;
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

const [v, w] = [new Vector3(), new Vector3()];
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
  /** How much this device can draw, as it was found out in the street. */
  #level = savedLevel();
  #scene = new Scene();
  #camera = new PerspectiveCamera(FOV, 1, 0.5, 400);
  #look: YardLook;
  #set: StageSet;
  #tiles: Tiles;
  #circles!: Circles;
  #drawings: Record<Pad, Board>;
  #signs: { board: Board; at: Tile; face: "near" | "far" | "left" | "right" }[] = [];
  #who!: Player;
  /** How the one who plays sets the amount and pours it. */
  #charge!: Charge;
  /** Light is being poured, so nobody is changed now. */
  #pouring = false;
  #aims = new Vector3();
  #state: YardState | null = null;
  #plan: Plan = planOf({ w: 4, h: 3 }, true);
  #where = new Vector3(0, 0, 4);
  #speed = new Vector2();
  #stick = new Vector2();
  #facing = Math.PI;
  #turned = Math.PI;
  #goal?: { x: number; z: number; done(): void };
  #in: Pad | null = null;
  /** On the way out, to another place. */
  #leaving = false;
  #tile = "";
  #eye: Eye = [0, -4, 20, 0, 0];
  /** Seconds since the show began, and how much of the camera is there. */
  #show: number | null = null;
  #away = 0;
  /** How far the camera has gone on its way to the band. */
  #along = 0;
  #music?: () => void;
  #band: Band | null = null;
  #lacquer: Lacquer;
  /** How many pictures the last show had, and for how long it was. */
  #seen = { frames: 0, seconds: 0 };
  #full = 0;
  #size = { w: 1, h: 1 };
  #free = { top: 60, bottom: 60, left: 0, right: 0, beside: false };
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
    this.#gl = new WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: "high-performance",
    });
    this.#gl.outputColorSpace = SRGBColorSpace;
    this.#set = new StageSet(this.#look);
    this.#lacquer = new Lacquer(this.#look.people);
    this.#tiles = new Tiles(this.#look.tiles, characterById(options.character).power.color);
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
    const id = characterById(this.#o.character).id;
    const [who] = await Promise.all([
      this.#summon(id, count),
      this.#set.load(count, signal, qualities[this.#level].map),
    ]);
    if (this.#dead) return who.dispose();
    this.#circles = new Circles(this.#look.street.circles, who.color, pads.length, false);
    this.#become(who);
    this.#scene.background = new Color(this.#look.haze);
    this.#scene.add(
      this.#set.group,
      this.#tiles.mesh,
      this.#circles.group,
      ...Object.values(this.#drawings).map((b) => b.mesh),
    );
    this.#fit();
    this.#o.onProgress?.(1);
    this.#raf = requestAnimationFrame(this.#tick);
    // Someone else was chosen while this one was on the way.
    if (characterById(this.#o.character).id !== id) void this.wear(this.#o.character);
    // A phone that couldn't draw the street well has the show without the players.
    if (this.#level !== 0) void this.wait(BAND_AFTER).then(() => this.#call());
  }
  #summon(id: string | undefined, onBytes?: (n: number) => void) {
    const { people } = this.#look;
    return summon(characterById(id), people, () => this.#o.calm, this.#bin.signal, onBytes);
  }
  /** From here on this one plays, with its own light. */
  #become(who: Player) {
    const old = this.#who as Player | undefined;
    this.#who = who;
    this.#charge = who.charge(this.#look.street.marks.sign.font);
    who.onSound = (name) => this.#o.sound.play(name);
    this.#circles.paint(who.color);
    this.#tiles.paint(who.color);
    this.#scene.add(who.group);
    if (this.#state) this.#ask(this.#state);
    old?.group.removeFromParent();
    old?.dispose();
  }
  /** Another character plays, in the same place and with the same floor. The one before stays until the new one is here. */
  async wear(id?: string): Promise<void> {
    this.#o.character = id;
    if (!this.#who || this.#dead) return;
    try {
      const who = await this.#summon(id);
      // What it looks like is got ready now, so that nothing stops when it comes.
      await this.#gl.compileAsync(who.group, this.#camera, this.#scene);
      while (this.#pouring && !this.#dead) await this.wait(0.1);
      // Meanwhile somebody else was chosen, or one went away.
      if (this.#dead || this.#o.character !== id) return who.dispose();
      this.#become(who);
      who.glad();
    } catch (e) {
      if (!this.#dead) console.warn("This character can't come:", e);
    }
  }
  /** Brings the band. Until it comes, and without it, the show is of light only. */
  async #call(members?: Member[]) {
    if (this.#dead) return;
    try {
      const band = await loadBand(this.#look.people, this.#lacquer, () => this.#o.calm, {
        spots: BAND,
        members,
        signal: this.#bin.signal,
      });
      if (this.#dead) return band.dispose();
      this.#band?.group.removeFromParent();
      this.#band?.dispose();
      this.#scene.add(band.group);
      // What it looks like is got ready now, and not when the show begins.
      await this.#gl.compileAsync(this.#scene, this.#camera);
      band.group.visible = false;
      this.#band = band;
    } catch (e) {
      if (!this.#dead) console.warn("The band can't come:", e);
    }
  }

  // ---- What it shows

  show(s: YardState) {
    const old = this.#state;
    const fresh = old?.id !== s.id;
    this.#state = s;
    this.#tiles.show(s, fresh);
    if (fresh) {
      this.#tiles.party(false);
      this.#endShow();
      this.#lay();
      if (!old && this.#o.arrive) this.#where.set(this.#outside, 0, this.#point(this.#plan.start)[1]);
      if (!this.#leaving) void this.#run(...this.#point(this.#plan.start));
    }
    if (fresh || old?.lengths !== s.lengths || old?.pads.length !== s.pads.length) this.#write();
    if (this.#charge) this.#ask(s);
  }
  #ask(s: YardState) {
    this.#charge.set(s.aiming);
    this.#charge.amount(s.amount, s.amount / 100, `${s.amount}`);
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
  /**
   * Where a length is along its side, and how far to its right it is written. The two sides of a missing corner share
   * its room: the one that goes across makes way for the other, and when there is no room for both, the other is
   * written on the floor side of its line.
   */
  #beside({ at, face }: { at: Tile; face: string }, out: number, high: number): [at: Tile, side: number] {
    const side = face === "left" ? -out : out;
    const { w, h, cut } = this.#state?.floor ?? { w: 1, h: 1 };
    if (
      !cut ||
      at[1] <= h - cut.h - 0.01 ||
      (at[1] < h && face === (cut.side === "right" ? "left" : "right"))
    )
      return [at, side];
    const away = cut.side === "right" ? 1 : -1;
    const corner = cut.side === "right" ? w - cut.w : cut.w;
    const need = out + high * 1.2;
    const tight = cut.w < need;
    if (at[1] === h - cut.h) return [tight ? at : [corner + away * Math.max(cut.w / 2, need), at[1]], side];
    if (at[1] < h) return tight ? [[at[0], h - cut.h * 0.64], -side] : [at, side];
    return [tight && w - cut.w > 2 ? [at[0] - away * (w - cut.w) * 0.13, h] : at, side];
  }
  /** The signs and the dial face the camera, and are as big as a finger on every screen. */
  #hang() {
    const tilt = this.#tilt;
    const zoom = this.#zoom;
    // Smaller where the tiles are small, or the lengths would cover them.
    const high = clamp(zoom * 0.95, SIGN.least, SIGN.most) / zoom;
    const left = this.#state ? leftOf(this.#state.floor) : 0;
    // They stand up, so on the ground they are moved until they are seen next to the line, and not over the tiles.
    const [sin, cos] = [Math.sin(tilt), Math.cos(tilt)];
    const [out, off, rise] = [0.16 + high * 0.62, (high * 0.5 + 0.12) / sin, ((high / 2) * cos * cos) / sin];
    for (const sign of this.#signs) {
      const { board, face } = sign;
      const [at, side] = this.#beside(sign, out, high);
      const [dx, dy] = { near: [0, -off], far: [0, off], left: [side, 0], right: [side, 0] }[face];
      board.mesh.scale.setScalar(high);
      board.mesh.material.opacity = 1 - this.#away;
      board.mesh.visible = this.#away < 0.98;
      board.mesh.rotation.x = -tilt;
      board.mesh.position.set(
        left + at[0] + (dx as number),
        STAGE.top + 0.05 + (high / 2) * Math.cos(tilt),
        NEAR - at[1] - (dy as number) + rise,
      );
    }
    // The dial stands under her circle. In a wide picture it is beside the floor, and in a short upright one beside her
    // circle, on the side with no other circle.
    const { dial } = this.#charge;
    const { top, bottom, left: l, right: r, beside } = this.#free;
    const size = Math.min(beside ? DIAL.beside : DIAL.under, this.#size.h * 0.36);
    const { w: wide, h: tall } = this.#size;
    const under = this.#upright ? this.circle("aim") : null;
    const [x, z] = this.#point(this.#plan.dial);
    const other = this.#state?.pads.includes("split") ? -wide : wide;
    const [px, py] = !under
      ? this.#project(x, z)
      : beside
        ? [other, under[1]]
        : [under[0], under[1] + under[3] / 2 + size / 2 + 6];
    const edge = this.#upright ? 8 : 0;
    const to = [
      clamp(px, l + edge + size / 2, wide - r - edge - size / 2),
      under && !beside ? py : clamp(py, top + size / 2, tall - bottom - size / 2),
    ] as const;
    const at = v.copy(dial.at).applyMatrix4(this.#camera.matrixWorldInverse);
    const scale = tall / 2 / Math.tan(MathUtils.degToRad(this.#camera.fov / 2)) / Math.max(1, -at.z);
    const from = w.copy(dial.at).project(this.#camera);
    dial.beside = [
      (to[0] - ((from.x + 1) / 2) * wide) / scale / dial.tall,
      (((1 - from.y) / 2) * tall - to[1]) / scale / dial.tall,
    ];
    dial.size = size / scale / dial.tall;
  }

  // ---- What happens

  /**
   * The place where the explorer stands, or null. On the way to somewhere else it doesn't count, and also not while they
   * still turn around inside it: they would run out of it for a moment, and what is pressed then would be lost.
   */
  get at(): Pad | null {
    const s = this.#state;
    const to = this.#goal;
    const [dx, dz] = to ? [to.x - this.#where.x, to.z - this.#where.z] : [0, 0];
    if (this.#speed.x * dx + this.#speed.y * dz < 0) return null;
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
  /** Runs out of the picture, to the side where the street is. */
  async leave() {
    if (this.#leaving) return;
    this.#leaving = true;
    this.#endShow();
    this.#stick.set(0, 0);
    const z = this.#point(this.#plan.start)[1];
    if (!this.#o.calm) await Promise.race([this.#run(this.#outside, z), this.wait(4)]);
  }
  /** A place on the ground that is just out of the picture. */
  get #outside() {
    return this.#middle + this.#size.w / 2 / this.#zoom + 1.6;
  }
  setStick(x: number, y: number) {
    if (this.#leaving) return;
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
    this.#charge.beam(this.#aims);
  }
  /** Gets ready to pour on a place on the ground, and turns the ray on. */
  async #ray(first: Tile) {
    this.#pouring = true;
    this.#o.sound.quiet(false);
    this.#onto(first);
    this.#o.sound.play("throw");
    for (let i = 0; i < 30 && !this.#dead && !this.#charge.there; i++) await this.wait(0.04);
  }
  #rest() {
    this.#pouring = false;
    if (!this.#dead) this.#charge.beam(null);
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
    this.#show = -BEFORE;
    this.#seen = { frames: 0, seconds: 0 };
    void this.#band?.start();
    const { mixer } = this.#o.sound;
    if (mixer) this.#music = play(mixer.context, mixer.out, this.#state?.id ?? 0);
    const mine = this.#state?.id;
    let shots = 0;
    while (!this.#dead && this.#show !== null && this.#state?.id === mine) {
      const t = this.#show;
      if (t > SHOW + 0.5) {
        this.#endShow(true);
        // Two of them instead of five, where five are too many.
        const { frames, seconds } = this.#seen;
        if (this.#band && seconds > 2 && frames / seconds < SMOOTH) await this.#call(this.#two);
        return;
      }
      if (t >= (shots ? BEAT * LAST : 0) && shots < 2) {
        shots++;
        this.#set.fire();
      }
      await this.wait(0.08);
    }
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
  setInsets(top: number, bottom: number, left = 0, right = left, beside = false) {
    this.#free = { top, bottom, left, right, beside };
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
    this.#gather(dt);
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
    this.#hang();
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

  /** Whoever plays the game, and the drums. */
  get #two(): Member[] {
    const me = characterById(this.#o.character).id as Member;
    return me === "builder" ? ["decoder", me] : [me, "builder"];
  }
  /** Whoever plays the game is in the band too, so in the show they are never in two places. */
  #gather(dt: number) {
    const band = this.#band;
    if (!band) return;
    const there = this.#away > 0.42;
    band.group.visible = there;
    this.#who.group.visible = !there;
    this.#set.kit(!there);
    if (this.#show !== null || there) band.move(dt);
    if (this.#show !== null && dt > 0) {
      this.#seen.frames++;
      this.#seen.seconds += dt;
    }
  }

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
    // Who runs in from the side, or out to it, isn't stopped where the others are.
    const most = this.#leaving ? Infinity : Math.max(from.x, mid + x1 - 0.4);
    const wide = clamp(from.x + v.x * dt, mid + x0 + 0.4, most);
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
    const { bottom, left, right } = this.#free;
    // The lengths on the far sides are above the floor.
    const top = this.#free.top + (this.#state?.lengths.some((l) => l.face === "far") ? SIGN.most + 6 : 0);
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
    const way = this.#upright ? SHOW_EYE.up : SHOW_EYE.wide;
    if (this.#show !== null) this.#along = MathUtils.smoothstep(this.#show, 0.2, SHOW - 0.6);
    const u = this.#along;
    const from = c.quaternion.clone();
    const eye = new Vector3().fromArray(way.from).lerp(v.fromArray(way.till), u);
    eye.x += Math.sin(u * Math.PI) * 1.4;
    c.position.lerp(eye, k);
    const look = new PerspectiveCamera();
    look.position.copy(c.position);
    look.lookAt(w.fromArray(way.look).lerp(new Vector3().fromArray(way.end), u));
    c.quaternion.copy(from).slerp(look.quaternion, k);
    // The picture is no longer slid to the side of what lies over it.
    const [, , , right, up] = this.#eye;
    c.fov = MathUtils.lerp(FOV, way.fov, k);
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
    this.#gl.setPixelRatio(Math.min(devicePixelRatio, qualities[this.#level].pixels));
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
    this.#endShow();
    this.#set.dispose();
    this.#band?.dispose();
    this.#lacquer.dispose();
    for (const b of Object.values(this.#drawings)) b.dispose();
    for (const { board } of this.#signs) board.dispose();
    this.#gl.dispose();
  }
}
