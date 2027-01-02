import * as T from "three";
import { build } from "../ahead";
import { characterById, type Player, summon } from "../characters";
import { pacer } from "../pace";
import { type Fine, fineOf } from "../street/fine";
import { bytes, kindOf } from "../street/load";
import { savedLevel } from "../street/quality";
import type { Sound } from "../street/sound";
import { CAULDRON, eye, HIGH, inPicture, type Part, partOf, WIDE } from "./eye";
import { pictures } from "./files";
import { Flasks } from "./flasks";
import { Needles, Pours } from "./life";
import { Motes } from "./motes";
import { type Brew, Painting } from "./painting";
import { Places, START } from "./places";

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Whoever plays is as tall here as in the painting, and walks so fast, in metres a second. */
const SIZE = 0.88;
const WALK = 2.5;
/** How far one walks: to the left, to the right, and to the front. */
const FLOOR = { left: -3.7, right: 4.3, front: 1.1 } as const;
/** Two tables and the step of the cauldron are painted, so nobody stands behind them or in them. From the front of each one goes round its corners. */
const TABLES = [
  { x: -2.55, front: -1.4 },
  { x: 2.75, front: -0.8 },
] as const;
const STEP = 1.95;
/** How far to the back one can go here. */
function back(x: number): number {
  const off = Math.abs(x - CAULDRON.x);
  let far = off < STEP ? CAULDRON.z + Math.sqrt(STEP * STEP - off * off) : -2.05;
  for (const t of TABLES) far = Math.max(far, t.front - 2 * Math.max(0, Math.abs(x - t.x) - 0.9));
  // Behind the tables there is only the wall.
  return Math.max(far, x < -2.55 ? -1.4 : x > 2.75 ? -0.8 : -2.05);
}
/** So far from the edge of the picture one still walks, in units of the painting. */
const EDGE = 26;

export interface RoomOptions {
  character?: string | null;
  /** Less motion was asked for. */
  calm: boolean;
  sound: Sound;
  /** Lowers the detail by itself when the phone can't keep up. */
  adapt: boolean;
  onProgress?(share: number): void;
  /** Every moment, with where whoever plays stands. */
  onTick?(dt: number, at: { x: number; z: number }): void;
  /** After each picture, for what lies over it. */
  onDrawn?(): void;
  onLost?(): void;
}

const WATER: Brew = { colour: "#2f9dff", bright: "#d6f6ff", light: 0.9 };

/**
 * The room of potions. The room itself is a painting that was made from a model, and everything that lives in it is drawn from the
 * same eye: what is in the cauldron, its light on the room, and whoever plays. It knows nothing of what is learned here.
 */
export class Room {
  /** What stands before the painting, and what belongs inside it: between the room and the copper before the cauldron. */
  readonly scene = new T.Scene();
  readonly #inside = new T.Scene();
  readonly pours = new Pours();
  readonly places = new Places();
  readonly flasks = new Flasks(6);
  readonly #needles = new Needles(CAULDRON.full);
  readonly #canvas: HTMLCanvasElement;
  readonly #o: RoomOptions;
  readonly #gl: T.WebGLRenderer;
  readonly #fine: Fine;
  readonly #camera = eye();
  readonly #bin = new AbortController();
  readonly #steps = pacer();
  readonly #resize: ResizeObserver;
  readonly #motes = new Motes();
  readonly #child = new T.Group();
  readonly #shadow: T.Mesh;
  #painting: Painting | null = null;
  #who: Player | null = null;
  readonly #at = { x: START[0] as number, z: START[1] as number, turn: Math.PI, was: Math.PI, speed: 0 };
  readonly #stick = { x: 0, y: 0 };
  #goal: { x: number; z: number } | null = null;
  #part: Part = { x: 0, y: 0, w: WIDE, h: HIGH };
  /** So near to us one walks that the feet are still seen. */
  #front: number = FLOOR.front;
  #near = 0;
  /** From 0 to 1: how close one looks at the cauldron. It goes there by itself. */
  near = 0;
  /** What one looks at while standing: what is in the cauldron, or null, and then one turns to whoever plays. */
  watches: { x: number; z: number } | null = CAULDRON;
  #raf = 0;
  #last = 0;
  #rests = false;
  #dead = false;

