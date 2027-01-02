import * as T from "three";
import { bring, type Files } from "../ahead";
import { characterById, type Player, summon } from "../characters";
import { pacer } from "../pace";
import { Circles } from "../street/circles";
import { type Fine, fineOf } from "../street/fine";
import { Meter } from "../street/meter";
import { Pictures } from "../street/place/place";
import { type Level, savedLevel } from "../street/quality";
import type { Sound } from "../street/sound";
import { type PlaceData, readPlace } from "../town/data";
import { placeById } from "../town/places";
import { PlaceScene } from "../town/scene";
import { another, flat, GIANT, giant, type Joy, joys, small, stands } from "./joys";
import { Halo, Letters, Waves } from "./letters";
import { drawnOf, floorOf, type House, LOOP, streetOf } from "./street";
import { floats, meetings, type Some, type Thing, Things, thingFiles } from "./things";
import { AT, aside, bend, braked, PIECE, pace, pieceOf, SIDE, type Side, sideOf } from "./track";

/** One place where the way splits. */
export interface Fork {
  /** The pair of words, by its id. */
  pair: string;
  /** What is on the left and on the right, and which of them is said: 0 or 1. */
  words: readonly [string, string];
  says: 0 | 1;
  /** Who calls it: the place in `callers`. */
  who: number;
  /** What floats over the circles: the things, or only the letters of the sound. */
  shows: "things" | "sounds";
  letters: readonly [string, string];
  /** The pair is new: first one hears both. */
  meets: boolean;
}
export type Phase =
  "waits" | "runs" | "meets" | "asks" | "stands" | "learns" | "shows" | "right" | "wrong" | "told" | "ends";
/** One step of an example: two other words, and which of them is said now, or none. */
export interface Shown {
  words: readonly [string, string];
  says: 0 | 1 | null;
}
/** What is there to be shown on the page. */
export interface Says {
  phase: Phase;
  /** The word that is written now, when one is. */
  word?: string;
}
export interface RaceOptions {
  character?: string | null;
  /** Who calls the words. The one who runs isn't one of them. */
  callers: readonly string[];
  calm: boolean;
  adapt: boolean;
  sound: Sound;
  /** The next place where the way splits, or null at the end. */
  next(): Fork | null;
  onPicked(fork: Fork, right: boolean): void;
  onSays(says: Says): void;
  /** Says a word in somebody's voice, or something funny about both, and tells how long it is, in seconds. */
  say(who: number, what: string): number;
  onProgress?(share: number): void;
  onLost?(): void;
}

const MINT = new T.Color("#4dffb0");
const AMBER = new T.Color("#ffc46b");
const PAINT = { inked: false, line: "#d8fbff", fill: ["#123a5c"], wear: 0.25 };
/** So many small ones a thing bursts into. */
const SMALL = 9;
/** Seconds between two words that one compares. */
const PAUSE = 0.55;
/**
 * While she stopped to learn the two: how far before her they stand, how far from the middle, how high they and their words
 * are, how much nearer their circles lie, and how big they are.
 */
const NEAR = {
  upright: { ahead: 4.6, side: 1.42, y: 2.75, word: 1.5, ring: 0, size: 0.8, halo: 0.74 },
  wide: { ahead: 3.4, side: 2.5, y: 2.62, word: 1.32, ring: 1.35, size: 0.84, halo: 0.8 },
};
/** Where the two words stand in the picture, left and right, as shares of its width and height. */
export type Spots = readonly [readonly [x: number, y: number], readonly [x: number, y: number]];
/**
 * The wet ground shows the street once more, and all of that is drawn a second time. So it shows what one would miss there:
 * whoever runs, without what is small on her, the things, and the houses up to so many metres from whoever looks.
 */
const WET = { far: 46, small: 1000 };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (dt: number, k: number) => 1 - Math.exp(-dt * k);
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 1.7 * (t - 1) ** 3 + 0.7 * (t - 1) ** 2);
/** The ink around a character. It is drawn on its own. */
const linesOf = (who: Player) => {
  const lines: T.Object3D[] = [];
  who.group.traverse((o) => {
    if (o.name.endsWith("-line")) lines.push(o);
  });
  return lines;
};
/** What is so small on a character that nobody misses it in a puddle. */
const smallOf = (who: Player) => {
  const small: T.Object3D[] = [];
  who.group.traverse((o) => {
    if (o instanceof T.Mesh && (o.geometry.index?.count ?? 0) / 3 < WET.small) small.push(o);
  });
  return small;
};
/** The shadow that a character brings isn't drawn: here it is a soft disc. */
const unmarked = (who: Player) =>
  who.group.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.ShaderMaterial && o.material.stencilWrite)
      o.visible = false;
  });
const disc = () =>
  new T.Mesh(
    new T.CircleGeometry(0.5, 32).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      vertexShader:
        "varying vec2 q;void main(){q=position.xz/.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 q;void main(){gl_FragColor=vec4(.03,.03,.09,.55*smoothstep(1.,.2,length(q)));}",
    }),
  );

/** What floats over a circle. */
interface Float {
  readonly holder: T.Group;
  readonly things: Map<string, Thing>;
  readonly letters: Letters;
  readonly halo: Halo;
  name: string;
  /** From 0, not there, to 1. */
  show: number;
  wants: number;
  lit: number;
  /** It was taken, and goes along with whoever runs. */
  taken: number;
}

/** What the race is made of, without whoever runs. */
export const raceFiles = (): Files => {
  const [times, square, chemistry] = ["times", "square", "chemistry"].map(placeById);
  return [
    times?.file,
    square?.file,
    ...["left", "right", "far", "props", "things"].map((k) => times?.pictures[k]),
    square?.pictures.corner,
    square?.pictures.bricks,
    chemistry?.pictures.sky,
    ...thingFiles,
  ].filter((f): f is string => !!f);
};
export const raceSize = 2_900_000;

/**
 * A race by ear. Somebody calls a word, the way splits, and only the sound tells which side is the right one. She runs by
 * herself. The stick chooses the side, and pulled back it stops her. Nobody is ever hurried: near the circles she waits.
 */
