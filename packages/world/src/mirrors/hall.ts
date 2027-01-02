import { Group, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } from "three";
import { build } from "../ahead";
import { characterById, type Player, summon } from "../characters";
import { blend, Mouth, MouthKit, type PoseName, poses } from "../mouth";
import { pacer } from "../pace";
import { bytes, kindOf } from "../street/load";
import { savedLevel } from "../street/quality";
import type { Sound } from "../street/sound";
import { her as faces, type Layer, layers, type Mood, type Wakes } from "./files";
import type { Said, Spot } from "./said";
import { Speech } from "./speech";
import { Voice } from "./voice";

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export type Side = 0 | 1;
const sides = [0, 1] as const;

/** The picture of the hall is 1000 by 780. Everything that is shown is measured in it. */
export const WIDE = 1000;
export const HIGH = 780;
/** How long the mirrors are close while one compares, in seconds: both have said their words by then. */
const NEAR = 7;
/** The part of it where somebody walks or something comes alive: from the left, and how wide. */
const LEFT = 320;
const PART = 360;
/** What is wider than this is no phone that is held upright. */
const PHONE = 560;
/** The two mirrors: their middles, and how far to the edge of the glass. */
export const GLASS = [
  [405.2, 288.55],
  [594.8, 288.55],
] as const;
export const ROUND = 65.2;
/** The camera that the hall was painted with, so that whoever walks stands where the floor is. */
const EYE = [0, 4.35, 7.1] as const;
const LOOKS = [0, 1.42, -2.2] as const;
const FOV = 47;
const eye = new PerspectiveCamera(FOV, WIDE / HIGH, 0.5, 60);
eye.position.set(...EYE);
eye.lookAt(...LOOKS);
eye.updateMatrixWorld();
const long = Math.hypot(EYE[1] - LOOKS[1], EYE[2] - LOOKS[2]);
const [up, on] = [(EYE[1] - LOOKS[1]) / long, (EYE[2] - LOOKS[2]) / long];
const sees = HIGH / 2 / Math.tan((FOV * Math.PI) / 360);
/** Where a place of the hall is in its picture, and how far from the camera. */
export function inPicture(x: number, y: number, z: number): [x: number, y: number, far: number] {
  const [dy, dz] = [y - EYE[1], EYE[2] - z];
  const far = dz * on - dy * up;
  return [WIDE / 2 + (x / far) * sees, HIGH / 2 - ((dy * on + dz * up) / far) * sees, far];
}
/** The circles on the floor before the mirrors, and where she stands behind them. */
const CIRCLES = [-0.98, 0.98] as const;
const ROW = -0.02;
const HER = -0.95;
/** Whoever plays is as big as a child there, and walks so fast. */
const SIZE = 0.66;
const WALK = 1.75;

interface Options {
  character?: string;
  /** Less motion was asked for. */
  calm: boolean;
  sound: Sound;
  /** One came to a circle, or left it. */
  onSpot(side: Side | null): void;
  /** After every picture, for what lies over it. */
  onFrame(): void;
  onShare?(share: number): void;
  onLost?(): void;
}
/** Where it is shown. The picture of the hall itself lies under all of it, and isn't drawn again. */
interface Canvases {
  /** What is as big as the picture, and is moved with the camera. */
  whole: HTMLElement;
  people: HTMLCanvasElement;
  glass: readonly [HTMLCanvasElement, HTMLCanvasElement];
}
/** How the two mouths go on by themselves: one after the other, together and slowly, or not at all. */
export type Way = "turns" | "compare" | "rest";

export class Hall {
  /** Her mood, and what has come alive. */
  #mood: Mood = "idle";
  #alive: { what: Wakes; since: number } | null = null;
  #hop = Number.POSITIVE_INFINITY;
  readonly #her = { x: 0, z: HER, sunk: 0 };
  way: Way = "turns";
  /** The cheeks clear, so that one sees what the mouths do. */
  clear = false;
  /** Only the ear counts now: nobody sees the mouths. */
  dark = false;
  readonly voice: Voice;
  /** What each mirror says. */
  readonly speech: readonly [Speech, Speech];
  /** One mirror fills the screen. */
  near: Side | null = null;