  constructor(canvas: HTMLCanvasElement, options: RoomOptions) {
    this.#canvas = canvas;
    // The tests walk by it. Up on the stick is always into the room.
    Object.assign(canvas, { where: () => ({ x: this.#at.x, z: this.#at.z, ahead: Math.PI }) });
    this.#o = options;
    this.#gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.#fine = fineOf(canvas, this.#gl.getContext(), { level: savedLevel(), adapt: options.adapt });
    this.#child.scale.setScalar(SIZE);
    this.#shadow = new T.Mesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          "varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 u;void main(){float d=length(u);gl_FragColor=vec4(.035,.02,.05,.62*smoothstep(1.,.15,d));}",
      }),
    );
    this.#shadow.renderOrder = -2;
    this.scene.add(this.places.group, this.flasks.group, this.#child, this.#shadow, this.#motes.mesh);
    canvas.addEventListener("webglcontextlost", this.#lost);
    document.addEventListener("visibilitychange", this.#hide);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(canvas);
  }

  // ---- It is built

  /** Nothing else comes from the network while it is built (ahead.ts). */
  async load() {
    const built = build();
    try {
      await this.#load();
    } finally {
      built();
    }
  }
  async #load() {
    const all = 1_700_000;
    let have = 0;
    const count = (n: number) => {
      have += n;
      this.#o.onProgress?.(Math.min(0.97, have / all));
    };
    const picture = async (url: string) => {
      const file = new Blob([await bytes(url, count, this.#bin.signal)], { type: kindOf(url) });
      const t = new T.Texture(await createImageBitmap(file, { premultiplyAlpha: "none" }));
      // It lies as it was painted, with its first line at the top.
      t.flipY = false;
      t.colorSpace = T.NoColorSpace;
      t.minFilter = T.LinearMipmapLinearFilter;
      t.needsUpdate = true;
      return t;
    };
    const { id } = characterById(this.#o.character);
    const [base, glow, mask, who] = await Promise.all([
      picture(pictures.base),
      picture(pictures.glow),
      picture(pictures.mask),
      this.#summon(id, count),
    ]);
    if (this.#dead) {
      for (const t of [base, glow, mask]) t.dispose();
      return who.dispose();
    }
    this.#painting = new Painting({ base, glow, mask }, WATER, [WATER, WATER, WATER]);
    this.#inside.add(this.#painting.back, this.#needles.mesh, this.pours.group, this.#painting.front);
    this.#become(who);
    this.#fit();
    // Every program is built now, also of what is hidden: later each would stop the game.
    const hidden: T.Object3D[] = [];
    this.#inside.traverse((m) => {
      if (!m.visible) hidden.push(m);
      m.visible = true;
    });
    const all_ = Promise.all([this.#inside, this.scene].map((s) => this.#gl.compileAsync(s, this.#camera)));
    for (const m of hidden) m.visible = false;
    await all_;
    if (this.#dead) return;
    this.#frame(0);
    this.#o.onProgress?.(1);
    this.#run();
    // For the tests.
    Object.assign(this.#canvas, {
      at: () => ({ ...this.#at }),
      spot: (x: number, z: number) => this.seen(x, 0, z),
    });
    if (characterById(this.#o.character).id !== id) void this.wear(this.#o.character);
  }
  #summon(id: string | null | undefined, onBytes?: (n: number) => void) {
    // Two warm lamps from above and from before, and the violet of the evening in the shade.
    const light = {
      inked: false,
      light: new T.Vector3(-0.52, 0.66, 0.54),
      sun: "#ffe2bd",
      shade: "#8a6674",
      edge: "#ffb36a",
      shadow: 0,
    };
    return summon(characterById(id), light, () => this.#o.calm, this.#bin.signal, onBytes);
  }
  #become(who: Player) {
    const old = this.#who;
    this.#who = who;
    who.onSound = (name) => name === "step" && this.#o.sound.play("step");
    who.beside = { at: new T.Vector3(), much: 0, colour: new T.Color() };
    this.#child.add(who.group);
    old?.group.removeFromParent();
    old?.dispose();
  }
  /** Another character plays. The one before stays until the new one is here. */
  async wear(id: string | null | undefined) {
    this.#o.character = id;
    if (!this.#who || this.#dead) return;
    const who = await this.#summon(id).catch(() => null);
    if (!who) return;
    await this.#gl.compileAsync(who.group, this.#camera, this.scene);
    if (this.#dead || this.#o.character !== id) return who.dispose();
    this.#become(who);
    who.glad();
  }

  // ---- What the game asks for

  get painting() {
    return this.#painting;
  }
  get player() {
    return this.#who;
  }
  get at(): { x: number; z: number } {
    return this.#at;
  }
  /** The stick, from -1 to 1. */
  steer(x: number, y: number) {
    this.#stick.x = x;
    this.#stick.y = y;
    if (x || y) this.#goal = null;
  }
  /** Goes there by itself. */
  go(x: number, z: number) {
    this.#goal = { x, z };
  }
  /** Where a place of the room is on the page, in its pixels. */
  seen(x: number, y: number, z: number): { x: number; y: number; far: number } {
    const [px, py, far] = inPicture(x, y, z);
    const { clientWidth: w, clientHeight: h } = this.#canvas;
    const p = this.#part;
    return { x: ((px - p.x) / p.w) * w, y: ((py - p.y) / p.h) * h, far };
  }
  /** Stands still while something covers all of it, such as the map. */
  rest(on: boolean) {
    this.#rests = on;
    if (on) this.steer(0, 0);
    this.#run();
  }
  get drawn() {
    const { calls, triangles } = this.#gl.info.render;
    return { calls, triangles };
  }

  // ---- Every picture

  #run() {
    const runs = !this.#dead && !!this.#painting && !this.#rests && !document.hidden;
    if (!runs) {
      cancelAnimationFrame(this.#raf);
      this.#raf = 0;
      this.#last = 0;
      this.#fine.rest();
    } else if (!this.#raf) this.#raf = requestAnimationFrame(this.#tick);
  }
  #tick = (now: number) => {
    this.#raf = requestAnimationFrame(this.#tick);
    const gone = this.#last ? (now - this.#last) / 1000 : 0.016;
    this.#last = now;
    if (this.#fine.frame(now)) this.#fit();
    this.#frame(gone);
  };
  /** Draws one picture, `gone` seconds after the last one. */
  #frame(gone: number) {
    const painting = this.#painting;
    if (!painting) return;
    let all = 0;
    this.#steps(gone, (dt) => {
      all += dt;
      this.#walk(dt);
      this.#o.onTick?.(dt, this.#at);
    });
    painting.step(all, this.#o.calm);
    this.#look(all);
    const { colour, power } = painting.shine;
    const pixels = this.#gl.domElement.height / this.#part.h;
    this.#motes.step(
      this.#o.calm ? all * 0.3 : all,
      colour,
      power,
      pixels * (HIGH / 2 / Math.tan((31 * Math.PI) / 180)),
    );
    const beside = this.#who?.beside;
    if (beside) {
      beside.at.set(CAULDRON.x, 1.15, CAULDRON.z + 2);
      beside.colour.setRGB(colour.x, colour.y, colour.z);
      // What is weak hardly reaches her, and what is strong lights all of her side.
      beside.much = 3 * Math.min(1, power) + 17 * Math.max(0, power - 1.3);
    }
    this.pours.step(all, painting.stands);
    this.places.stands = this.places.at(this.#at.x, this.#at.z);
    this.places.step(all, this.#o.calm);
    this.flasks.step(all, this.#o.calm);
    this.#needles.step(painting.frozen, painting.touch, painting.other);
    this.#gl.autoClear = true;
    this.#gl.render(this.#inside, this.#camera);
    this.#gl.autoClear = false;
    this.#gl.clearDepth();
    this.#gl.render(this.scene, this.#camera);
    this.#o.onDrawn?.();
  }
  #walk(dt: number) {
    const at = this.#at;
    let { x, y } = this.#stick;
    if (this.#goal) {
      const [dx, dz] = [this.#goal.x - at.x, this.#goal.z - at.z];
      const far = Math.hypot(dx, dz);
      if (far < 0.05) this.#goal = null;
      else [x, y] = [dx / Math.max(far, 0.4), -dz / Math.max(far, 0.4)];
    }
    const much = Math.min(1, Math.hypot(x, y));
    const goes = much > 0.12;
    const was = { x: at.x, z: at.z };
    at.speed += ((goes ? much * WALK : 0) - at.speed) * Math.min(1, dt * 10);
    if (goes) {
      const way = Math.hypot(x, y);
      at.x += (x / way) * at.speed * dt;
      at.z = Math.min(at.z - (y / way) * at.speed * dt, this.#front);
      // Nobody walks out of the picture.
      const [, , deep] = inPicture(at.x, 0, at.z);
      const metre = HIGH / 2 / Math.tan((31 * Math.PI) / 180) / deep;
      const [left, right] = [this.#part.x + EDGE - WIDE / 2, this.#part.x + this.#part.w - EDGE - WIDE / 2];
      at.x = clamp(at.x, Math.max(FLOOR.left, left / metre), Math.min(FLOOR.right, right / metre));
      // Whatever stands there, one slides along it.
      at.z = Math.max(at.z, back(at.x));
    }
    const quick = dt > 0 ? Math.hypot(at.x - was.x, at.z - was.z) / dt : 0;
    const to = goes ? Math.atan2(x, -y) : this.#watch();
    const apart = Math.atan2(Math.sin(to - at.turn), Math.cos(to - at.turn));
    at.was = at.turn;
    at.turn += clamp(apart * (1 - Math.exp(-dt * 12)), -dt * 9, dt * 9);
    this.#who?.move(
      dt,
      {
        x: at.x / SIZE,
        y: 0,
        z: at.z / SIZE,
        facing: at.turn,
        speed: quick / SIZE,
        turn: dt > 0 ? (at.turn - at.was) / dt : 0,
      },
      { upright: this.#part.h > this.#part.w },
    );
    this.#shadow.position.set(at.x + 0.08, 0.015, at.z + 0.02);
    this.#shadow.scale.set(1.15, 1, 0.8);
  }
  #watch() {
    const { watches: to } = this;
    return to ? Math.atan2(to.x - this.#at.x, to.z - this.#at.z) : (this.#who?.wants ?? this.#at.turn);
  }
  #look(dt: number) {
    const was = this.#near;
    this.#near += (this.near - this.#near) * (this.#o.calm ? 1 : 1 - Math.exp(-dt * 3.2));
    if (Math.abs(this.#near - was) > 1e-4) this.#show();
  }
  /** The camera sees the same part of the room as the painting shows. */
  #show() {
    const { clientWidth: w, clientHeight: h } = this.#canvas;
    if (!w || !h) return;
    const p = partOf(w, h, this.#near);
    this.#part = p;
    if (!this.near) {
      this.#front = FLOOR.front;
      while (this.#front > -1 && inPicture(0, 0, this.#front)[1] > p.y + p.h - 16) this.#front -= 0.05;
    }
    this.#camera.setViewOffset(WIDE, HIGH, p.x, p.y, p.w, p.h);
    this.#painting?.see(p.x / WIDE, p.y / HIGH, p.w / WIDE, p.h / HIGH);
  }
  #fit() {
    const { clientWidth: w, clientHeight: h } = this.#canvas;
    if (!w || !h || this.#dead) return;
    this.#gl.setPixelRatio(this.#fine.pixels);
    this.#gl.setSize(w, h, false);
    this.#show();
  }
  #hide = () => this.#run();
  #lost = (e: Event) => {
    e.preventDefault();
    if (this.#dead) return;
    this.dispose();
    this.#o.onLost?.();
  };
  dispose() {
    if (this.#dead) return;
    this.#dead = true;
    this.#run();
    this.#bin.abort();
    this.#resize.disconnect();
    document.removeEventListener("visibilitychange", this.#hide);
    this.#canvas.removeEventListener("webglcontextlost", this.#lost);
    this.#who?.dispose();
    this.#painting?.dispose();
    this.#motes.dispose();
    this.pours.dispose();
    this.places.dispose();
    this.flasks.dispose();
    this.#needles.dispose();
    this.#shadow.geometry.dispose();
    (this.#shadow.material as T.Material).dispose();
    this.#gl.dispose();
    this.#gl.forceContextLoss();
  }
}