export class Race {
  readonly meter = new Meter();
  readonly #o: RaceOptions;
  readonly #canvas: HTMLCanvasElement;
  readonly #gl: T.WebGLRenderer;
  readonly #camera = new T.PerspectiveCamera(50, 1, 0.25, 900);
  readonly #bin = new AbortController();
  readonly #pictures = new Pictures(this.#bin.signal);
  readonly #resize: ResizeObserver;
  readonly #level: Level = savedLevel();
  readonly #fine: Fine;
  #place!: PlaceScene;
  /** All that stands still: it comes along piece by piece, and whoever runs never jumps. */
  #still: T.Object3D[] = [];
  #lamps: T.Vector3[] = [];
  readonly #away = { value: 0 };
  #who!: Player;
  #lines: T.Object3D[] = [];
  #trifles: T.Object3D[] = [];
  readonly #shadow = disc();
  readonly #callers: { is: Player; shadow: T.Mesh; at: T.Vector3; out: number; here: boolean }[] = [];
  #things!: Things;
  #floats!: [Float, Float];
  readonly #meeting = new T.Group();
  #both: [Thing, Thing] | null = null;
  /** Words that aren't things stand there themselves, side by side. */
  readonly #boards: readonly [Letters, Letters] = [new Letters(), new Letters()];
  #written = false;
  /** What the thing does when its way was found, and the small ones it may burst into. */
  #joy: Joy | null = null;
  #small!: Some;
  #giant: { thing: Thing; holder: T.Group; shadow: T.Mesh; t: number; s: number; landed: boolean } | null =
    null;
  /** The example that is looked at now. */
  #shown: Shown | null = null;
  /** She stopped to learn the two. What was heard there last, and whether it was slowly. */
  #learns = false;
  #touched: { i: 0 | 1; slowly: boolean } | null = null;
  /** From 0, over their circles far ahead, to 1, here before her. */
  #here = 0;
  /** The list of help is open: she waits. */
  #rests = false;
  #metShow = 0;
  #metWants = 0;
  readonly #waves = new Waves();
  #rings!: Circles;
  readonly #floor = {
    side: { value: 1 },
    picked: { value: 0 },
    flow: { value: 0 },
    pick: { value: new T.Vector3(0.3, 1, 0.69) },
    voice: { value: new T.Vector2(0, 0) },
  };
  /** How far she ran, and how far from the middle she is. */
  #s = LOOP * PIECE - 4;
  #x = 0;
  #speed = 0;
  #turn = Math.PI;
  #yaw = 0;
  #eyeX = 0;
  #wide = 0;
  #stick = { x: 0, y: 0 };
  #side: Side | 0 = 0;
  #phase: Phase = "waits";
  #fork: Fork | null = null;
  /** The piece that the fork is in. */
  #n = LOOP;
  #ready = -1;
  #picked = false;
  /** The way round the house that she took the last time. She stays on it to its end. */
  #came: Side | 0 = 0;
  #inRow = 0;
  #called = false;
  #time = 0;
  /** What happens next by itself, and when. */
  #later: { at: number; go(): void }[] = [];
  #stood = 0;
  #raf = 0;
  #last = 0;
  #dead = false;
  #steps = pacer();

  constructor(canvas: HTMLCanvasElement, options: RaceOptions) {
    this.#canvas = canvas;
    this.#o = options;
    this.#gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.#fine = fineOf(canvas, this.#gl.getContext(), {
      level: this.#level,
      adapt: options.adapt,
      // The wet ground shows the whole street once more. In every second picture it may be the one from before.
      spare: () => {
        const more = !this.#place.sparing;
        this.#place.sparing = true;
        return more;
      },
    });
    canvas.addEventListener("webglcontextlost", this.#lost);
    document.addEventListener("visibilitychange", this.#hide);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(canvas);
  }
  get drawn() {
    const { calls, triangles } = this.#gl.info.render;
    return { calls, triangles };
  }
  get phase() {
    return this.#phase;
  }
  /** For the tests: where she is, what was said, and on which side it is. */
  get where() {
    const f = this.#fork;
    return {
      s: this.#s,
      x: this.#x,
      speed: this.#speed,
      phase: this.#phase,
      says: f ? (f.says ? 1 : -1) : 0,
    };
  }

  async load() {
    const { signal } = this.#bin;
    let have = 0;
    const count = (n: number) => {
      have += n;
      this.#o.onProgress?.(Math.min(0.97, have / (raceSize + 320_000)));
    };
    const [times, square, chemistry] = (["times", "square", "chemistry"] as const).map((id) => placeById(id));
    if (!times || !square || !chemistry) throw new Error("A street is missing");
    const from: [string, string | undefined][] = [
      ...["left", "right", "far", "props", "things"].map((k): [string, string | undefined] => [
        k,
        times.pictures[k],
      ]),
      ["corner", square.pictures.corner],
      ["bricks", square.pictures.bricks],
      ["sky", chemistry.pictures.sky],
    ];
    const [a, b, things, who, pictures] = await Promise.all([
      readPlace(times.file, count, signal),
      readPlace(square.file, count, signal),
      Things.load(signal, count),
      this.#summon(this.#o.character, count),
      Promise.all(
        from.map(async ([k, url]) => {
          const t = await this.#pictures.get(url ?? "", 4096, count, T.NoColorSpace);
          t.anisotropy = 8;
          return [k, t] as const;
        }),
      ),
    ]);
    if (this.#dead) return who.dispose();
    this.#things = things;
    const tex = Object.fromEntries(pictures);
    for (const k of ["bricks"]) if (tex[k]) tex[k].wrapS = tex[k].wrapT = T.RepeatWrapping;
    const { data, parts, houses } = streetOf(a.parts, b.parts, MOOD);
    data.boxes = a.place.boxes;
    this.#place = new PlaceScene(data, parts, tex, this.#level < 2, true);
    this.#settle();
    this.#houses = houses.flatMap((h) => {
      const mesh = this.#place.apart.get(h.name);
      return mesh ? [{ ...h, mesh }] : [];
    });
    this.#who = who;
    unmarked(who);
    this.#lines = linesOf(who);
    this.#trifles = smallOf(who);
    who.onSound = (name) => this.#o.sound.play(name);
    const { scene } = this.#place;
    this.#rings = new Circles(PAINT, "#59e4ff", 2, false);
    this.#floats = [this.#float(), this.#float()];
    this.#small = things.some(SMALL);
    const glows = [
      this.#rings.group,
      this.#waves.mesh,
      ...this.#floats.flatMap((f) => [f.letters.mesh, f.halo.mesh]),
      ...this.#boards.map((b) => b.mesh),
    ];
    this.#place.glows.push(...glows);
    scene.add(who.group, this.#shadow, this.#meeting, this.#waves.mesh, this.#rings.group, this.#small.mesh);
    for (const f of this.#floats) scene.add(f.holder, f.letters.mesh, f.halo.mesh);
    for (const b of this.#boards) scene.add(b.mesh);
    this.#fit();
    this.#fork = this.#o.next();
    this.#lay();
    // The first one who calls is there before one begins. The others come while one runs.
    const first = this.#fork?.who ?? 0;
    await this.#calls(first);
    if (this.#dead) return;
    this.#stand();
    await this.#gl.compileAsync(scene, this.#camera);
    if (this.#dead) return;
    this.#frame(0);
    this.#raf = requestAnimationFrame(this.#tick);
    this.#o.onProgress?.(1);
    this.#tell("waits");
    for (let i = 0; i < this.#o.callers.length; i++) if (i !== first) await this.#calls(i).catch(() => {});
  }
  /** The street moves along under whoever runs, piece by piece. */
  #settle() {
    const { scene, ground } = this.#place;
    const m = ground.material;
    Object.assign(m.uniforms, this.#floor);
    m.fragmentShader = m.fragmentShader.replace("void main(){", `${floorOf.head}void main(){`);
    // The ground is under her wherever she is.
    ground.frustumCulled = false;
    const sky = scene.children.find((o) => o.renderOrder === -1);
    this.#still = scene.children.filter((o) => o !== sky);
    for (const o of this.#still) {
      if (!(o instanceof T.Mesh) || !(o.material instanceof T.ShaderMaterial)) continue;
      const { material } = o;
      const L = material.uniforms.L?.value as T.Vector3[] | undefined;
      if (L) this.#lamps = L.slice(0, -1);
      // The trees stand by what is written in them, and not by where their mesh is.
      if (!material.vertexShader.includes("attribute vec2 corner")) continue;
      material.uniforms.away = this.#away;
      material.vertexShader = material.vertexShader
        .replace("attribute float shade;", "uniform float away;attribute float shade;")
        .replace("cameraPosition.xz-position.xz", "cameraPosition.xz-position.xz-vec2(0.,away)")
        .replace("vP=position+", "vP=position+vec3(0.,0.,away)+")
        .replace("vT=vec3(position.x,vP.y,position.z)", "vT=vec3(position.x,vP.y,position.z+away)");
    }
  }
  #houses: (House & { mesh: T.Mesh })[] = [];
  /** From afar a house is drawn without its small parts, which one wouldn't see. */
  #spares() {
    const { x, z } = this.#camera.position;
    this.#dry = [];
    for (const { mesh, x: a, z: b, areas } of this.#houses) {
      const far = Math.hypot(a - x, b - this.#moved - z);
      mesh.geometry.setDrawRange(0, 3 * drawnOf(areas, Math.max(8, far - 7)));
      if (far > WET.far) this.#dry.push(mesh);
    }
  }
  /** The houses that the wet ground doesn't show. */
  #dry: T.Object3D[] = [];
  #moved = 0;
  #along() {
    // She is in the second or the third piece of those that stand.
    const first = Math.floor((this.#s - LOOP * PIECE + 22) / (LOOP * PIECE)) * LOOP;
    const by = first * PIECE;
    if (by === this.#moved) return;
    const step = by - this.#moved;
    this.#moved = by;
    for (const o of this.#still) o.position.z = -by;
    for (const l of this.#lamps) l.z -= step;
    this.#away.value = -by;
  }

  // ---- Who is there

  #summon(id?: string | null, count?: (n: number) => void) {
    return summon(characterById(id), LIGHT, () => this.#o.calm, this.#bin.signal, count);
  }
  async #calls(i: number) {
    const id = this.#o.callers[i];
    if (!id || this.#callers[i]) return;
    const is = await this.#summon(id);
    if (this.#dead) return is.dispose();
    unmarked(is);
    // They stand a way off, where one doesn't see the ink around them. So two cost about as much as whoever runs.
    for (const l of linesOf(is)) l.visible = false;
    await this.#gl.compileAsync(is.group, this.#camera, this.#place.scene);
    if (this.#dead) return is.dispose();
    const shadow = disc();
    is.group.visible = shadow.visible = false;
    this.#callers[i] = { is, shadow, at: new T.Vector3(), out: 0, here: false };
    this.#place.scene.add(is.group, shadow);
    this.#stand();
  }
  /** Whoever calls the next word comes to the side of the way. At the end the last one waits there. */
  #stand() {
    const f = this.#fork;
    const from = this.#n * PIECE;
    this.#callers.forEach((c, i) => {
      if (!c) return;
      if (f) {
        c.here = i === f.who;
        // On the side away from the button, and nearer in a tall picture.
        const x = (this.#n % 2 ? 1 : -1) * (this.#upright ? 2.9 : 3.8);
        if (c.here) c.at.set(x, 0, -(from + AT.caller + (f.meets ? 7 : 0)));
      } else {
        c.here = i === (this.#heard?.who ?? 0);
        c.at.set(this.#upright ? 1.5 : 2.2, 0, -(from + 15.5));
      }
      c.is.group.visible = c.shadow.visible = c.here;
    });
  }
  get #upright() {
    return this.#camera.aspect < 1;
  }

  // ---- What floats over the circles, and what stands on the other way

  #float(): Float {
    return {
      holder: new T.Group(),
      things: new Map(),
      letters: new Letters(),
      halo: new Halo(),
      name: "",
      show: 0,
      wants: 0,
      lit: 0,
      taken: 0,
    };
  }
  /** What one of the two sides is: a thing, or only the letters of its sound. */
  #hang(one: Float, f: Pick<Fork, "words" | "shows" | "letters">, i: number) {
    for (const t of one.things.values()) t.group.visible = false;
    const word = f.words[i] as string;
    one.name = f.shows === "things" ? word : "";
    if (f.shows === "sounds") return one.letters.write(f.letters[i] as string);
    let thing = one.things.get(word);
    if (!thing) {
      thing = this.#things.make(word);
      const [size = 2, , tilt = 0] = floats[word] ?? [];
      thing.group.scale.setScalar(size);
      // It turns around its middle.
      thing.group.position.y = (-thing.size.y * size) / 2;
      const spin = new T.Group().add(thing.group);
      spin.name = word;
      // It leans towards whoever looks, however it is turned.
      spin.rotation.x = tilt;
      one.holder.add(spin);
      one.things.set(word, thing);
    }
    thing.group.visible = true;
  }
  /** Lays the next place where the way splits. It is still behind the round house. */
  #lay() {
    const f = this.#fork;
    this.#n = Math.max(this.#n, LOOP);
    this.#ready = this.#n;
    this.#side = 0;
    this.#picked = false;
    this.#called = false;
    this.#floats.forEach((one, i) => {
      for (const t of one.things.values()) t.group.visible = false;
      one.show = 0;
      one.lit = 0;
      one.taken = 0;
      one.wants = f ? 1 : 0;
      this.#rings.show(i, !!f, true);
      if (f) this.#hang(one, f, i);
    });
    const at = -(this.#n * PIECE + AT.rings);
    this.#rings.place(0, -SIDE, at);
    this.#rings.place(1, SIDE, at);
    for (const t of this.#both ?? []) {
      t.group.removeFromParent();
      t.dispose();
    }
    this.#both = null;
    this.#shown = null;
    this.#learns = false;
    this.#small.mesh.visible = false;
    this.#metShow = this.#metWants = 0;
    if (!f) return;
    const wrong: Side = f.says ? -1 : 1;
    const s = this.#n * PIECE + AT.meets;
    const put = meetings[f.pair];
    this.#written = !put;
    if (!put) {
      this.#boards.forEach((b, i) => {
        b.write(f.words[i] as string);
        b.mesh.position.set(wrong * aside(s) + (i ? 1.6 : -1.6), 2.3, -s);
      });
      return;
    }
    // In the order of the fork: what is on the left, and what is on the right.
    const made = put.map(([name, size, x, y, z, ty = 0, tx = 0, tz = 0]) => {
      const t = this.#things.make(name);
      t.group.scale.setScalar(size);
      t.group.position.set(x, y, z);
      t.group.rotation.set(tx, ty, tz);
      this.#meeting.add(t.group);
      return [name, t] as const;
    });
    this.#both = f.words.map((w) => made.find(([name]) => name === w)?.[1]) as [Thing, Thing];
    this.#meeting.position.set(wrong * aside(s), 0, -s);
    this.#meeting.rotation.y = -wrong * 0.16;
  }

  // ---- What is said

  #after(seconds: number, go: () => void) {
    this.#later.push({ at: this.#time + seconds, go });
  }
  #tell(phase: Phase, word?: string) {
    this.#phase = phase;
    this.#o.onSays({ phase, word });
  }
  /** The one who calls says something, with light going out of the mouth and along the way. */
  #speaks(what: string, lights?: (on: boolean) => void): number {
    const f = this.#fork;
    if (!f) return 0;
    const long = this.#o.say(f.who, what);
    this.#heard = { who: f.who, what };
    const c = this.#callers[f.who];
    if (c?.here) {
      c.is.cheer();
      this.#waves.mesh.position.set(c.at.x + c.out, 1.95, c.at.z + 0.25);
      this.#waves.speak(long);
    }
    this.#floor.voice.value.set(-(c?.at.z ?? 0) - 3, 1);
    lights?.(true);
    if (lights) this.#after(long, () => lights(false));
    return long;
  }
  /** Both words, one after the other, each with its own thing in the light. */
  #compares(first: 0 | 1, light: (i: 0 | 1, on: boolean) => void, phase: Phase, then: () => void) {
    const f = this.#fork;
    if (!f) return;
    this.#twice = () => this.#compares(first, light, phase, then);
    const one = f.words[first] as string;
    const two = f.words[first ? 0 : 1] as string;
    this.#tell(phase, one);
    const a = this.#speaks(one, (on) => light(first, on));
    this.#after(a + PAUSE, () => {
      this.#tell(phase, two);
      const b = this.#speaks(two, (on) => light(first ? 0 : 1, on));
      this.#after(b + 0.5, () => {
        this.#twice = null;
        then();
      });
    });
  }
  #call() {
    const f = this.#fork;
    if (!f) return;
    this.#called = true;
    this.#tell("asks");
    this.#speaks(f.words[f.says] as string);
  }
  /** Both are being compared now, and this begins it again. */
  #twice: (() => void) | null = null;
  /** What was said last, and by whom. */
  #heard: { who: number; what: string } | null = null;
  /**
   * Hears it again, at any moment: the word one has to choose by, both when both are told, and otherwise whatever was
   * said last. Slowly is only for the word one has to choose by.
   */
  again(slowly = false) {
    if (!this.can.again) return;
    const f = this.#fork;
    if (this.#phase === "asks" || this.#phase === "stands") {
      const word = f?.words[f.says] as string;
      return void this.#speaks(slowly ? `slow-${word}` : word);
    }
    if (this.#phase === "shows") return this.shows(this.#shown);
    if (this.#phase === "learns") {
      this.#quiet();
      return this.#hearsBoth();
    }
    if (this.#phase === "told" || this.#twice) {
      const twice = this.#twice;
      this.#quiet();
      return twice ? twice() : this.#both_();
    }
    // Somebody who was passed already calls it once more.
    if (this.#heard) this.#o.say(this.#heard.who, this.#heard.what);
  }
  /** Nothing more comes by itself, and nothing is lit. */
  #quiet() {
    this.#later = [];
    for (const i of [0, 1] as const) {
      this.#shines(i, false);
      this.#meets(i, false);
    }
  }
  /** She waits while one looks at what helps, and runs on from there. */
  rest(on: boolean) {
    this.#rests = on;
    if (on && !this.#picked) this.#side = 0;
  }
  /**
   * An example: two other words hang over the circles, and each is heard with its thing in the light. Without a step one's
   * own question is back, and its word is said again.
   */
  shows(step: Shown | null) {
    const f = this.#fork;
    const now = this.#phase;
    if (!f || (now !== "asks" && now !== "stands" && now !== "shows")) return;
    this.#quiet();
    this.#side = 0;
    const words = (step ?? f).words;
    if (words.join() !== (this.#shown ?? f).words.join())
      this.#floats.forEach((one, i) => {
        one.show = 0;
        this.#hang(one, step ? { words, shows: "things", letters: f.letters } : f, i);
      });
    this.#shown = step;
    if (!step) return this.#call();
    const { says } = step;
    this.#tell("shows", says === null ? undefined : words[says]);
    if (says !== null) this.#speaks(words[says] as string, (on) => this.#shines(says, on));
  }
  /** Whether one may stop now and learn the two: until one turned. */
  get #may() {
    const now = this.#phase;
    return !!this.#fork && (now === "runs" || now === "meets" || now === "asks" || now === "stands");
  }
  /**
   * She stops, and both circles come to her with what is over them. Each of the two is heard, the left one first, so nothing
   * tells which of them was asked.
   */
  learn() {
    if (!this.#may) return;
    this.#quiet();
    this.#side = 0;
    this.#learns = true;
    this.#touched = null;
    this.#reveals(true);
    this.#hearsBoth();
  }
  #hearsBoth() {
    this.#touched = null;
    this.#compares(
      0,
      (i, on) => this.#shines(i, on),
      "learns",
      () => this.#tell("learns"),
    );
  }
  /** One of the two is said again. The same one once more is said slowly. */
  hear(i: 0 | 1) {
    const f = this.#fork;
    if (!f || this.#phase !== "learns") return;
    this.#quiet();
    this.#twice = null;
    const slowly = this.#touched?.i === i && !this.#touched.slowly;
    this.#touched = { i, slowly };
    const word = f.words[i] as string;
    this.#tell("learns", word);
    const long = this.#speaks(slowly ? `slow-${word}` : word, (on) => this.#shines(i, on));
    this.#after(long + 0.2, () => this.#tell("learns"));
  }
  /** Where only letters hang and there are things, they come instead of the letters, and go again. */
  #reveals(on: boolean) {
    const f = this.#fork;
    if (!f || f.shows === "things" || !this.#things.shape(f.words[0])) return;
    this.#floats.forEach((one, i) => {
      one.show = 0;
      this.#hang(one, on ? { ...f, shows: "things" } : f, i);
    });
  }
  /** Back to the run: the circles go where they were, and the word that was asked is said again. */
  #runsOn() {
    const f = this.#fork;
    if (!f) return;
    this.#quiet();
    this.#twice = null;
    this.#learns = false;
    this.#reveals(false);
    // Where both are met first, they were just met.
    if (this.#called || f.meets) return this.#call();
    this.#tell("runs");
  }
  /** Where the two words stand in the picture while she learns them. */
  get spots(): Spots {
    const at = this.#upright ? NEAR.upright : NEAR.wide;
    const eye = this.#camera.clone();
    eye.fov = this.#upright ? 64 : 48;
    const back = this.#upright ? 5.4 : 5.2;
    eye.position.set(0, this.#upright ? 3.15 : 2.75, back);
    eye.lookAt(0, this.#upright ? 1.75 : 1.95, -6);
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    const spot = (side: number) => {
      const q = new T.Vector3(side * at.side, at.word, -at.ahead).project(eye);
      return [(q.x + 1) / 2, (1 - q.y) / 2] as const;
    };
    return [spot(-1), spot(1)];
  }
  #shines(i: 0 | 1, on: boolean) {
    const f = this.#floats[i];
    if (f) f.lit = on ? 1 : 0;
  }
  #both_() {
    const f = this.#fork;
    if (!f) return;
    this.#compares(
      f.says,
      (i, on) => this.#meets(i, on),
      "wrong",
      () => {
        // What one meets there is also said, because it is funny.
        this.#tell("told");
        if (!this.#both) return;
        this.#speaks(f.pair, (on) => {
          this.#meets(0, on);
          this.#meets(1, on);
        });
      },
    );
  }
  #glow: [number, number] = [0, 0];
  #meets(i: 0 | 1, on: boolean) {
    this.#glow[i] = on ? 1 : 0;
  }
  get can() {
    return {
      go: ["waits", "learns", "told", "ends"].includes(this.#phase),
      learn: this.#may,
      again: this.#heard !== null,
    };
  }
  /** Goes on: from the beginning, and from what one met. */
  go() {
    if (this.#phase === "waits") return this.#tell("runs");
    if (this.#phase === "learns") return this.#runsOn();
    if (this.#phase !== "told") return;
    this.#later = [];
    this.#twice = null;
    this.#glow = [0, 0];
    this.#metWants = 0;
    this.#o.sound.play("throw");
    this.#tell("runs");
  }
  /** Another round, from where one is. */
  restart() {
    this.#inRow = 0;
    this.#n = pieceOf(this.#s) + 1;
    this.#fork = this.#o.next();
    this.#lay();
    this.#stand();
    this.#tell("runs");
  }
  steer(x: number, y: number) {
    // While she learns the two, a push to a side says what is there.
    const [old, side] = [sideOf(this.#stick.x), sideOf(x)];
    this.#stick = { x, y };
    if (side && side !== old && this.#phase === "learns") this.hear(side < 0 ? 0 : 1);
  }
  /** A finger on a side of the picture means that side. */
  lean(side: Side) {
    if (this.#phase === "learns") return this.hear(side < 0 ? 0 : 1);
    if (!this.#picked && !this.#rests && this.#phase !== "shows") this.#side = side;
  }

  // ---- Every picture

  #tick = (now: number) => {
    if (this.#dead) return;
    this.#raf = requestAnimationFrame(this.#tick);
    const gone = (now - (this.#last || now)) / 1000;
    this.#last = now;
    this.meter.frame(now);
    this.#steps(gone, (dt, drawn) => this.#dead || this.#frame(dt, drawn));
    if (this.#fine.frame(now)) this.#fit();
    if (this.meter.times.length > 2000) this.meter.times.splice(0, 1000);
  };

  #frame(dt: number, drawn = true) {
    this.#time += dt;
    const due = this.#later.filter((l) => l.at <= this.#time);
    if (due.length) {
      this.#later = this.#later.filter((l) => l.at > this.#time);
      for (const l of due) l.go();
    }
    this.#runs(dt);
    this.#along();
    this.#shows(dt);
    this.#looks(dt);
    this.#spares();
    if (drawn && dt >= 0)
      this.#place.draw(this.#gl, this.#camera, [
        this.#shadow,
        ...(this.#giant ? [this.#giant.shadow] : []),
        // Nobody sees the ink in a puddle.
        ...this.#lines,
        ...this.#trifles,
        ...this.#floats.flatMap((f) => [...f.things.values()].map((t) => t.line)),
        ...(this.#both ?? []).map((t) => t.line),
        ...this.#callers.flatMap((c) => (c ? [c.shadow, c.is.group] : [])),
        ...this.#dry,
      ]);
  }

  #runs(dt: number) {
    const p = this.#s - this.#n * PIECE;
    const f = this.#fork;
    const phase = this.#phase;
    // Which side: a push of the stick, and it stays until another one.
    const push = sideOf(this.#stick.x);
    if (
      push &&
      !this.#picked &&
      !this.#rests &&
      f &&
      (phase === "asks" || phase === "stands" || phase === "meets" || phase === "runs")
    )
      this.#side = push;
    const back = this.#stick.y < -0.55;
    const chosen = this.#picked || Math.abs(this.#x) > SIDE * 0.62;
    let want = phase === "waits" || back ? 0 : pace(this.#inRow);
    if (phase === "right" && p < AT.back) want *= 1.35;
    if (!this.#picked && f) {
      if (p > 3 && f.meets && !this.#called) want = Math.min(want, 1.75);
      if (this.#rests || phase === "shows" || phase === "learns") want = 0;
      want = braked(want, this.#s, chosen && this.#side !== 0);
      // Before the word was said nobody has to choose.
      if (!this.#called && p > AT.stands - 7) want = Math.min(want, 1);
    }
    if (phase === "wrong" || phase === "told") want = Math.min(want, Math.max(0, (AT.stops - p) * 2.2));
    if (phase === "told") want = 0;
    if (phase === "ends") want = Math.min(want, Math.max(0, (11.5 - p) * 1.4));
    this.#speed += (want - this.#speed) * ease(dt, want < this.#speed ? 7 : 3.2);
    if (this.#speed < 0.02) this.#speed = 0;
    const old = { s: this.#s, x: this.#x };
    this.#s += this.#speed * dt;
    // Nobody runs past the circles without a side.
    if (f && !this.#picked && !this.#side)
      this.#s = Math.min(this.#s, Math.max(old.s, this.#n * PIECE + AT.rings - 0.5));
    const now = this.#s - this.#n * PIECE;
    const round = this.#picked ? this.#side : now < 0 ? this.#came : 0;
    const to = round ? round * aside(this.#s) : this.#side * (now < AT.rings - 21 ? 1.1 : SIDE);
    // Sideways no faster than one runs.
    const most = Math.max(3.4, this.#speed * 0.75) * dt;
    this.#x +=
      round && (now < 0 || now > AT.rings + 1)
        ? (to - this.#x) * ease(dt, 14)
        : clamp(to - this.#x, -most, most);
    const [ds, dx] = [this.#s - old.s, this.#x - old.x];
    const gone = Math.hypot(ds, dx);
    const before = this.#turn;
    if (gone > 0.004 && dt > 0) {
      const way = Math.PI - Math.atan2(dx, Math.max(ds, 0.001));
      this.#turn += angle(way - this.#turn) * ease(dt, 11);
    } else if (phase === "told" || phase === "wrong") this.#turn += angle(Math.PI - this.#turn) * ease(dt, 5);
    this.#who.move(
      dt,
      {
        x: this.#x,
        y: 0,
        z: -this.#s,
        facing: this.#turn,
        speed: dt > 0 ? gone / dt : 0,
        turn: dt > 0 ? angle(this.#turn - before) / dt : 0,
      },
      { upright: this.#upright },
    );
    this.#shadow.position.set(this.#x, 0.02, -this.#s);
    this.#feels(now, dt);
  }
  /** What begins where. */
  #feels(p: number, dt: number) {
    const f = this.#fork;
    const phase = this.#phase;
    if (phase === "waits" || phase === "ends") return;
    if (f && phase === "runs" && !this.#called && !this.#picked && !this.#later.length) {
      if (f.meets && p > 1)
        this.#compares(
          0,
          (i, on) => this.#shines(i, on),
          "meets",
          () => this.#call(),
        );
      else if (!f.meets && p > AT.call) this.#call();
    }
    if (phase === "asks" || phase === "stands") {
      const stands = this.#speed < 0.4 && p > AT.stands - 2 && !this.#side;
      this.#stood = stands ? this.#stood + dt : 0;
      if (stands && phase === "asks" && this.#stood > 0.5) this.#tell("stands");
      if (!stands && phase === "stands") this.#tell("asks");
    }
    if (f && !this.#picked && p >= AT.rings - 0.4 && this.#side) this.#pick(f);
    if (phase === "wrong" && p > AT.stops - 0.5 && this.#speed < 0.5 && !this.#later.length) {
      this.#later = [];
      this.#both_();
    }
    // Behind the round house the next one is laid.
    if (this.#picked && p > AT.back - 3 && this.#ready === this.#n) {
      this.#n++;
      this.#fork = this.#o.next();
      this.#lay();
      this.#stand();
      this.#tell(this.#fork ? "runs" : "ends");
      if (!this.#fork)
        this.#after(1.6, () => {
          for (const c of this.#callers) if (c?.here) c.is.cheer();
        });
    }
  }
  #pick(f: Fork) {
    this.#picked = true;
    this.#came = this.#side || 1;
    this.#later = [];
    const i = this.#side < 0 ? 0 : 1;
    const right = i === f.says;
    this.#floor.side.value = this.#side;
    (this.#floor.pick.value as T.Vector3).setFromColor(right ? MINT : AMBER);
    const [mine, other] = [this.#floats[i], this.#floats[i ? 0 : 1]];
    // Where only letters hung, the thing itself comes out of them.
    const shape = this.#things.shape(f.words[i] as string);
    if (right && mine) this.#hang(mine, { ...f, shows: shape ? "things" : "sounds", letters: f.words }, i);
    this.#joy = !right ? null : this.#o.calm ? "round" : another(this.#joy, shape ? joys : flat);
    if (this.#joy === "giant") this.#grows(f.words[i] as string);
    if (this.#joy === "many") this.#small.be(this.#things.few(f.words[i] as string) as T.BufferGeometry);
    if (mine) mine.taken = 0.001;
    if (other) other.wants = 0;
    this.#o.onPicked(f, right);
    if (right) {
      this.#inRow++;
      this.#o.sound.play("right");
      this.#who.glad();
      this.#tell("right", f.words[i] as string);
      // Once more, now that one knows which it was.
      this.#after(0.75, () => this.#speaks(f.words[i] as string));
    } else {
      this.#inRow = Math.max(0, this.#inRow - 2);
      this.#metWants = 1;
      this.#o.sound.play("throw");
      this.#tell("wrong");
    }
  }

  #shows(dt: number) {
    const { calm } = this.#o;
    const at = -(this.#ready * PIECE + AT.rings);
    const near = this.#ready * PIECE + AT.rings - this.#s;
    const f = this.#fork;
    const learns = this.#upright ? NEAR.upright : NEAR.wide;
    this.#here = calm ? Number(this.#learns) : this.#here + (Number(this.#learns) - this.#here) * ease(dt, 5);
    if (Math.abs(this.#here - Number(this.#learns)) < 0.002) this.#here = Number(this.#learns);
    const here = this.#here;
    // The way she looks, also where the street bends.
    const [sin, cos] = [Math.sin(this.#yaw), Math.cos(this.#yaw)];
    this.#floats.forEach((one, i) => {
      const side = i ? 1 : -1;
      if (one.taken) one.taken += dt;
      const joy = one.taken && !calm ? this.#joy : null;
      const gone = one.taken && !joy ? clamp((one.taken - 1.1) / 0.35, 0, 1) : 0;
      one.show = clamp(one.show + (one.wants ? dt / 0.5 : -dt / 0.35), 0, 1);
      const size = (calm ? one.show : pop(one.show)) * (1 - gone);
      const word = one.name;
      const from = {
        x: T.MathUtils.lerp(side * SIDE, this.#x + side * learns.side * cos - learns.ahead * sin, here),
        y:
          T.MathUtils.lerp(3.05, learns.y, here) +
          (calm ? 0 : (0.1 - 0.05 * here) * Math.sin(this.#time * 2.1 + i * 2)),
        z: T.MathUtils.lerp(at, -this.#s - side * learns.side * sin - learns.ahead * cos, here),
      };
      // The circle lies a little nearer, so that the words have the ground behind them and not its edge.
      this.#rings.place(i, from.x + learns.ring * sin * here, from.z + learns.ring * cos * here);
      // Side by side there is less room, so a long thing such as a ship isn't longer than the others.
      const long = Math.min(1, 2.9 / (floats[one.name]?.[0] ?? 2.9));
      const close = T.MathUtils.lerp(1, learns.size * long, here);
      // A taken one comes along over her head, or does something of its own.
      const k = one.taken ? ease(one.taken, 9) : 0;
      const over = {
        x: T.MathUtils.lerp(from.x, this.#x, k),
        y: T.MathUtils.lerp(from.y, 3.5, k),
        z: T.MathUtils.lerp(from.z, -this.#s - 0.6, k),
        size: 1 - 0.56 * k,
        turn: k * one.taken * 5,
      };
      const high = ((floats[word]?.[0] ?? 2) * (one.things.get(word)?.size.y ?? 1)) / 2;
      const { x, y, z, ...is } = joy
        ? stands(joy, one.taken, from, { s: this.#s, x: this.#x, side: this.#side || 1 }, high)
        : over;
      one.holder.visible = !!word && size * is.size > 0.01;
      one.holder.position.set(x, y, z);
      one.holder.scale.setScalar(Math.max(0.001, size * (1 + 0.14 * one.lit) * is.size * close));
      if (joy === "many") this.#bursts(one.taken, from);
      const thing = one.things.get(word);
      const spin = one.holder.children.find((o) => o.name === word);
      const [, turn = 0] = floats[word] ?? [];
      if (spin)
        spin.rotation.y =
          turn + (calm || joy ? 0 : (0.4 - 0.24 * here) * Math.sin(this.#time * 0.9 + i)) + (calm ? 0 : is.turn);
      if (thing) thing.lit += (Math.max(one.lit, one.taken ? 0.7 : 0) - thing.lit) * ease(dt, 10);
      const { letters } = one;
      letters.show = word || !f ? 0 : size;
      letters.lit = one.lit;
      letters.mesh.position.set(x, y, z);
      letters.mesh.scale.setScalar(2.7 * close * Math.max(0.001, joy ? is.size * 1.25 : 1 - 0.3 * k));
      letters.step();
      one.halo.mesh.position.set(x, y, z);
      one.halo.mesh.scale.setScalar(4.1 * T.MathUtils.lerp(1, learns.halo, here));
      one.halo.set(f || one.taken ? size * (1 - k) : 0, one.lit);
      this.#rings.wake(
        i,
        clamp((62 - near) / 14, 0, 1) *
          (this.#picked ? clamp(1 - one.taken * 2, 0, 1) * (one.taken ? 1 : 0) : 1),
      );
    });
    // The circle of the side that she goes to lights up.
    const lit = this.#learns ? this.#floats.findIndex((o) => o.lit > 0) : -1;
    this.#rings.step(dt, this.#side && !this.#picked && near > -1 ? (this.#side > 0 ? 1 : 0) : lit, calm);
    this.#metShow = clamp(this.#metShow + (this.#metWants ? dt / 0.55 : -dt / 0.25), 0, 1);
    const met = calm ? this.#metShow : pop(this.#metShow);
    this.#meeting.visible = met > 0.01;
    this.#meeting.scale.setScalar(Math.max(0.001, met));
    this.#boards.forEach((b, i) => {
      b.show = this.#written ? Math.min(1, met) : 0;
      b.lit += ((this.#glow[i] as number) * 1.6 - b.lit) * ease(dt, 10);
      b.mesh.scale.setScalar(Math.max(0.001, met) * (3.1 + 0.35 * b.lit));
      b.step();
    });
    this.#both?.forEach((t, i) => {
      t.lit += ((this.#glow[i] as number) - t.lit) * ease(dt, 10);
    });
    if (this.#meeting.visible && !calm) this.#meeting.position.y = 0.05 + 0.05 * Math.sin(this.#time * 1.7);
    this.#waves.step(dt, calm);
    this.#stays(dt);
    const { picked, flow, voice } = this.#floor;
    picked.value += ((this.#picked ? 1 : 0) - picked.value) * ease(dt, this.#picked ? 9 : 3);
    if (!calm) flow.value += dt;
    voice.value.x += dt * 30;
    voice.value.y = Math.max(0, voice.value.y - dt / 1.5);
    for (const c of this.#callers) {
      if (!c?.here) continue;
      // While the two words stand there, whoever calls goes a little aside, so that nobody is behind them.
      const out = Math.sign(c.at.x) * (this.#upright ? 1.9 : 4) * Number(this.#learns);
      const step = clamp(out - c.out, -3.4 * dt, 3.4 * dt);
      c.out = calm ? out : c.out + step;
      const walks = !calm && Math.abs(step) > 0.001 && dt > 0;
      const { z } = c.at;
      const x = c.at.x + c.out;
      // Whoever was passed isn't drawn any more.
      c.is.group.visible = c.shadow.visible = z < 7 - this.#s;
      if (!c.is.group.visible) continue;
      c.is.move(
        dt,
        {
          x,
          y: 0,
          z,
          facing: walks ? (Math.sign(step) * Math.PI) / 2 : Math.atan2(this.#x - x, -this.#s + 2 - z),
          speed: walks ? Math.abs(step) / dt : 0,
          turn: 0,
        },
        { upright: this.#upright },
      );
      c.shadow.position.set(x, 0.02, z);
    }
  }

  /** It comes down where the two ways are one again, on the side one comes from. */
  #grows(word: string) {
    this.#gone();
    const thing = this.#things.make(word);
    const [size = 2, turn = 0, tilt = 0] = floats[word] ?? [];
    thing.group.scale.setScalar(size * GIANT.size);
    thing.group.rotation.set(tilt * 0.4, turn, 0);
    const holder = new T.Group().add(thing.group);
    const shadow = disc();
    const s = this.#n * PIECE + GIANT.s;
    holder.position.set(this.#side * GIANT.x, 0, -s);
    shadow.position.set(holder.position.x, 0.02, -s);
    holder.visible = shadow.visible = false;
    this.#place.scene.add(holder, shadow);
    this.#giant = { thing, holder, shadow, t: 0, s, landed: false };
  }
  #gone() {
    const g = this.#giant;
    if (!g) return;
    g.holder.removeFromParent();
    g.shadow.removeFromParent();
    g.thing.dispose();
    g.shadow.geometry.dispose();
    (g.shadow.material as T.Material).dispose();
    this.#giant = null;
  }
  #stays(dt: number) {
    const g = this.#giant;
    if (!g) return;
    g.t += dt;
    if (this.#s > g.s + 7) return this.#gone();
    const { here, y, flat, turn } = giant(g.t);
    g.holder.visible = g.shadow.visible = here;
    g.holder.position.y = y;
    g.holder.scale.set(1 + (1 - flat) * 0.6, flat, 1 + (1 - flat) * 0.6);
    g.holder.rotation.y = turn;
    g.shadow.scale.setScalar(4.2 * clamp(1.2 - y / 12, 0.2, 1));
    g.thing.lit = 0.35;
    if (g.landed || g.t < GIANT.lands) return;
    g.landed = true;
    this.#o.sound.play("thud");
  }
  readonly #one = new T.Vector3();
  /** The small ones fly up from where the thing was, and along with her. */
  #bursts(t: number, from: { y: number }) {
    const { mesh } = this.#small;
    mesh.visible = t > 0.14 && t < 2;
    if (!mesh.visible) return;
    for (let i = 0; i < SMALL; i++) {
      const { x, y, z, size, turn } = small(i, SMALL, t - 0.14);
      this.#small.put(i, this.#one.set(this.#x + x, from.y + y, -this.#s - 2.4 + z), size, turn);
    }
  }

  #looks(dt: number) {
    const upright = this.#upright;
    const told = this.#phase === "wrong" || this.#phase === "told";
    // Until the way is straight again the picture turns with it, also when the next question is there already.
    const round = this.#picked ? this.#side : this.#s < this.#n * PIECE ? this.#came : 0;
    const ahead = round * bend(this.#s + 3);
    const k = dt ? ease(dt, 3.4) : 1;
    this.#yaw += (-ahead * 0.72 - this.#yaw) * k;
    this.#eyeX += (this.#x * (round ? 1 : 0.8) - this.#eyeX) * (dt ? ease(dt, 6) : 1);
    // Faster is wider.
    const wide = this.#o.calm ? 0 : clamp((this.#speed - 5.4) / 4.6, 0, 1) * 7;
    this.#wide += (wide - this.#wide) * k;
    const back = (upright ? 5.4 : 5.2) + (told ? 0.5 : 0);
    const [sin, cos] = [Math.sin(this.#yaw), Math.cos(this.#yaw)];
    this.#camera.fov = (upright ? 64 : 48) + this.#wide;
    this.#camera.position.set(this.#eyeX + sin * back, upright ? 3.15 : 2.75, -this.#s + cos * back);
    this.#camera.lookAt(this.#eyeX - sin * 6, upright ? 1.75 : 1.95, -this.#s - cos * 6);
    this.#camera.updateProjectionMatrix();
    if (!this.#o.calm) this.#place.time.value += dt;
  }

  #fit() {
    const [w, h] = [this.#canvas.clientWidth, this.#canvas.clientHeight];
    if (!w || !h) return;
    this.#gl.setPixelRatio(this.#fine.pixels);
    this.#gl.setSize(w, h, false);
    this.#camera.aspect = w / h;
    this.#camera.updateProjectionMatrix();
    if (this.#raf) {
      this.#stand();
      this.#frame(0);
    }
  }
  #lost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.#raf);
    this.#o.onLost?.();
  };
  #hide = () => {
    if (this.#dead || !this.#raf) return;
    cancelAnimationFrame(this.#raf);
    if (document.hidden) return this.#o.sound.sleep();
    this.#last = 0;
    this.meter.rest();
    this.#fine.rest();
    this.#o.sound.wake();
    this.#raf = requestAnimationFrame(this.#tick);
  };
  dispose() {
    if (this.#dead) return;
    this.#dead = true;
    this.#bin.abort();
    cancelAnimationFrame(this.#raf);
    this.#resize.disconnect();
    document.removeEventListener("visibilitychange", this.#hide);
    this.#canvas.removeEventListener("webglcontextlost", this.#lost);
    this.#pictures.dispose();
    this.#who?.dispose();
    for (const c of this.#callers) c?.is.dispose();
    for (const f of this.#floats ?? []) {
      for (const t of f.things.values()) t.dispose();
      f.letters.dispose();
      f.halo.dispose();
    }
    for (const t of this.#both ?? []) t.dispose();
    for (const b of this.#boards) b.dispose();
    this.#things?.dispose();
    this.#gone();
    this.#small?.dispose();
    this.#rings?.dispose();
    this.#waves.dispose();
    this.#place?.dispose();
    this.#gl.dispose();
    this.#gl.forceContextLoss();
  }
}
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** A clear evening, dark enough for light to lead the way. */
const MOOD: PlaceData["mood"] = {
  mist: [0.3, 0.25, 0.48],
  shade: [0.9, 0.84, 1.05],
  dark: [0.52, 0.47, 0.72],
  warm: [1.2, 1.02, 0.8],
  top: [0.08, 0.1, 0.32],
  tall: 84,
  leaf: [0.95, 1.0, 0.85],
};
const LIGHT = {
  inked: false,
  light: new T.Vector3(-0.5, 0.6, 0.62),
  shadow: 0,
  sun: "#f4ecff",
  shade: "#8f86c6",
  edge: "#7fe9ff",
  bright: 1.04,
};

export { bring };