  readonly #o: Options;
  readonly #in: Canvases;
  readonly #gl: WebGLRenderer;
  readonly #bin = new AbortController();
  #kit: MouthKit | null = null;
  #mouths: readonly [Mouth, Mouth] | null = null;
  #who: Player | null = null;
  readonly #ground = new Scene();
  readonly #child = new Group();
  readonly #pictures = new Map<string, ImageBitmap>();
  readonly #at = { x: 0, z: 1.25, turn: Math.PI, was: Math.PI, speed: 0 };
  readonly #stick = { x: 0, y: 0 };
  #goal: Side | null = null;
  #spot: Side | null = null;
  #still = 0;
  /** How long one has compared, in seconds. Whoever walked has seen enough. */
  #looked = 0;
  /** How the picture lies on the screen: pixels for each unit of it, and where its corner is. */
  readonly #view = { zoom: 0, x: 0, y: 0 };
  #size = { w: 360, h: 780 };
  /** A phone that is slow draws the mouths a little coarser. */
  #fine = 1;
  #pace = 0.016;
  #turn: Side = 0;
  #last = 0;
  #raf = 0;
  #rests = false;
  #dead = false;
  #time = 0;
  readonly #steps = pacer();
  readonly #resize: ResizeObserver;

  constructor(where: Canvases, options: Options) {
    this.#in = where;
    this.#o = options;
    this.voice = new Voice(options.sound, this.#bin.signal);
    this.speech = [new Speech(this.voice), new Speech(this.voice)];
    const canvas = document.createElement("canvas");
    this.#gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true });
    this.#gl.outputColorSpace = SRGBColorSpace;
    this.#gl.setClearColor(0, 0);
    canvas.addEventListener("webglcontextlost", this.#lost);
    this.#child.scale.setScalar(SIZE);
    this.#ground.add(this.#child);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(where.whole.parentElement as HTMLElement);
    document.addEventListener("visibilitychange", this.#hide);
  }
  #lost = () => {
    if (!this.#dead) this.#o.onLost?.();
  };
  #hide = () => this.#run();

  async load() {
    const built = build();
    try {
      await this.#load();
    } finally {
      built();
    }
  }
  async #load() {
    const { signal } = this.#bin;
    const { onShare } = this.#o;
    let [have, all] = [0, 1_450_000];
    const count = (n: number) => {
      have += n;
      onShare?.(Math.min(0.97, have / all));
    };
    const id = characterById(this.#o.character).id;
    const [kit, who] = await Promise.all([
      MouthKit.load(count, signal),
      this.#summon(count),
      this.voice.load(),
      ...[...Object.entries(faces), ...Object.entries(layers).map(([k, l]) => [k, l.file] as const)].map(
        async ([name, file]) => {
          const picture = new Blob([await bytes(file, count, signal)], { type: kindOf(file) });
          this.#pictures.set(name, await createImageBitmap(picture));
        },
      ),
    ]);
    if (this.#dead) {
      kit.dispose();
      return who.dispose();
    }
    all = have;
    this.#kit = kit;
    this.#mouths = [new Mouth(kit, this.#o.calm), new Mouth(kit, this.#o.calm)];
    this.#become(who);
    this.#fit();
    // Every program of the graphics chip is built now: later each one would stop the game.
    await Promise.all([
      ...this.#mouths.map((m) => this.#gl.compileAsync(m.scene, m.camera)),
      this.#gl.compileAsync(this.#ground, eye),
    ]);
    if (this.#dead) return;
    // The first pictures take the longest, also of what is seen only later.
    for (const [i, m] of this.#mouths.entries()) {
      m.shows = 1;
      m.step(0, 0);
      this.#draw(i as Side);
      m.shows = 0;
    }
    this.#frame(0);
    onShare?.(1);
    this.#run();
    if (characterById(this.#o.character).id !== id) void this.wear(this.#o.character);
  }
  #summon(count?: (n: number) => void) {
    // The hall is lit by lamps, warm from the side of one mirror and blue from the other.
    const light = { inked: false, sun: "#ffe9d6", shade: "#8d86bd", edge: "#ffc98a", shadow: 0 };
    return summon(characterById(this.#o.character), light, () => this.#o.calm, this.#bin.signal, count);
  }
  #become(who: Player) {
    const old = this.#who;
    this.#who = who;
    who.onSound = (name) => name === "step" && this.#o.sound.play("step");
    this.#child.add(who.group);
    old?.group.removeFromParent();
    old?.dispose();
  }
  /** Another character plays. The one before stays until the new one is here. */
  async wear(id?: string) {
    this.#o.character = id;
    if (!this.#who || this.#dead) return;
    try {
      const who = await this.#summon();
      await this.#gl.compileAsync(who.group, eye, this.#ground);
      if (this.#dead || this.#o.character !== id) return who.dispose();
      this.#become(who);
      who.glad();
    } catch (e) {
      if (!this.#dead) console.warn("This character can't come:", e);
    }
  }

  // ---- What it shows

  /** The words of a pair. */
  say(left: Said, right: Said) {
    this.speech[0].word = left;
    this.speech[1].word = right;
  }
  /** One mouth says its word, and the other one is quiet. */
  speak(side: Side, after = 0) {
    this.speech[side ? 0 : 1].hush();
    return this.speech[side].speak(after);
  }
  quiet() {
    this.voice.hush();
    for (const s of this.speech) s.hush();
  }
  mood(mood: Mood, hops = false) {
    this.#mood = mood;
    if (hops) this.#hop = 0;
  }
  /** Something comes up out of the floor, or she goes down into it. Null: it is gone. */
  wake(what: Wakes | null, heard = true) {
    if (what === (this.#alive?.what ?? null)) return;
    if (heard) this.voice.pop(what === "sink");
    this.#alive = what && { what, since: this.#time };
  }
  glad() {
    this.#who?.cheer();
  }
  /** The stick, from -1 to 1. */
  steer(x: number, y: number) {
    this.#stick.x = x;
    this.#stick.y = y;
    if (x || y) this.#goal = null;
  }
  /** Goes to the circle before a mirror. */
  go(side: Side) {
    this.#goal = side;
  }
  get spot() {
    return this.#spot;
  }

  // ---- What lies over it: places in the picture of the hall

  /** A place of a mouth on its glass, from its middle and in units of the picture. It never leaves the glass. */
  #onGlass(side: Side, x: number, y: number, z: number): [number, number] {
    const [px, py] = this.#mouths?.[side].on(x, y, z) ?? [0, 0];
    const keep = Math.min(1, 0.8 / Math.hypot(px, py));
    return [px * keep * ROUND, py * keep * ROUND];
  }
  /** Where the tongue touches, or comes nearest. */
  meets(side: Side): [number, number] {
    const [x, y] = this.#mouths?.[side].meets ?? [0, 0];
    const keep = Math.min(1, 0.8 / Math.hypot(x, y));
    return [x * keep * ROUND, y * keep * ROUND];
  }
  spotOf(side: Side, spot: Spot): [number, number] {
    const pose = this.#mouths?.[side].pose ?? poses.rest;
    const tongue = (i: number, high = 0) => {
      const [z, y] = pose.tongue[i] as readonly [number, number];
      return this.#onGlass(side, 0, y + high, z);
    };
    if (spot === "body") return tongue(3);
    if (spot === "root") return tongue(6, 0.1);
    if (spot === "jaw") return this.#onGlass(side, 0, -1.7 - pose.jaw * 5, 0.9);
    // On the neck, where a hand feels it.
    if (spot === "throat") return this.#onGlass(side, 0.6, -4.1, -1.9);
    return this.#onGlass(side, ...(this.#mouths?.[side].edge ?? ([0, 0, 0] as const)));
  }
  /** A few places on the lips of a mouth, for a finger that means them. */
  lips(side: Side): [number, number][] {
    return (this.#mouths?.[side].lips ?? []).map((p) => this.#onGlass(side, ...p));
  }
  /** Works out poses before a word needs them, one after another, so that no picture waits for them. */
  async ready(poses: readonly PoseName[]) {
    for (const name of poses) {
      await new Promise((done) => setTimeout(done, 30));
      if (this.#dead) return;
      this.#kit?.ready(name);
    }
  }
  /** The back of a tongue as a soft line over the glass, from its middle: of this moment, or of the other word. */
  tongue(side: Side, other?: Said): string {
    const mouth = this.#mouths?.[side];
    if (!mouth) return "";
    const pose = other ? blend(other.at(other.key).mix) : mouth.pose;
    const at = pose.tongue.map(([z, y]) => mouth.on(0, y, z).map((v) => v * ROUND) as [number, number]);
    const point = (i: number) => at[clamp(i, 0, at.length - 1)] as [number, number];
    let d = `M${point(0).map((v) => v.toFixed(1))}`;
    for (let i = 0; i < at.length - 1; i++) {
      const [a, b, c, e] = [point(i - 1), point(i), point(i + 1), point(i + 2)];
      const bend = [
        b[0] + (c[0] - a[0]) / 6,
        b[1] + (c[1] - a[1]) / 6,
        c[0] - (e[0] - b[0]) / 6,
        c[1] - (e[1] - b[1]) / 6,
        c[0],
        c[1],
      ];
      d += `C${bend.map((v) => v.toFixed(1))}`;
    }
    return d;
  }
  /** Over her head, for what she wishes. */
  get wish(): [number, number] {
    const [x, y] = inPicture(this.#her.x, 1.8, this.#her.z);
    return [x + (this.#her.x < -0.2 ? 2 : 34), y - 26 + this.#her.sunk * 70];
  }

  // ---- Every picture

  /** Stands still and silent while something covers all of it, such as the map. */
  rest(on: boolean) {
    this.#rests = on;
    if (on) {
      this.steer(0, 0);
      this.quiet();
    }
    this.#run();
  }
  #run() {
    const runs = !this.#dead && !!this.#mouths && !this.#rests && !document.hidden;
    if (!runs) {
      cancelAnimationFrame(this.#raf);
      this.#raf = 0;
      this.#last = 0;
    } else if (!this.#raf) this.#raf = requestAnimationFrame(this.#tick);
  }
  #tick = (now: number) => {
    this.#raf = requestAnimationFrame(this.#tick);
    const gone = this.#last ? (now - this.#last) / 1000 : 0.016;
    this.#last = now;
    this.#frame(gone);
  };
  #frame(gone: number) {
    let all = 0;
    this.#steps(gone, (dt) => {
      all += dt;
      if (this.near === null) this.#walk(dt);
    });
    this.#time += all;
    this.#mind(all);
    this.#speaks(all);
    this.#film(all);
    this.#people(all);
    this.#o.onFrame();
  }
  /** Whether this phone keeps up. */
  #mind(dt: number) {
    this.#pace += (dt - this.#pace) * 0.03;
    if (this.#time < 4) return;
    const fine = this.#pace > 0.026 ? 0.72 : this.#pace < 0.0175 ? 1 : this.#fine;
    // It only goes down: a picture that changes its size again and again would be worse than a coarse one.
    if (fine < this.#fine) {
      this.#fine = fine;
      this.#fit();
    }
  }

  #walk(dt: number) {
    const at = this.#at;
    let { x, y } = this.#stick;
    if (this.#goal !== null) {
      const [dx, dz] = [CIRCLES[this.#goal] - at.x, ROW - at.z];
      const far = Math.hypot(dx, dz);
      if (far < 0.05) this.#goal = null;
      else [x, y] = [dx / Math.max(far, 0.35), -dz / Math.max(far, 0.35)];
    }
    const much = Math.min(1, Math.hypot(x, y));
    const goes = much > 0.15;
    const was = { x: at.x, z: at.z };
    at.speed += ((goes ? much * WALK : 0) - at.speed) * Math.min(1, dt * 10);
    if (goes) {
      const way = Math.hypot(x, y);
      at.x = clamp(at.x + (x / way) * at.speed * dt, -1.3, 1.3);
      at.z = clamp(at.z - (y / way) * at.speed * dt, -0.3, 1.5);
      this.#still = 0;
      this.#looked = Number.POSITIVE_INFINITY;
    } else this.#still += dt;
    const quick = dt > 0 ? Math.hypot(at.x - was.x, at.z - was.z) / dt : 0;
    // In a circle one looks at the mirror, and anywhere else a while later at whoever plays.
    const to = goes ? Math.atan2(x, -y) : this.#spot !== null ? Math.PI : (this.#who?.wants ?? at.turn);
    const apart = Math.atan2(Math.sin(to - at.turn), Math.cos(to - at.turn));
    at.was = at.turn;
    at.turn += clamp(apart * (1 - Math.exp(-dt * 12)), -dt * 9, dt * 9);
    this.#who?.move(
      dt,
      {
        x: at.x / SIZE,
        y: 0.03 / SIZE,
        z: at.z / SIZE,
        facing: at.turn,
        speed: quick / SIZE,
        turn: dt > 0 ? (at.turn - at.was) / dt : 0,
      },
      { upright: this.#size.h > this.#size.w },
    );
    let spot: Side | null = null;
    for (const i of sides) {
      const wide = this.#spot === i ? 0.52 : 0.4;
      if (Math.hypot((at.x - CIRCLES[i]) * 0.95, at.z - ROW) < wide) spot = i;
    }
    if (spot === this.#spot) return;
    this.#spot = spot;
    this.#o.onSpot(spot);
  }

  /** Both mouths go on. When both of them move they take turns, one in each picture. */
  #speaks(dt: number) {
    const { near, speech } = this;
    const [a, b] = speech;
    this.#turn = this.#turn ? 0 : 1;
    for (const i of sides) {
      const s = speech[i];
      const other = speech[i ? 0 : 1];
      s.beside = near === null && this.way === "compare" && !other.loud ? other.word : null;
      if (near === null) s.goes(dt, this.way, i, other, this.#o.calm);
      const mouth = this.#mouths?.[i];
      if (!mouth || !s.word || this.dark || (near !== null && near !== i)) continue;
      const both = near === null && this.way === "compare" && !a.loud && !b.loud;
      s.owed += dt;
      if (both && this.#turn !== i) continue;
      const gone = s.owed;
      s.owed = 0;
      const glow = near === i || this.way === "compare" || this.clear ? 0.9 : s.talks ? 0.5 : 0;
      const open = near === i || this.clear ? 1 : 0;
      if (s.show(mouth, gone, glow, open, this.#o.calm)) this.#draw(i);
    }
  }
  /** How many pixels a mirror has. */
  #pixels(side: Side) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const wide = 2 * ROUND * (this.near === side ? this.#close.zoom : this.#base) * dpr;
    return Math.round(Math.min(wide, this.near === side ? 760 : 420) * this.#fine);
  }
  #draw(side: Side) {
    const mouth = this.#mouths?.[side];
    const canvas = this.#in.glass[side];
    const size = this.#pixels(side);
    if (!mouth || size < 8) return;
    if (canvas.width !== size) canvas.width = canvas.height = size;
    this.#paint(mouth.scene, mouth.camera, size, size);
    canvas
      .getContext("2d")
      ?.drawImage(this.#gl.domElement, 0, this.#gl.domElement.height - size, size, size, 0, 0, size, size);
  }
  /** Draws into the lower left corner of our one picture, from where it is copied. */
  #paint(scene: Scene, camera: PerspectiveCamera, w: number, h: number) {
    const gl = this.#gl;
    const { width, height } = gl.domElement;
    if (width < w || height < h) gl.setSize(Math.max(width, w), Math.max(height, h), false);
    gl.setViewport(0, 0, w, h);
    gl.setScissor(0, 0, w, h);
    gl.setScissorTest(true);
    gl.render(scene, camera);
  }

  /** The stage of the picture where somebody walks. */
  #people(dt: number) {
    const canvas = this.#in.people;
    const x = canvas.getContext("2d");
    if (!x || this.near !== null) return;
    const scale = canvas.width / PART;
    x.setTransform(scale, 0, 0, scale, -LEFT * scale, 0);
    x.clearRect(LEFT, 0, PART, HIGH);
    const now = this.#time;
    for (const i of sides) this.#layer(x, i ? "right" : "left", this.#spot === i ? 1 : 0);
    if (this.#alive) {
      const { what, since } = this.#alive;
      this.#layer(x, what, 1, this.#o.calm ? 1 : Math.min(1, (now - since) / 0.62));
    }
    this.#draws(x, dt);
    this.#walks(x, scale);
  }
  #lit: Partial<Record<Layer, number>> = {};
  /** `grown`: it comes up out of the floor, a little too big at first. */
  #layer(x: CanvasRenderingContext2D, name: Layer, much: number, grown = 1) {
    const seen = (this.#lit[name] ?? 0) + (much - (this.#lit[name] ?? 0)) * 0.2;
    this.#lit[name] = name === "left" || name === "right" ? seen : much;
    const picture = this.#pictures.get(name);
    const light = this.#lit[name] ?? 0;
    if (!picture || light < 0.01) return;
    const [left, top, w, h] = layers[name].at;
    const t = grown - 1;
    const size = grown < 1 ? 0.05 + 0.95 * (1 + 2.1 * t ** 3 + 1.1 * t ** 2) : 1;
    const foot = name === "sink" ? 0.45 : 0.84;
    x.globalAlpha = light * clamp(grown * 5);
    x.drawImage(picture, left + w * 0.55 * (1 - size), top + h * foot * (1 - size), w * size, h * size);
    x.globalAlpha = 1;
  }
  #shadow(x: CanvasRenderingContext2D, px: number, py: number, r: number) {
    x.save();
    x.translate(px, py);
    x.scale(1, 0.36);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, "rgba(4,4,14,.7)");
    g.addColorStop(0.5, "rgba(4,4,14,.38)");
    g.addColorStop(1, "rgba(4,4,14,0)");
    x.fillStyle = g;
    x.fillRect(-r, -r, 2 * r, 2 * r);
    x.restore();
  }
  /** She, who wants a word. */
  #draws(x: CanvasRenderingContext2D, dt: number) {
    const her = this.#her;
    const what = this.#alive?.what;
    const compares = this.way === "compare";
    const beside = what && what !== "sink";
    const wantX = !beside ? 0 : compares ? (what === "goat" ? -0.42 : -0.1) : -0.47;
    her.x += (wantX - her.x) * Math.min(1, dt * 7);
    her.z += ((beside && compares ? 0.42 : HER) - her.z) * Math.min(1, dt * 6);
    const down = what !== "sink" ? 0 : compares ? 0.8 : clamp((this.#time - (this.#alive?.since ?? 0)) / 1.5);
    her.sunk += (down - her.sunk) * Math.min(1, dt * 5);
    this.#hop += dt;
    const hop =
      this.#hop < 0.9 && !this.#o.calm ? Math.abs(Math.sin(this.#hop * 7)) * 9 * (1 - this.#hop / 0.9) : 0;

    const picture = this.#pictures.get(this.#mood);
    if (!picture) return;
    const [px, py] = inPicture(her.x, 0, her.z);
    const high = py - inPicture(her.x, 1.8, her.z)[1];
    const k = high / 520;
    const { sunk } = her;
    if (sunk < 0.02) this.#shadow(x, px, py - 1, high * 0.24);
    x.save();
    if (sunk > 0.02) {
      x.beginPath();
      x.rect(LEFT, 0, PART, py + 2);
      x.ellipse(px, py + 2, 26, 7, 0, 0, Math.PI);
      x.clip();
    }
    const [w, h] = [picture.width * k, picture.height * k];
    x.drawImage(picture, px - w / 2, py - h + 7 * k + sunk * high * 0.46 - hop, w, h);
    x.restore();
    if (sunk <= 0.02) return;
    x.save();
    x.globalCompositeOperation = "lighter";
    x.lineWidth = 1.7;
    for (const [size, light] of [
      [1, 0.9],
      [1.5, 0.45],
      [2 + (this.#o.calm ? 0 : 0.2 * Math.sin(this.#time * 3)), 0.25],
    ] as const) {
      x.strokeStyle = `rgba(150,222,255,${light * sunk})`;
      x.beginPath();
      x.ellipse(px, py + 2, 26 * size, 7 * size, 0, 0.1, Math.PI - 0.1);
      x.stroke();
    }
    x.restore();
    const letters = this.#pictures.get("letters");
    if (!letters || what !== "sink") return;
    const [left, top, lw, lh] = layers.letters.at;
    x.globalAlpha = clamp(sunk * 1.6);
    x.drawImage(letters, left, top + 14 * Math.max(0, sunk - 0.7), lw, lh);
    x.globalAlpha = 1;
  }
  /** Whoever plays, drawn in 3D by the camera of the hall. */
  #walks(x: CanvasRenderingContext2D, scale: number) {
    const [px, py, far] = inPicture(this.#at.x, 0.03, this.#at.z);
    const near = 7.66 / far;
    this.#shadow(x, px, py, 27 * near);
    if (!this.#who) return;
    const [w, h] = [150 * near, 210 * near];
    const [left, top] = [px - w / 2, py - h * 0.87];
    const [pw, ph] = [Math.round(w * scale), Math.round(h * scale)];
    eye.setViewOffset(WIDE, HIGH, left, top, w, h);
    this.#paint(this.#ground, eye, pw, ph);
    const canvas = this.#gl.domElement;
    x.drawImage(canvas, 0, canvas.height - ph, pw, ph, left, top, w, h);
  }

  // ---- The camera

  /** Pixels for each unit, so that the picture fills the screen. */
  #base = 1;
  #seen: [top: number, high: number] = [0, HIGH];
  #fit() {
    const box = this.#in.whole.parentElement;
    const [w, h] = [box?.clientWidth || 360, box?.clientHeight || 780];
    this.#size = { w, h };
    const wide = this.wide;
    // Sideways the whole width is seen. Upright a phone shows the middle, and a tablet more of the hall at the sides.
    const part = w > PHONE ? WIDE : PART;
    this.#base = Math.max(w / (wide ? WIDE : part), h / HIGH);
    const high = h / this.#base;
    this.#seen = [Math.min(HIGH - high, wide ? 200 : high < 700 ? 70 : 0), high];
    this.#view.zoom = 0;
    const scale = clamp((devicePixelRatio || 1) * this.#base, 1, 2) * (savedLevel() ? 1 : 0.75);
    const { people } = this.#in;
    people.width = Math.round(PART * scale);
    people.height = Math.round(HIGH * scale);
  }
  /** The screen lies on its side. */
  get wide() {
    const { w, h } = this.#size;
    return w > h * 1.05;
  }
  /** How one mirror fills the screen. */
  get #close() {
    const { w, h } = this.#size;
    const { wide } = this;
    const low = h < (wide ? 560 : 680);
    // Upright it lies between what is told, up to three lines of it, and the line of the word.
    const size = wide ? h * (low ? 0.8 : 0.66) : Math.min(w * 0.81, h * (low ? 0.36 : 0.42));
    return {
      zoom: size / (2 * ROUND),
      x: wide ? w * 0.36 : w / 2,
      y: h * (wide ? (low ? 0.54 : 0.48) : low ? 0.475 : 0.495),
    };
  }
  #film(dt: number) {
    const { w, h } = this.#size;
    const { near, wide } = this;
    const view = this.#view;
    const [top, high] = this.#seen;
    let to: { zoom: number; x: number; y: number };
    if (near !== null) {
      const { zoom, x, y } = this.#close;
      to = { zoom, x: x - GLASS[near][0] * zoom, y: y - GLASS[near][1] * zoom };
    } else {
      // It comes a little nearer to the mirror that one stands before, and the other circle stays in sight. On a low screen it comes near while one compares, and
      // then goes back, because the circles are to be seen too.
      this.#looked = this.way === "compare" ? this.#looked + dt : 0;
      const close = !this.#o.calm && !wide && this.#spot !== null && this.way === "turns";
      const low = wide && this.#base < 1 && this.clear && this.#still > 0.2 && this.#looked < NEAR;
      const zoom = low ? 1.17 : this.#base * (close ? 1.12 : 1);
      const x = low ? 522 : close ? WIDE / 2 + (this.#spot ? 28 : -28) : WIDE / 2;
      const y = low ? 205 + h / 2.34 : top + high / 2 + (close ? high * 0.03 : 0);
      to = { zoom, x: w / 2 - x * zoom, y: clamp(h / 2 - y * zoom, h - HIGH * zoom, 0) };
    }
    const k = view.zoom && !(near !== null && this.#o.calm) ? Math.min(1, dt * 4.5) : 1;
    view.zoom += (to.zoom - view.zoom) * k;
    view.x += (to.x - view.x) * k;
    view.y += (to.y - view.y) * k;
    this.#in.whole.style.transform = `translate(${view.x.toFixed(2)}px,${view.y.toFixed(2)}px) scale(${view.zoom.toFixed(4)})`;
  }
  /** How many times bigger a unit of the picture is on the screen now. */
  get zoom() {
    return this.#view.zoom || 1;
  }
  /** For the tests: what the last pictures asked of the phone. */
  get drawn() {
    const { calls, triangles } = this.#gl.info.render;
    return { calls, triangles };
  }

  dispose() {
    this.#dead = true;
    this.#run();
    this.#bin.abort();
    this.quiet();
    this.#resize.disconnect();
    document.removeEventListener("visibilitychange", this.#hide);
    this.#who?.dispose();
    for (const m of this.#mouths ?? []) m.dispose();
    this.#kit?.dispose();
    for (const p of this.#pictures.values()) p.close();
    this.#pictures.clear();
    this.#gl.domElement.removeEventListener("webglcontextlost", this.#lost);
    this.#gl.dispose();
    this.#gl.forceContextLoss();
    // A canvas that nobody sees any more still holds its picture.
    for (const c of [this.#gl.domElement, this.#in.people, ...this.#in.glass]) c.width = c.height = 0;
  }
}
