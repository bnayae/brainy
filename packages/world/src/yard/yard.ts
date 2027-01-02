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
import { build } from "../ahead";
import { type Charge, characterById, type Player, summon } from "../characters";
import { learn } from "../characters/learn";
import { Warm } from "../characters/warm";
import { pacer } from "../pace";
import { AFTER, Circles, RADIUS } from "../street/circles";
import { type Fine, fineOf } from "../street/fine";
import { Meter } from "../street/meter";
import { qualities, savedLevel } from "../street/quality";
import type { Sound } from "../street/sound";
import type { View } from "./film";
import { isOn, type Pad, type Plan, pads, type Tile, wayPads, type YardState } from "./ground";
import type { Led, Visit } from "./host";
import { Board, lengthOf, postOf } from "./signs";
import type { Site, SiteOptions } from "./site";
import { Trace } from "./trace";
import { Ways } from "./ways";

const RUN = 5.6;
const PUSH = 34;
const BRAKE = 26;
/** Pixels of the page: how high the length of a side is, and the dial. */
const SIGN = { most: 34, least: 26 };
/** The sign to another place, in metres: how high it is, and how wide for its height. */
const POST = { high: 1.55, wide: 0.86 };
/** From how far somebody who lives here can be given something, in metres. */
const BESIDE = 1.15;
/** How close to the edge of the picture one walks before it goes along, in metres. */
const ASIDE = 1.6;
const DIAL = { under: 136, beside: 104 };
const clamp = MathUtils.clamp;
/** How far the camera has gone to the band, from 0 to 1. In a long show it goes there, back over the people, and again. */
const LEG = 8;
const along = (t: number, seconds: number) =>
  seconds <= LEG
    ? MathUtils.smoothstep(t, 0.2, seconds - 0.6)
    : 0.5 - 0.5 * Math.cos((Math.PI * Math.max(0, t - 0.2)) / LEG);

export interface YardOptions {
  look: string;
  /** What stands there. */
  site(options: SiteOptions): Site;
  character?: string;
  /** Less motion was asked for. */
  calm: boolean;
  sound: Sound;
  /** One comes from another place, so the explorer runs in from its side: 1 from the right, and -1 from the left. */
  arrive?: 1 | -1;
  /** The words on a sign that leads to another place, to the left. */
  sign?: string;
  onProgress?(share: number): void;
  /** A place on the ground was pressed in the picture itself. */
  onPick?(pad: Pad): void;
  /** The explorer came to a place. */
  onEnter?(pad: Pad): void;
  /** The explorer walks over a tile of the floor. */
  onStep?(x: number, y: number): void;
  onLost?(): void;
}
/**
 * How a visit ended. `whole`: it wasn't left in the middle. `at`: where the thing that the explorer holds then is on the
 * screen, from its middle, and how high it is, in pixels.
 */
export interface Given {
  whole: boolean;
  at?: readonly [x: number, y: number, high: number];
}
/** What the camera does now. It goes from one to another softly. */
type Eye = [x: number, z: number, far: number, right: number, up: number];

const [v, w] = [new Vector3(), new Vector3()];
/**
 * A place in the open with a floor in whole metres, and an explorer. It doesn't know what is asked, and only shows what
 * it is told (ground.ts). What stands there, and what its floor is made of, belongs to its site (site.ts).
 */
export class Yard {
  readonly meter = new Meter();
  #o: YardOptions;
  #canvas: HTMLCanvasElement;
  #gl: WebGLRenderer;
  /** How much this device can draw, as it was found out in the street. */
  #level = savedLevel();
  readonly #fine: Fine;
  #scene = new Scene();
  #camera = new PerspectiveCamera(34, 1, 0.5, 400);
  #site: Site;
  #circles!: Circles;
  #drawings: Partial<Record<Pad, Board>>;
  /** `wide`: how much wider than high it is, when more is written on it than the length. */
  /** The lengths are other ones now, and wait until what they belong to is there. And how much they are seen. */
  #late = false;
  #told = 1;
  #trace: Trace;
  #ways: Ways;
  #signs: { board: Board; at: Tile; face: "near" | "far" | "left" | "right"; wide: number; big: number }[] =
    [];
  #post?: Board;
  #who!: Player;
  readonly #warm = new Warm();
  /** How the one who plays sets the amount and pours it. */
  #charge!: Charge;
  /** Something is being poured, so nobody is changed now. */
  #pouring = false;
  #aims = new Vector3();
  #state: YardState | null = null;
  #plan: Plan;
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
  /** The circles of this floor, also those that have faded since. */
  #painted: readonly Pad[] = [];
  #eye: Eye = [0, -4, 20, 0, 0];
  /** Seconds since the show began, and how much of the camera is there. */
  #show: number | null = null;
  #away = 0;
  /** Where the camera is in the show, or was when it ended. */
  #film: View | null = null;
  #size = { w: 1, h: 1 };
  /** What happens now with somebody who lives here, and who waits for its end. */
  #visit: { is: Visit; done(end: Given): void } | null = null;
  /** The size that the camera was last set for. */
  #set?: { w: number; h: number };
  #free = { top: 60, bottom: 60, left: 0, right: 0, beside: false };
  #raf = 0;
  #last = 0;
  /** Something covers all of it. */
  #rests = false;
  #dead = false;
  #resize: ResizeObserver;
  #bin = new AbortController();
  /** Called after every frame, for what lies over the picture. */
  onFrame?: () => void;

  constructor(canvas: HTMLCanvasElement, options: YardOptions) {
    this.#canvas = canvas;
    this.#o = options;
    const who = characterById(options.character);
    this.#site = options.site({
      look: options.look,
      light: who.power.color,
      who: who.id,
      calm: options.calm,
      level: this.#level,
    });
    this.#plan = this.#site.planOf({ w: 4, h: 3 }, true);
    this.#gl = new WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: "high-performance",
    });
    this.#gl.outputColorSpace = SRGBColorSpace;
    this.#fine = fineOf(canvas, this.#gl.getContext(), { level: this.#level, adapt: true });
    const { line, fill } = this.#site.pad;
    const { inked } = this.#site.street.circles;
    this.#trace = new Trace(inked);
    this.#ways = new Ways(
      inked
        ? { inked, line: "#000000", full: "#000000", empty: "#ffffff" }
        : { inked, line: "#ffffff", full: "#f4b92f", empty: "#2a2350" },
      this.#site.street.marks,
    );
    this.#drawings = Object.fromEntries(
      pads.flatMap((p) => {
        const drawing = this.#site.drawings[p];
        if (!drawing) return [];
        const b = new Board(256, 256, 1.5);
        b.draw(drawing(line, fill));
        b.mesh.rotation.x = -Math.PI / 2;
        b.mesh.scale.setScalar(1.18);
        b.mesh.material.polygonOffset = true;
        b.mesh.material.polygonOffsetFactor = -3;
        b.mesh.material.polygonOffsetUnits = -3;
        return [[p, b] as const];
      }),
    );
    canvas.addEventListener("webglcontextlost", this.#lost);
    canvas.addEventListener("pointerdown", this.#press);
    canvas.addEventListener("pointerup", this.#release);
    document.addEventListener("visibilitychange", this.#hide);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(canvas);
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
    const all = this.#site.weight + 900_000;
    let have = 0;
    const count = (n: number) => {
      have += n;
      this.#o.onProgress?.(Math.min(0.97, have / all));
    };
    const { signal } = this.#bin;
    const id = characterById(this.#o.character).id;
    const [who] = await Promise.all([
      this.#summon(id, count),
      this.#site.load(count, signal, qualities[this.#level].map),
    ]);
    if (this.#dead) return who.dispose();
    const { circles } = this.#site.street;
    // All the ways have the same colour, so none of them looks like the right one.
    const fill = pads.map(
      (p, i) => circles.fill[p.startsWith("way") ? 0 : i % circles.fill.length] as string,
    );
    this.#circles = new Circles({ ...circles, fill }, who.color, pads.length, false);
    this.#circles.next = this.#state?.next ? pads.indexOf(this.#state.next) : -1;
    pads.forEach((p, i) => {
      this.#circles.show(i, !!this.#state?.pads.includes(p), true);
    });
    this.#become(who);
    this.#scene.background = new Color(this.#site.haze);
    this.#scene.add(
      this.#site.group,
      this.#circles.group,
      ...Object.values(this.#drawings).map((b) => b.mesh),
      this.#trace.mesh,
      this.#ways.group,
    );
    if (this.#o.sign) {
      const { circles, marks } = this.#site.street;
      this.#post = new Board(POST.wide * 320, 320, 1.8);
      this.#post.draw(postOf(this.#o.sign, circles.inked, marks.sign.font));
      this.#scene.add(this.#post.mesh);
    }
    this.#fit();
    this.#site.ready?.(this.#gl);
    // Every program of the graphics chip is built now, also of what is hidden: later each one would stop the game.
    await this.#gl.compileAsync(this.#scene, this.#camera);
    if (this.#dead) return;
    // The first picture takes the longest, so it is drawn before anyone is told that the place is there.
    this.#tick(performance.now());
    this.#o.onProgress?.(1);
    void this.#learn(who);
    // Someone else was chosen while this one was on the way.
    if (characterById(this.#o.character).id !== id) void this.wear(this.#o.character);
    void this.#site.settle?.(this.#gl, this.#scene, this.#camera);
  }
  #summon(id: string | undefined, onBytes?: (n: number) => void) {
    return summon(characterById(id), this.#site.people, () => this.#o.calm, this.#bin.signal, onBytes);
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
      busy: () => !!this.#pouring,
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
    this.#charge = who.charge(this.#site.street.marks.sign.font);
    who.onSound = (name) => this.#o.sound.play(name);
    this.#circles.paint(who.color);
    this.#site.wear(characterById(this.#o.character).id, who.color);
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
      who.charge(this.#site.street.marks.sign.font);
      // What it looks like is got ready now, so that nothing stops when it comes.
      await this.#gl.compileAsync(who.group, this.#camera, this.#scene);
      while ((this.#pouring || this.#visit) && !this.#dead) await this.wait(0.1);
      // Meanwhile somebody else was chosen, or one went away.
      if (this.#dead || this.#o.character !== id) return who.dispose();
      this.#become(who);
      void this.#learn(who);
      who.glad();
    } catch (e) {
      if (!this.#dead) console.warn("This character can't come:", e);
    }
  }

  // ---- What it shows

  show(s: YardState) {
    const old = this.#state;
    const fresh = old?.id !== s.id;
    this.#state = s;
    if (fresh) {
      this.#visit?.is.leave();
      this.#endShow();
      this.#left = null;
    }
    this.#painted = fresh ? s.pads : pads.filter((p) => this.#painted.includes(p) || s.pads.includes(p));
    pads.forEach((p, i) => {
      this.#circles?.show(i, s.pads.includes(p), fresh);
    });
    this.#site.show(s, fresh);
    if (fresh || old?.floor.far !== s.floor.far) this.#lay();
    if (fresh) {
      const { from } = this.#site;
      if (!old && from) this.#where.set(from[0], 0, from[1]);
      if (!old && this.#o.arrive)
        this.#where.set(this.#outside(this.#o.arrive), 0, this.#point(this.#plan.start)[1]);
      if (!this.#leaving) void this.#run(...this.#point(this.#plan.start));
    }
    const left = this.#site.leftOf(s.floor);
    this.#trace.show(s.trace, ([x, y]) => [left + x, this.#site.near - y], this.#site.top + 0.03, fresh);
    const chose = this.#ways.here;
    this.#ways.show(s.ways ?? []);
    s.ways?.forEach((w, i) => {
      this.#circles?.shut(pads.indexOf(wayPads[i] as Pad), w.wrong);
    });
    // The ways come up around whoever plays, and one has to go to one of them.
    if (this.#ways.here && !chose) {
      const [a, b] = [this.#plan.pads.way1, this.#plan.pads.way2];
      void this.#run(...this.#point([(a[0] + b[0]) / 2, a[1]]));
    }
    if (this.#circles) this.#circles.next = s.next ? pads.indexOf(s.next) : -1;
    if (fresh || old?.pads.length !== s.pads.length) this.#write();
    else if (old?.lengths !== s.lengths) {
      this.#late = !!this.#site.moving;
      if (!this.#late) this.#write();
    }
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
    this.#plan = this.#site.planOf(s.floor, this.#upright, this.#size.w);
    pads.forEach((p, i) => {
      const [x, z] = this.#point(this.#plan.pads[p]);
      const there = this.#painted.includes(p);
      this.#circles?.place(i, x, there ? z : 1e4);
      const mesh = this.#drawings[p]?.mesh;
      mesh?.position.set(x, 0.02, z);
      if (mesh) mesh.visible = there;
    });
    if (this.#post && this.#plan.sign) {
      const [x, z] = this.#point(this.#plan.sign);
      this.#post.mesh.position.set(x, 0, z);
    }
  }
  /** The lengths of the sides. */
  #write() {
    this.#late = false;
    for (const { board } of this.#signs) {
      this.#scene.remove(board.mesh);
      board.dispose();
    }
    const s = this.#state;
    this.#signs = (s?.lengths ?? []).map(({ from, to, long, less, face }) => {
      const board = new Board(less ? 250 : 128, 104, 6);
      const text = less ? `${long} − 1` : `${long}`;
      board.draw(this.#site.length?.(text) ?? lengthOf(text, this.#site.street.marks));
      this.#scene.add(board.mesh);
      return {
        board,
        face,
        wide: less ? 250 / 104 : 0,
        big: 0,
        at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2],
      };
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
    const left = this.#state ? this.#site.leftOf(this.#state.floor) : 0;
    // They stand up, so on the ground they are moved until they are seen next to the line, and not over the tiles.
    const [sin, cos] = [Math.sin(tilt), Math.cos(tilt)];
    const [out, off, rise] = [0.16 + high * 0.62, (high * 0.5 + 0.12) / sin, ((high / 2) * cos * cos) / sin];
    for (const sign of this.#signs) {
      const { board, face, wide } = sign;
      const [at, side] = this.#beside(sign, out + (wide && ((wide - 1.23) / 2) * high), high);
      // An arrow along this side has its place between the ground and the sign.
      const room = this.#trace.marks.some((m) => m.side === face) ? 0.28 * Math.sign(side) : 0;
      const [dx, dy] = { near: [0, -off], far: [0, off], left: [side + room, 0], right: [side + room, 0] }[
        face
      ];
      // The number of the line that is drawn now grows for that moment.
      const now = this.#trace.marks[this.#trace.now]?.side === face ? 1 : 0;
      sign.big += (now - sign.big) * 0.16;
      board.mesh.scale.setScalar(high * (1 + 0.32 * sign.big));
      const seen = (1 - this.#away) * this.#told;
      board.mesh.material.opacity = seen;
      board.mesh.visible = seen > 0.02;
      board.mesh.rotation.x = -tilt;
      board.mesh.position.set(
        left + at[0] + (dx as number),
        this.#site.top + 0.05 + (high / 2) * Math.cos(tilt),
        this.#site.near - at[1] - (dy as number) + rise,
      );
    }
    // The dial stands under her circle. In a wide picture it is beside the floor, and in a short upright one beside her
    // circle, on the side with no other circle.
    if (this.#post) {
      // It stands on its foot, and turns to whoever looks.
      const { mesh } = this.#post;
      const near = this.bySign ? 1.08 : 1;
      mesh.rotation.x = -tilt * 0.6;
      mesh.scale.setScalar(POST.high * near);
      mesh.position.y = (POST.high * near * Math.cos(tilt * 0.6)) / 2;
      mesh.material.opacity = 1 - this.#away;
    }
    const { dial } = this.#charge;
    const { top, bottom, left: l, right: r, beside } = this.#free;
    const size = Math.min(beside ? DIAL.beside : DIAL.under, this.#size.h * 0.36);
    const { w: wide, h: tall } = this.#size;
    const under = this.#upright ? this.circle("aim") : null;
    const [x, z] = this.#point(this.#plan.dial);
    const aside = this.#plan.beside && this.#project(...this.#point(this.#plan.beside));
    const other = this.#state?.pads.includes("split") ? -wide : wide;
    const [px, py] = !under
      ? this.#project(x, z)
      : beside
        ? (aside ?? [other, under[1]])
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
    if (to && this.#speed.x * (to.x - this.#where.x) + this.#speed.y * (to.z - this.#where.z) < 0)
      return null;
    return (
      s?.pads.find((p) => {
        const [x, z] = this.#point(this.#plan.pads[p]);
        return (
          Math.hypot(x - this.#where.x, z - this.#where.z) <= this.#round(p) &&
          (!to || Math.hypot(x - to.x, z - to.z) <= this.#round(p))
        );
      }) ?? null
    );
  }
  /**
   * The place where a press of the action counts: also one that the explorer ran out of just now, because a hand is slower
   * than the feet. On the way to somewhere else it is over, but not while they turn around inside it to come nearer to its
   * middle.
   */
  get within(): Pad | null {
    const { at } = this;
    if (at || !this.#left || this.#left.since > AFTER) return at;
    const { pad } = this.#left;
    if (!this.#state?.pads.includes(pad)) return null;
    const [x, z] = this.#point(this.#plan.pads[pad]);
    const to = this.#goal;
    return !to || Math.hypot(x - to.x, z - to.z) <= this.#round(pad) ? pad : null;
  }
  /** Metres from the middle of a circle to its line: those of the ways are bigger where there is room. */
  #round(pad: Pad) {
    return RADIUS * ((wayPads as readonly Pad[]).includes(pad) ? this.#big : 1);
  }
  get #big() {
    const { way0, way2 } = this.#plan.pads;
    const apart = (way2[0] - way0[0]) / 2;
    // The other way round of `inRow`.
    return Math.min(1.5, Math.max(1, apart / 2.3));
  }
  approach(pad: Pad) {
    void this.#run(...this.#point(this.#plan.pads[pad]));
  }
  beckon() {
    this.#ways.beckon();
    this.#circles?.beckon();
  }
  /** Whether the explorer came to the sign to another place, and isn't only passing by. */
  get bySign(): boolean {
    const { sign } = this.#plan;
    if (!this.#post || !sign || this.#goal) return false;
    const [x, z] = this.#point(sign);
    return Math.hypot(x - this.#where.x, z - this.#where.z) <= RADIUS * 1.2;
  }
  /** The sign as it is seen: its middle, and how wide and high. Null while the camera is with the band. */
  sign(): [x: number, y: number, w: number, h: number] | null {
    const { sign } = this.#plan;
    if (!this.#post || !sign || this.#away > 0.3) return null;
    const [x, z] = this.#point(sign);
    const [px, py] = this.#project(x, z);
    const high = this.#project(x, z, POST.high)[1];
    return [px, (py + high) / 2, this.#project(x + POST.high * POST.wide, z)[0] - px, py - high];
  }
  // ---- Somebody who lives here

  /** Whether the explorer stands beside them, and isn't only passing by. */
  get byHost(): boolean {
    const { host } = this.#site;
    if (!host || this.#goal || this.#visit) return false;
    return Math.hypot(host.at[0] - this.#where.x, host.at[1] - this.#where.z) <= BESIDE;
  }
  /** They as they are seen: the middle, and how wide and high. Null while the camera is somewhere else. */
  host(): [x: number, y: number, w: number, h: number] | null {
    const { host } = this.#site;
    if (!host || this.#away > 0.3) return null;
    const { at, wide, high } = host.seen;
    const [x, y] = this.#project(at[0], at[2], at[1]);
    if (x < 0 || x > this.#size.w) return null;
    return [x, y, wide * this.#zoom, high * this.#zoom];
  }
  /** Goes to them, and answers whether the explorer is there now, or went somewhere else. */
  async toHost(): Promise<boolean> {
    const { host } = this.#site;
    if (this.#leaving) return false;
    if (!host) return true;
    await this.#run(...host.at);
    return this.byHost;
  }
  /** Gives them something. `took` is said when it isn't in the hand any more. Walking away ends it. */
  give(what: string, took: () => void): Promise<Given> {
    const { host } = this.#site;
    if (this.#dead || this.#leaving || this.#visit) return Promise.resolve({ whole: false });
    // Without them, and for whoever asked for less motion, it is done at once.
    if (!host || this.#o.calm) {
      took();
      return Promise.resolve({ whole: true });
    }
    this.hush();
    this.#stop();
    this.#stick.set(0, 0);
    return new Promise((done) => {
      this.#visit = { is: host.give(what, this.#who, took), done };
    });
  }
  /** Something happens with them now. */
  get visits() {
    return !!this.#visit;
  }
  /** Leads the explorer. Null when nobody does. */
  #lead(dt: number): Led | null {
    const { is, done } = this.#visit ?? {};
    const led = is?.step(dt);
    if (led || !is) return led ?? null;
    this.#visit = null;
    const { holds } = is;
    if (!holds) done?.({ whole: false });
    else {
      const [foot, top] = holds.map((p) => this.#project(p.x, p.z, p.y)) as [
        [number, number],
        [number, number],
      ];
      done?.({ whole: true, at: [foot[0], (foot[1] + top[1]) / 2, foot[1] - top[1]] });
    }
    return null;
  }
  #endVisit() {
    const visit = this.#visit;
    if (!visit) return;
    this.#visit = null;
    visit.is.dispose();
    visit.done({ whole: false });
  }

  /** Where the floor and what grows on it are seen, in pixels: from the left, the top, the right and the bottom. */
  ground(): [left: number, top: number, right: number, bottom: number] {
    const { w, h, part, far } = this.#state?.floor ?? { w: 1, h: 1 };
    // Of a big floor only what is asked about now.
    const { x0, x1, y0, y1 } = (!far && part) || { x0: 0, x1: w, y0: 0, y1: h };
    const at = [x0 - w / 2, x1 - w / 2].flatMap((x) =>
      [
        [y0, 0],
        [y1, this.#site.grows ?? 0],
      ].map(([y, up]) => {
        const [px, pz] = this.#point([x, y as number]);
        return this.#project(px, pz, this.#site.top + (up as number));
      }),
    );
    const [xs, ys] = [at.map((p) => p[0]), at.map((p) => p[1])];
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round) as [
      number,
      number,
      number,
      number,
    ];
  }
  /** A place on the screen a little over the head of whoever plays, in pixels. */
  beside(): [x: number, y: number] {
    return this.#project(this.#where.x + 0.35, this.#where.z, this.#where.y + 2.1);
  }
  /** Where whoever plays stands on the screen, in pixels. */
  who(): [x: number, y: number] {
    return this.#project(this.#where.x, this.#where.z).map(Math.round) as [number, number];
  }
  /** Runs out of the picture, to the right or to the left. */
  async leave(side: 1 | -1 = 1) {
    if (this.#leaving) return;
    this.#leaving = true;
    this.#visit?.is.leave();
    this.#endShow();
    this.#stick.set(0, 0);
    const z = this.#point(this.#plan.start)[1];
    if (!this.#o.calm) await Promise.race([this.#run(this.#outside(side), z), this.wait(4)]);
  }
  /** A place on the ground that is just out of the picture. */
  #outside(side: 1 | -1) {
    return this.#middle + side * (this.#size.w / 2 / this.#zoom + 1.6);
  }
  setStick(x: number, y: number) {
    if (this.#leaving) return;
    if (this.#visit && Math.hypot(x, y) > 0.3) this.#visit.is.leave();
    this.#stick.set(x, y);
    if (this.#stick.lengthSq() > 1) this.#stick.normalize();
    if (this.#stick.lengthSq() > 0.02) this.#stop();
  }
  #stop() {
    const { done } = this.#goal ?? {};
    this.#goal = undefined;
    done?.();
  }
  /** The ray falls on a tile, or anywhere between tiles. While a floor is filled it may go to where it all comes from. */
  #onto([x, y]: Tile, filling = false, own = false) {
    if (filling && this.#site.source) {
      this.#aims.copy(this.#site.source);
      return this.#charge.beam(this.#aims, true);
    }
    const left = this.#state ? this.#site.leftOf(this.#state.floor) : 0;
    this.#aims.set(left + x, this.#site.top + 0.05, this.#site.near - y);
    this.#charge.beam(this.#aims, false, own);
  }
  /** Gets ready to pour on a place on the ground, and turns the ray on. */
  async #ray(first: Tile, filling = false, own = false) {
    this.#pouring = true;
    this.#o.sound.quiet(false);
    this.#onto(first, filling, own);
    this.#o.sound.play("throw");
    // A slow device takes longer, and no tile lights up before the light is there.
    for (let i = 0; i < 75 && !this.#dead && !this.#charge.there; i++) await this.wait(0.04);
  }
  #rest() {
    this.#pouring = false;
    if (!this.#dead) this.#charge.beam(null);
  }
  /** Moves the ray along a line on the ground, and the tiles under it shine for a moment. */
  async sweep(from: Tile, to: Tile) {
    // This one shows a line, so it is the ray.
    await this.#ray(from, false, true);
    const long = Math.max(1, Math.hypot(to[0] - from[0], to[1] - from[1]));
    const n = Math.ceil(long * 2);
    const mine = this.#state?.id;
    for (let i = 0; i <= n && !this.#dead && this.#state?.id === mine; i++) {
      const at: Tile = [from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n];
      this.#onto(at);
      this.#site.spark([Math.floor(at[0]), Math.floor(at[1])]);
      if (i % 2 && !this.#o.calm) this.#o.sound.play("tap");
      await this.wait(this.#o.calm ? 0 : 0.055);
    }
    this.#rest();
  }
  /** The ray fills the ground, tile after tile. With `around`, it first runs around the floor like a fence. */
  async pour(lit: readonly Tile[], all_: readonly Tile[], around: readonly Tile[]) {
    // What doesn't fall on the ground of the game isn't seen.
    const { floor } = this.#state ?? { floor: { w: 4, h: 3 } };
    // Another floor may come in the middle, and what was sent doesn't fall on it.
    const mine = this.#state?.id;
    const gone = () => this.#dead || this.#leaving || this.#state?.id !== mine;
    const spilled = all_.filter((t) => this.#site.holds(floor, t));
    const all = [...lit.map((t) => [t, true] as const), ...spilled.map((t) => [t, false] as const)];
    const middle = ([x, y]: Tile): Tile => [x + 0.5, y + 0.5];
    const first = (this.#o.calm ? undefined : around[0]) ?? all[0]?.[0];
    if (first) await this.#ray(middle(first), true);
    if (!this.#o.calm)
      for (const t of around) {
        if (gone()) return this.#rest();
        this.#onto(middle(t), true);
        this.#site.spark(t);
        await this.wait(0.9 / around.length);
      }
    const each = Math.min(0.085, 2.6 / all.length);
    let heard = 0;
    for (const [i, [t, inside]] of all.entries()) {
      if (gone()) return this.#rest();
      this.#onto(middle(t), true);
      this.#site.light(t, inside);
      if (this.#o.calm) continue;
      if (i * each >= heard) {
        this.#o.sound.play(this.#site.drop[inside ? "inside" : "outside"]);
        heard += 0.075;
      }
      await this.wait(each);
    }
    this.#rest();
    await this.wait(0.35);
  }
  /** The show, and the camera goes down to see it. Ends when it is over, or when it is left. */
  async celebrate(): Promise<void> {
    // Whoever left while the light still came doesn't hear a show from afar.
    if (this.#dead || this.#leaving || this.#rests) return;
    const { before } = this.#site.party;
    this.#who?.cheer();
    this.#show = -before;
    this.#site.begin(this.#o.sound, this.#state?.id ?? 0);
    // How long it is depends on the music, so it is known only now.
    const { seconds } = this.#site.party;
    const mine = this.#state?.id;
    while (!this.#dead && this.#show !== null && this.#state?.id === mine) {
      if (this.#show > seconds + 0.5) return this.#endShow(true);
      this.#site.during?.(this.#show);
      await this.wait(0.08);
    }
  }
  /** One goes on before the show ended: the music stops, and the camera comes back. */
  hush() {
    if (this.#show !== null) this.#endShow();
  }
  /** Stands still, silent and without drawing, as long as something covers all of it, such as the map. */
  rest(on: boolean) {
    if (this.#rests === on) return;
    this.#rests = on;
    if (on) {
      this.hush();
      this.#stick.set(0, 0);
    }
    if (!this.#raf || this.#dead) return;
    cancelAnimationFrame(this.#raf);
    this.meter.rest();
    this.#fine.rest();
    this.#last = 0;
    if (!on) this.#raf = requestAnimationFrame(this.#tick);
  }
  /** `softly`: it came to its end, and what still sounds may ring on. */
  #endShow(softly = false) {
    // What a show left behind goes with it, also when it ended before.
    if (this.#show !== null || !softly) this.#site.end(softly);
    this.#show = null;
  }
  wait(seconds: number): Promise<void> {
    return new Promise((done) => {
      setTimeout(done, seconds * 1000);
    });
  }
  /** What has to be seen now. Under the circles of the ways there are words too, and a sign with one less is wide. */
  get #view(): Plan["view"] {
    const { pads: at } = this.#plan;
    let { view } = this.#plan;
    const f = this.#state?.floor;
    const wide = (face: string) => this.#state?.lengths.some((l) => l.less && l.face === face);
    if (f && this.#upright) {
      const [x0, x1] = [-f.w / 2 - 2.3, f.w / 2 + 2.3];
      if (wide("left")) view = { ...view, x0: Math.min(view.x0, x0) };
      if (wide("right")) view = { ...view, x1: Math.max(view.x1, x1) };
    }
    if (!this.#ways.here) return view;
    const big = this.#big;
    const [left, right] = [at.way0[0] - 1.1 * big, at.way2[0] + 1.1 * big];
    return {
      x0: Math.min(view.x0, left),
      x1: Math.max(view.x1, right),
      y0: Math.min(view.y0, at.way1[1] - 1.1 * big - 0.85),
      y1: view.y1,
    };
  }
  /** As near to us as one can come. */
  get #lowest() {
    return this.#site.near - this.#view.y0 - 0.2;
  }
  #run(x: number, z: number): Promise<void> {
    this.#visit?.is.leave();
    this.#goal?.done();
    return new Promise((done) => {
      this.#goal = { x, z: Math.min(z, this.#lowest), done };
    });
  }

  // ---- Where things are

  /** What lies over the picture, in pixels. The floor and the circles stay between them. */
  setInsets(top: number, bottom: number, left = 0, right = left, beside = false) {
    this.#free = { top, bottom, left, right, beside };
    // In a picture that was already seen the camera moves softly.
    if (this.#set !== this.#size) this.#eye = this.#aim();
    this.#set = this.#size;
  }
  get #upright() {
    return this.#size.w < this.#size.h;
  }
  get #tilt() {
    return this.#upright ? this.#site.tilt.up : this.#site.tilt.wide;
  }
  get #fov() {
    return this.#upright ? this.#site.fov.up : this.#site.fov.wide;
  }
  /** Pixels for a metre around the middle of the picture. */
  get #zoom() {
    return this.#size.h / 2 / Math.tan(MathUtils.degToRad(this.#fov / 2)) / this.#eye[2];
  }
  /** The middle of the floor. */
  get #middle() {
    const f = this.#state?.floor;
    return f ? this.#site.leftOf(f) + f.w / 2 : 0;
  }
  /** A tile of the floor, or a place of the plan, in the world. */
  #point([x, y]: Tile): [x: number, z: number] {
    return [this.#middle + x, this.#site.near - y];
  }
  /** A place as it is seen: its middle, and how wide and high. */
  circle(pad: Pad): [x: number, y: number, w: number, h: number] | null {
    if (!this.#state?.pads.includes(pad)) return null;
    const [x, z] = this.#point(this.#plan.pads[pad]);
    const round = this.#round(pad);
    const [left, right, top, bottom] = [
      this.#project(x - round, z)[0],
      this.#project(x + round, z)[0],
      this.#project(x, z - round)[1],
      this.#project(x, z + round)[1],
    ];
    return [(left + right) / 2, (top + bottom) / 2, right - left, bottom - top];
  }
  #project(x: number, z: number, y = 0): [number, number] {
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
      if (!this.#dead) this.#moves(dt);
    });
    if (this.#dead) return;
    if (!this.#pouring && this.#speed.lengthSq() < 0.01) this.#warm.step(this.#gl, this.#camera);
    this.#gl.render(this.#scene, this.#camera);
    this.onFrame?.();
    // Other pixels, and the same yard. Another size empties the picture, so it is drawn again at once.
    if (this.#fine.frame(now)) {
      this.#gl.setPixelRatio(this.#fine.pixels);
      this.#gl.setSize(this.#size.w, this.#size.h, false);
      this.#site.tall = this.#size.h * this.#fine.pixels;
      this.#gl.render(this.#scene, this.#camera);
    }
    if (this.meter.times.length > 2000) this.meter.times.splice(0, 1000);
  };
  #moves(dt: number) {
    this.#walk(dt);
    this.#feel(dt);
    const to = this.#aim();
    // Whoever walks out of the picture to somebody who lives there takes it along.
    if (this.#site.host && !this.#leaving) {
      const left = this.#middle + this.#view.x0;
      // At the circles nothing moves, or what is written over the last one would leave the picture.
      const first = Math.min(...Object.values(this.#plan.pads).map((p) => this.#point(p)[0]));
      const far = (this.#where.x - Math.min(left + ASIDE, first - 0.5)) * 1.4;
      to[0] += Math.min(0, Math.max(far, this.#site.host.at[0] - 2.4 - left));
    }
    const k = this.#o.calm ? 1 : 1 - Math.exp(-dt * 3.4);
    this.#eye = this.#eye.map((v, i) => v + ((to[i] as number) - v) * k) as Eye;
    if (this.#show !== null) this.#show += dt;
    const go = (this.#show === null || this.#site.party.stays) && !this.#visit ? 0 : 1;
    // With less motion the picture changes at once, and only when there is one that stands still.
    const steady = this.#o.calm && go && this.#site.film?.(0, 1) ? 1 : 0;
    this.#away = this.#o.calm
      ? steady
      : this.#away + (go - this.#away) * (1 - Math.exp(-dt * (go ? 4.2 : 3)));
    this.#put(this.#eye);
    const { floor } = this.#state ?? { floor: { w: 4, h: 3 } };
    this.#site.step(dt, {
      camera: this.#camera,
      show: this.#show,
      away: this.#away,
      floor: { x: this.#middle, z: this.#site.near - floor.h / 2, w: floor.w, h: floor.h },
      who: this.#where,
      calm: this.#o.calm,
    });
    this.#who.group.visible = !this.#site.replaced;
    this.#trace.step(dt, this.#o.calm);
    this.#offer(dt);
    if (this.#late && !this.#site.moving) this.#write();
    this.#told = clamp(this.#told + (this.#late ? -dt * 5 : dt * 4), 0, 1);
    this.#hang();
  }

  /** The ways to choose from, in their circles. */
  #offer(dt: number) {
    if (!this.#ways.here) return;
    const at = wayPads.map((p) => this.#point(this.#plan.pads[p]));
    const jumps = this.#ways.step(dt, {
      at,
      big: this.#big,
      wide: Math.abs((at[1]?.[0] ?? 0) - (at[0]?.[0] ?? 0)) * 0.97,
      tilt: this.#tilt,
      calm: this.#o.calm,
      stands: !!this.at,
    });
    jumps.forEach(({ up, scale }, i) => {
      this.#circles.jump(pads.indexOf(wayPads[i] as Pad), up, scale * this.#big);
    });
  }
  #walk(dt: number) {
    const led = this.#lead(dt);
    if (led) {
      this.#where.set(led.x, 0, led.z);
      this.#speed.set(0, 0);
      this.#facing = led.facing;
      return this.#step(dt, led.speed);
    }
    const want = new Vector2(this.#stick.x, -this.#stick.y).multiplyScalar(RUN);
    const v = this.#speed;
    if (this.#goal) {
      const last = [this.#goal.x, this.#goal.z] as const;
      const [tx, tz] = this.#site.wayTo([this.#where.x, this.#where.z], last);
      const dx = tx - this.#where.x;
      const dz = tz - this.#where.z;
      const far = Math.hypot(dx, dz);
      const there = tx === last[0] && tz === last[1];
      if (there && far < Math.max(0.06, v.length() * dt)) {
        this.#where.set(this.#goal.x, this.#site.heightAt(this.#goal.z, this.#goal.x), this.#goal.z);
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
    const { x0, x1 } = this.#view;
    const from = this.#where.clone();
    const mid = this.#middle;
    // Who runs in from the side, or out to it, isn't stopped where the others are.
    const most = this.#leaving ? Infinity : Math.max(from.x, mid + x1 - 0.4);
    // To the sign one can always come.
    const sign = this.#post && this.#plan.sign ? this.#plan.sign[0] : x0 + 0.4;
    const host = this.#site.host ? this.#site.host.at[0] - 0.1 : Infinity;
    const least = this.#leaving ? -Infinity : Math.min(from.x, mid + Math.min(x0 + 0.4, sign), host);
    const wide = clamp(from.x + v.x * dt, least, most);
    const [x, z] = this.#site.stand([from.x, from.z], [wide, Math.min(from.z + v.y * dt, this.#lowest)]);
    this.#where.set(x, this.#site.heightAt(z, x), z);
    const speed = dt > 0 ? Math.min(v.length(), Math.hypot(x - from.x, z - from.z) / dt) : 0;
    if (speed > 0.3) this.#facing = Math.atan2(v.x, v.y);
    else if (this.#who.wants !== null) this.#facing = this.#who.wants;
    this.#step(dt, speed);
  }
  /** The explorer turns to where it looks, and stands or walks there. */
  #step(dt: number, speed: number) {
    const before = this.#turned;
    const turn = Math.atan2(Math.sin(this.#facing - this.#turned), Math.cos(this.#facing - this.#turned));
    this.#turned += turn * (1 - Math.exp(-dt * (speed > 0.3 ? 11 : 8)));
    this.#who.move(
      dt,
      {
        x: this.#where.x,
        y: this.#where.y,
        z: this.#where.z,
        facing: this.#turned,
        speed,
        turn: dt > 0 ? (this.#turned - before) / dt : 0,
      },
      { upright: this.#upright },
    );
  }
  /** The place where the explorer stood last, and how long ago, in seconds. */
  #left: { pad: Pad; since: number } | null = null;
  #feel(dt: number) {
    const { at } = this;
    this.#circles.step(dt, at ? pads.indexOf(at) : -1, this.#o.calm);
    pads.forEach((p, i) => {
      const mesh = this.#drawings[p]?.mesh;
      if (mesh) mesh.material.opacity = this.#circles.seen(i);
    });
    if (at) this.#left = { pad: at, since: 0 };
    else if (this.#left) this.#left.since += dt;
    if (at !== this.#in && at) {
      this.#o.sound.play("tap");
      this.#o.onEnter?.(at);
    }
    this.#in = at;
    const f = this.#state?.floor;
    if (!f) return;
    const x = Math.floor(this.#where.x - this.#site.leftOf(f));
    const y = Math.floor(this.#site.near - this.#where.z);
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
    const { x0, x1, y0, y1 } = this.#view;
    const [mx, mz] = this.#point([(x0 + x1) / 2, (y0 + y1) / 2]);
    const tilt = this.#tilt;
    const tan = Math.tan(MathUtils.degToRad(this.#fov / 2));
    const a = w / h;
    const corners: [x: number, y: number, up: number][] = ([x0, x1] as const).flatMap((x) =>
      ([y0, y1] as const).map((y): [number, number, number] => [x, y, 0]),
    );
    // What grows on the far side is higher than the ground behind it, and it is seen whole too.
    const { w: wide, h: deep } = this.#state?.floor ?? { w: 1, h: 1 };
    const grows = this.#site.grows ?? 0;
    if (!this.#state?.floor.part) for (const x of [-wide / 2, wide / 2]) corners.push([x, deep, grows]);
    const seen = (far: number) => {
      const at = corners.map(([x, y, up]) => {
        const [px, pz] = this.#point([x, y]);
        const back = pz - mz;
        const high = (y > this.#site.near ? this.#site.top : 0) + up;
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
    c.fov = this.#fov;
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
  /** One slow way from behind the people to the band. */
  #way(t: number): View {
    const { eye, seconds } = this.#site.party;
    const { from, till, look, end, fov } = this.#upright ? eye.up : eye.wide;
    const u = along(t, seconds);
    const at = new Vector3().fromArray(from).lerp(v.fromArray(till), u);
    at.x += Math.sin(u * Math.PI) * 1.4;
    return {
      eye: at.toArray(),
      look: new Vector3().fromArray(look).lerp(v.fromArray(end), u).toArray(),
      fov,
    };
  }
  /** Brings the camera down to the people, by this much. */
  #lower(much: number) {
    const c = this.#camera;
    const k = MathUtils.smootherstep(much, 0, 1);
    const from = c.quaternion.clone();
    const look = new PerspectiveCamera();
    // When the show is over the camera leaves from where it was.
    if (this.#show !== null) this.#film = this.#site.film?.(this.#show, c.aspect) ?? this.#way(this.#show);
    else if (this.#visit) this.#film = this.#visit.is.view(c.aspect);
    const { eye, look: at, fov } = this.#film ?? this.#way(0);
    c.position.lerp(v.fromArray(eye), k);
    look.position.copy(c.position);
    look.lookAt(w.fromArray(at));
    c.quaternion.copy(from).slerp(look.quaternion, k);
    // The picture is no longer slid to the side of what lies over it.
    const [, , , right, up] = this.#eye;
    c.fov = MathUtils.lerp(this.#fov, fov, k);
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
    this.#gl.setPixelRatio(this.#fine.pixels);
    this.#gl.setSize(w, h, false);
    this.#site.tall = h * this.#gl.getPixelRatio();
    if (turned) this.#lay();
    this.#eye = this.#aim();
    // Another size empties the picture, and at rest nothing else would draw it again.
    if (!this.#rests || this.#dead) return;
    this.#put(this.#eye);
    this.#gl.render(this.#scene, this.#camera);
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
      this.#fine.rest();
      this.#stick.set(0, 0);
      this.#o.sound.sleep();
    } else this.#o.sound.wake();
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
    this.#warm.stop();
    this.#who?.dispose();
    this.#circles?.dispose();
    this.#endShow();
    this.#endVisit();
    this.#site.dispose();
    this.#post?.dispose();
    this.#trace.dispose();
    this.#ways.dispose();
    for (const b of Object.values(this.#drawings)) b.dispose();
    for (const { board } of this.#signs) board.dispose();
    this.#gl.dispose();
    // The phone gets the memory back now, and not when the browser comes to it: the next place needs it.
    this.#gl.forceContextLoss();
  }
}
