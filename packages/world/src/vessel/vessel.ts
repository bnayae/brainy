import {
  type PerspectiveCamera as Camera,
  Color,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Texture,
  Vector3,
  WebGLRenderer,
} from "three";
import { build } from "../ahead";
import { pacer } from "../pace";
import { type Fine, fineOf } from "../street/fine";
import { bytes, kindOf, unpack } from "../street/load";
import { Meter } from "../street/meter";
import { savedLevel } from "../street/quality";
import type { Sound } from "../street/sound";
import { Gang, Hero } from "./cast";
import { denOf, type Exit, exitOf, Lips } from "./den";
import { Flow } from "./flow";
import { air, denMatter, wallMatter } from "./matter";
import { frame, network, type PartId, type Turns, type Way } from "./path";
import { vessel as place } from "./place";
import { Embers, Signals } from "./signals";
import { roundOf, TILE, wallOf } from "./wall";

const { clamp, damp, lerp, smoothstep } = MathUtils;
/** How much room whoever swims needs around it, in metres. */
const ROOM = 0.66;
/** What one does now: swims, is carried round again, holds on to the wall, goes through it, or is out. */
export type Doing = "swim" | "round" | "hold" | "through" | "out";
export type Told =
  /** One came into another vessel. */
  | { kind: "part"; id: PartId }
  /** One sees a fork at the end of this vessel. */
  | { kind: "fork"; id: PartId }
  /** The blood has brought one back, before the fork or before the gap. */
  | { kind: "again"; id: PartId }
  /** The gap is beside one, or not any more. */
  | { kind: "beside"; yes: boolean }
  | { kind: "doing"; doing: Doing }
  /** How much of the gap is open, from 0 to 1. */
  | { kind: "open"; much: number };

export interface VesselOptions {
  /** To which side the right way goes at each fork. */
  turns: Turns;
  /** Where one goes on from. Without it, from the beginning. */
  from?: PartId;
  /** Less motion was asked for. */
  calm: boolean;
  sound: Sound;
  onProgress?(share: number): void;
  onTold(told: Told): void;
  onLost?(): void;
}
/** Where one begins: behind it there is enough of the vessel to look back at. */
const BEGIN = 28;
/** How many pushes open the gap. */
const PUSHES = 3;

/** The inside of the blood vessels, with the white cell that one is. It doesn't know what is asked, and tells what happens. */
export class Vessel {
  readonly meter = new Meter();
  #o: VesselOptions;
  #canvas: HTMLCanvasElement;
  #gl: WebGLRenderer;
  #level = savedLevel();
  readonly #fine: Fine;
  #scene = new Scene();
  #camera: Camera = new PerspectiveCamera(60, 1, 0.08, 140);
  #air = air();
  #ways: Map<PartId, Way>;
  #walls = new Map<Way, Mesh>();
  #flow = new Flow(this.#air);
  #signals = new Signals();
  #embers = new Embers();
  #hero!: Hero;
  #gang!: Gang;
  #exit: Exit;
  #lips: Lips;
  #den!: Mesh;
  #glow = { value: new Vector3() };
  #textures: Texture[] = [];
  #way: Way;
  /** The vessel whose fork was told already. */
  #told?: Way;
  #s = BEGIN;
  /** Where it is across the vessel, in metres to the right and up, and how fast it moves there. */
  #x = 0;
  #y = -0.5;
  #vx = 0;
  #vy = 0;
  #stick = { x: 0, y: 0 };
  #dash = 0;
  #doing: Doing = "swim";
  #beside = false;
  /** Seconds since this began. */
  #since = 0;
  #pushes = 0;
  #open = 0;
  /** How much of the way out is behind one, from 0 to 1. */
  #through = 0;
  /** At first one sees its face. From 1 down to 0. */
  #face: number;
  #veil = 0;
  #time = 0;
  #beat = 0;
  #early = false;
  #me = new Vector3();
  #turn = new Quaternion();
  #eye = new Vector3();
  #at = new Vector3();
  #fresh = true;
  #rests = false;
  #dead = false;
  #raf = 0;
  #last = 0;
  #pace = pacer();
  #bin = new AbortController();
  #resize: ResizeObserver;
  #tall = true;
  /** Called after every picture. */
  onFrame?: () => void;

  constructor(canvas: HTMLCanvasElement, options: VesselOptions) {
    this.#canvas = canvas;
    this.#o = options;
    this.#face = options.calm ? 0 : 1;
    this.#ways = network(options.turns);
    this.#way = this.#get("trunk");
    this.#exit = exitOf(this.#get("venule"));
    this.#lips = new Lips(this.#exit, this.#air);
    this.#gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.#gl.outputColorSpace = SRGBColorSpace;
    this.#fine = fineOf(canvas, this.#gl.getContext(), {
      level: this.#level,
      adapt: true,
      // Fewer of what flows, before the picture gets coarser.
      spare: () => {
        const more = !this.#signals.easy;
        this.#signals.easy = true;
        return more;
      },
    });
    canvas.addEventListener("webglcontextlost", this.#lost);
    document.addEventListener("visibilitychange", this.#hide);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(canvas);
  }
  #get(id: PartId): Way {
    return this.#ways.get(id) as Way;
  }
  /** For a test and for a film: where one is, and how much is drawn. */
  get state() {
    const { calls, triangles } = this.#gl.info.render;
    return {
      part: this.#way.part.id,
      s: this.#s,
      x: this.#x,
      y: this.#y,
      doing: this.#doing,
      calls,
      triangles,
    };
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
    let have = 0;
    const count = (n: number) => {
      have += n;
      this.#o.onProgress?.(Math.min(0.97, have / place.size));
    };
    const { signal } = this.#bin;
    const picture = async (url: string, wraps: boolean) => {
      const blob = new Blob([await bytes(url, count, signal)], { type: kindOf(url) });
      const image = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
      const t = new Texture(image);
      t.colorSpace = SRGBColorSpace;
      t.flipY = false;
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      if (wraps) t.wrapS = t.wrapT = RepeatWrapping;
      // What a weak phone pays most for is the sharpness of the wall far away.
      t.anisotropy = wraps && this.#level ? Math.min(8, this.#gl.capabilities.getMaxAnisotropy()) : 2;
      // The chip has it now, so the picture itself can go.
      t.onUpdate = () => {
        image.close();
        t.onUpdate = null;
      };
      t.needsUpdate = true;
      this.#textures.push(t);
      return t;
    };
    const { wall, tissue, neu, gang } = place.pictures;
    const [file, wallMap, tissueMap, neuMap, gangMap] = await Promise.all([
      bytes(place.file, count, signal).then(unpack),
      picture(wall, true),
      picture(tissue, true),
      picture(neu, false),
      picture(gang, false),
    ]);
    if (this.#dead) return;
    for (const way of this.#ways.values()) {
      const times = way.part.side && way.before ? roundOf(way.before) / roundOf(way) : 1;
      const turns = { from: way.start / TILE.long, times };
      const m = new Mesh(
        wallOf(way),
        wallMatter(wallMap, this.#air, {
          turns: times === 1 ? undefined : turns,
          gap: way.part.id === "venule",
          easy: this.#level === 0,
        }),
      );
      this.#walls.set(way, m);
      this.#scene.add(m);
    }
    const venule = this.#get("venule");
    this.#den = new Mesh(denOf(venule, this.#exit), denMatter(tissueMap, this.#air, this.#glow));
    this.#hero = new Hero(file, neuMap, this.#air);
    this.#gang = new Gang(file, gangMap, this.#air);
    const { at, out, along, side } = this.#exit;
    this.#air.uHole.value.copy(at);
    this.#air.uAlong.value.copy(along);
    this.#air.uSide.value.copy(side);
    // The gang looks back to the gap: into the den is their minus z.
    const up = Math.abs(side.y) > 0.3 ? side.clone().multiplyScalar(Math.sign(side.y)) : new Vector3(0, 1, 0);
    this.#up.copy(up);
    this.#gang.group.position.copy(at);
    this.#gang.group.quaternion.setFromRotationMatrix(new Matrix4().lookAt(at, at.clone().add(out), up));
    this.#glow.value.copy(at).addScaledVector(out, 5.2).addScaledVector(up, 1.4);
    // What is in front comes first, and then nothing behind it is painted for nothing. The walls come from near to far.
    for (const o of [this.#hero.group, this.#gang.group, this.#lips.mesh])
      o.traverse((m) => {
        if (!m.renderOrder) m.renderOrder = -9;
      });
    this.#flow.mesh.renderOrder = -8;
    this.#signals.easy = this.#level === 0;
    this.#scene.add(
      this.#den,
      this.#hero.group,
      this.#gang.group,
      this.#lips.mesh,
      this.#flow.mesh,
      this.#signals.points,
      this.#embers.points,
    );
    this.#scene.background = new Color("#3a0f22");
    this.#fit();
    this.#flow.look(this.#way, this.#s);
    this.#flow.fill();
    // Every program of the chip is built now, also of what is seen only at the end.
    await this.#gl.compileAsync(this.#scene, this.#camera);
    for (const t of this.#textures) this.#gl.initTexture(t);
    if (this.#dead) return;
    this.#tick(performance.now());
    this.#o.onProgress?.(1);
    if (this.#o.from) this.again(this.#o.from);
    else this.#tell({ kind: "part", id: "trunk" });
  }
  #up = new Vector3(0, 1, 0);
  #tell(told: Told) {
    this.#o.onTold(told);
  }

  // ---- What one does

  /** To the right and up, each from -1 to 1. */
  steer(x: number, y: number) {
    this.#stick.x = x;
    this.#stick.y = y;
  }
  /** The one button: a push forward, or what fits the moment. */
  act() {
    if (this.#rests) return;
    if (this.#doing === "hold") {
      this.#pushes = Math.min(PUSHES, this.#pushes + 1);
      this.#dash = 0.6;
      this.#o.sound.play("place");
      this.#tell({ kind: "open", much: this.#pushes / PUSHES });
      if (this.#pushes === PUSHES) this.#do("through");
    } else if (this.#doing === "swim") {
      if (this.#beside) {
        this.#o.sound.play("tap");
        return this.#do("hold");
      }
      if (this.#dash < 0.25) {
        this.#dash = 1;
        this.#o.sound.play("throw");
      }
    }
  }
  /** Once more from the beginning, or from a place on the way. */
  again(id: PartId = "trunk", s = id === "near" ? 22 : id === "venule" ? 3 : BEGIN) {
    this.#told = undefined;
    this.#go(this.#get(id), s);
    this.#pushes = 0;
    this.#through = 0;
    this.#do("swim");
    this.#flow.look(this.#way, this.#s);
    this.#flow.fill();
    this.#fresh = true;
    this.#tell({ kind: "part", id });
  }
  /** Something covers it, so it stands still. */
  rest(rests: boolean) {
    this.#rests = rests;
    if (!rests) this.#start();
  }
  #do(doing: Doing) {
    this.#doing = doing;
    this.#since = 0;
    if (doing !== "swim") this.#near(false);
    this.#tell({ kind: "doing", doing });
  }
  #near(yes: boolean) {
    if (yes === this.#beside) return;
    this.#beside = yes;
    this.#tell({ kind: "beside", yes });
  }
  #go(way: Way, s: number) {
    this.#way = way;
    this.#s = s;
    this.#x = 0;
    this.#y = -0.3;
    this.#vx = this.#vy = 0;
  }

  // ---- One step

  #step(dt: number) {
    this.#time += dt;
    this.#since += dt;
    // The heart: a strong push, and a small one right after it.
    const t = (this.#time * 1.05) % 1;
    if (t < 0.1 !== this.#early) {
      this.#early = t < 0.1;
      if (this.#early) this.#thump();
    }
    this.#beat = Math.exp(-((t - 0.12) ** 2) / 0.004) + 0.5 * Math.exp(-((t - 0.36) ** 2) / 0.004);
    const pulse = 0.86 + 0.42 * this.#beat;
    this.#dash = Math.max(0, this.#dash - dt * 1.35);
    const doing = this.#doing;
    if (doing === "swim" || doing === "round") this.#swim(dt, pulse);
    else this.#leave(dt);
    const stirred = this.#stick.x || this.#stick.y || this.#dash;
    if (this.#time > 0.9) this.#face = Math.max(0, this.#face - dt * (stirred ? 1.6 : 0.5));
    this.#flow.look(this.#way, this.#s);
    const bumps = this.#flow.tick(dt, pulse, this.#me, ROOM * 0.72, this.#eye);
    if (bumps && doing === "swim" && this.#time > 1) this.#o.sound.play("step");
    this.#signals.tick(dt, this.#flow);
  }
  /** The heart is far away, so one hears it softly: two low beats. */
  #thump() {
    const mixer = this.#o.sound.mixer;
    if (!mixer) return;
    const { context: c, out } = mixer;
    for (const [late, loud] of [
      [0.02, 0.2],
      [0.24, 0.12],
    ] as const) {
      const at = c.currentTime + late;
      const tone = new OscillatorNode(c, { frequency: 62 });
      const gain = new GainNode(c, { gain: 0 });
      tone.frequency.setValueAtTime(62, at);
      tone.frequency.exponentialRampToValueAtTime(38, at + 0.16);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(loud, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
      tone.connect(gain).connect(out);
      tone.start(at);
      tone.stop(at + 0.25);
    }
  }
  #swim(dt: number, pulse: number) {
    let way = this.#way;
    const r = way.radius(this.#s);
    // Before a fork and before the place it is calmer, so that there is time to look.
    const fork = way.next.length > 1 ? smoothstep(this.#s, way.long - 34, way.long - 14) : 0;
    const last = way.part.id === "venule" ? smoothstep(this.#s, 12, 26) : 0;
    const calm = 1 - 0.34 * fork - 0.42 * last;
    const fast = Flow.speed(r) * 1.13 * lerp(1, pulse, 0.55) * calm + 8.5 * this.#dash ** 1.5;
    this.#s += fast * dt;
    const side = 4.4;
    this.#vx = damp(this.#vx, this.#stick.x * side, 5.5, dt);
    this.#vy = damp(this.#vy, this.#stick.y * side, 5.5, dt);
    this.#x += this.#vx * dt;
    this.#y += this.#vy * dt;
    if (this.#s >= way.long && way.next.length) {
      const old = way;
      way = old.next.find((n) => n.part.side * this.#x > 0) ?? (old.next[0] as Way);
      this.#s -= old.long;
      this.#way = way;
      this.#tell({ kind: "part", id: way.part.id });
    }
    this.#other();
    way = this.#way;
    if (way.next.length > 1 && this.#s > way.long - 38 && this.#told !== way) {
      this.#told = way;
      this.#tell({ kind: "fork", id: way.part.id });
    }
    // The wall is soft: one slides along it.
    const room = Math.max(0.05, way.radius(this.#s) - ROOM - 0.12);
    const far = Math.hypot(this.#x, this.#y);
    if (far > room && !this.#shared()) {
      const k = damp(far, room, 14, dt) / far;
      this.#x *= k;
      this.#y *= k;
    }
    // The blood goes round, and brings one back.
    const gone = way.part.away
      ? this.#s > way.long - 22
      : way.part.id === "venule" && this.#s > this.#exit.s + 7;
    if (gone && this.#doing === "swim") this.#do("round");
    if (this.#doing === "round") {
      this.#veil = Math.min(1, this.#veil + dt * 1.25);
      if (this.#veil === 1) {
        const back = way.part.away ? (way.before as Way) : way;
        this.#go(back, way.part.away ? back.long - 36 : 3);
        this.#told = back;
        this.#flow.look(this.#way, this.#s);
        this.#flow.fill();
        this.#fresh = true;
        this.#do("swim");
        this.#tell({ kind: "again", id: back.part.id });
      }
    } else this.#veil = Math.max(0, this.#veil - dt * 1.1);
    const by = this.#s - this.#exit.s;
    this.#near(this.#doing === "swim" && way.part.id === "venule" && by > -9 && by < 4.5);
  }
  /** The other side of the fork that one just came through, while both are still one room, and where one is in it. */
  #beyond() {
    const way = this.#way;
    const other = way.part.side && this.#s < 11 ? way.before?.next.find((n) => n !== way) : undefined;
    if (!other) return null;
    const f = way.frame(this.#s, frame());
    const p = f.at.addScaledVector(f.right, this.#x).addScaledVector(f.up, this.#y);
    return { other, p, ...other.nearest(p, 0, 16) };
  }
  /** It is inside the other side too, so no wall is there. */
  #shared() {
    const b = this.#beyond();
    return !!b && b.far < b.other.radius(b.s) - ROOM - 0.12;
  }
  /** One may still change to the other side. */
  #other() {
    const b = this.#beyond();
    if (!b || b.far > Math.hypot(this.#x, this.#y) - 0.1) return;
    const { other, p, s } = b;
    const g = other.frame(s, frame());
    p.sub(g.at);
    this.#way = other;
    this.#s = s;
    this.#x = p.dot(g.right);
    this.#y = p.dot(g.up);
    this.#tell({ kind: "part", id: other.part.id });
  }
  /** Holding on to the wall, and out through it. */
  #leave(dt: number) {
    const stop = this.#exit.s - 0.25;
    this.#s = damp(this.#s, stop, 2.6, dt);
    this.#x = damp(this.#x, 0, 3, dt);
    this.#y = damp(this.#y, 0, 3, dt);
    const goal = this.#doing === "hold" ? 0.1 + 0.42 * (this.#pushes / PUSHES) : 1;
    this.#open = damp(this.#open, goal, 3.4, dt);
    if (this.#doing === "through") {
      this.#through = Math.min(1, this.#through + dt / 2.7);
      if (this.#through === 1) this.#do("out");
    }
  }

  // ---- One picture

  #place(dt: number) {
    const f = this.#way.frame(this.#s, frame());
    const { at: hole, out, along } = this.#exit;
    const me = this.#me.copy(f.at).addScaledVector(f.right, this.#x).addScaledVector(f.up, this.#y);
    const ahead = f.ahead
      .clone()
      .addScaledVector(f.right, this.#vx * 0.07)
      .addScaledVector(f.up, this.#vy * 0.07);
    const up = f.up.clone().addScaledVector(f.right, this.#vx * 0.09);
    const held =
      this.#doing === "swim" || this.#doing === "round"
        ? 0
        : this.#doing === "hold"
          ? smoothstep(this.#since, 0, 0.9)
          : 1;
    const t = this.#through;
    const go = t * t * (3 - 2 * t);
    if (held) {
      // By the wall, then through the gap, and into the den.
      const deep = lerp(
        -1.05 + 0.26 * this.#pushes * (this.#doing === "hold" ? 1 : 0) + (this.#doing === "hold" ? 0 : 0.6),
        3.1,
        go,
      );
      const shake = this.#doing === "hold" ? 0.05 * this.#dash * Math.sin(this.#time * 40) : 0;
      const wall = hole
        .clone()
        .addScaledVector(out, deep)
        .addScaledVector(along, shake - (this.#doing === "hold" ? 1.15 * (1 - this.#pushes / PUSHES) : 0))
        .addScaledVector(this.#up, (this.#tall ? -0.5 : -0.62) * go);
      me.lerp(wall, held);
      ahead.lerp(out, held * 0.92).normalize();
      up.lerp(this.#up, held);
    }
    this.#turn.setFromRotationMatrix(new Matrix4().lookAt(ahead, new Vector3(), up));
    if (this.#fresh) this.#hero.group.quaternion.copy(this.#turn);
    this.#hero.group.quaternion.slerp(this.#turn, 1 - Math.exp(-dt * 9));
    this.#hero.group.position.copy(me);
    // In the narrowest vessels a white cell has to stretch to go through.
    const slim = (1 - held) * smoothstep(1.75 - this.#way.radius(this.#s), 0, 0.55);
    const tight = held * smoothstep(1 - Math.abs(go - 0.22) * 5, 0, 1);
    this.#hero.tick(
      this.#time,
      Math.min(1, this.#dash + 0.25 + 0.4 * (held && go < 1 ? 1 : 0)),
      this.#doing === "hold" ? 0.28 * (this.#pushes / PUSHES) : Math.max(tight, 0.34 * slim),
      1 - 0.26 * slim,
    );

    // The camera: behind, and with the turns of the vessel.
    const r = this.#way.radius(this.#s - 3);
    // In the narrowest ones it is further away, higher, and goes along less: the way is seen past whoever swims.
    const thin = smoothstep(1.75 - r, 0, 0.55);
    const back = clamp(r * 2.1, 3.1, this.#tall ? 5.4 : 4.6) + 1.3 * thin;
    const g = this.#way.frame(this.#s - back, frame());
    const share = lerp(0.62, 0.15, thin);
    const eye = g.at
      .addScaledVector(g.right, this.#x * share)
      .addScaledVector(
        g.up,
        this.#y * share + (this.#tall ? 1.02 : 0.9) * clamp((r - 0.75) / 1.5, 0.2, 1) + 0.3 * thin,
      );
    const h = this.#way.frame(this.#s + 7, frame());
    const look = h.at
      .addScaledVector(f.right, this.#x * 0.5)
      .addScaledVector(f.up, this.#y * 0.5 + (this.#tall ? 0.2 : 0));
    look.lerp(me, 0.25);
    if (this.#face > 0) {
      // At first one sees who it is. Then the camera goes round behind it.
      const k = smoothstep(this.#face, 0, 1);
      const a = k * Math.PI * 0.94;
      const d = lerp(back, this.#tall ? 3.5 : 2.5, k);
      const around = me
        .clone()
        .addScaledVector(f.ahead, -Math.cos(a) * d)
        .addScaledVector(f.right, Math.sin(a) * Math.min(d, r * 0.72))
        .addScaledVector(f.up, lerp(0.3, 0.16, k));
      const w = smoothstep(this.#face, 0, 0.35);
      eye.lerp(around, w);
      look.lerp(me, w);
    }
    if (held) {
      const wide = this.#tall ? 1 : 0.86;
      const near = hole
        .clone()
        .addScaledVector(along, -2.1 * wide)
        .addScaledVector(out, -3.7)
        .addScaledVector(this.#up, 1.1);
      // Through the gap after it, and then one looks at who is there.
      const after = hole
        .clone()
        .addScaledVector(out, lerp(-2.6, this.#tall ? 0.1 : 0.45, smoothstep(t, 0.25, 1)))
        .addScaledVector(this.#up, lerp(0.3, 0.62, t));
      const to = hole
        .clone()
        .addScaledVector(out, lerp(-0.5, 6.4, go))
        .addScaledVector(this.#up, 0.15 * go);
      const q = smoothstep(t, 0, 0.45);
      near.lerp(after, q);
      eye.lerp(near, held);
      to.addScaledVector(along, -0.45 * (1 - q));
      look.lerp(to, held);
    }
    if (!held) this.#inside(eye, this.#s - back);
    const slow = this.#fresh ? 1 : 1 - Math.exp(-dt * (held ? 5 : 11));
    this.#eye.lerp(eye, slow);
    this.#at.lerp(look, slow);
    this.#fresh = false;
    this.#camera.position.copy(this.#eye);
    this.#camera.up.copy(f.up).lerp(this.#up, held).normalize();
    this.#camera.lookAt(this.#at);

    const a = this.#air;
    a.uTime.value = this.#time;
    a.uBeat.value = this.#o.calm ? 0 : this.#beat;
    a.uAhead.value.copy(f.ahead).lerp(out, held).normalize();
    a.uLamp.value
      .copy(me)
      .addScaledVector(a.uAhead.value, held ? 0.9 : 2.4)
      .addScaledVector(f.up, 0.5);
    a.uOpen.value = this.#open;
    a.uWarm.value = this.#way.part.id === "venule" ? smoothstep(this.#s, 2, 18) * (1 - 0.5 * go) : 0;
    a.uVeil.value = smoothstep(this.#veil, 0, 1);
    this.#lips.open(this.#open);
    const last = this.#way.part.id === "venule";
    this.#den.visible = this.#gang.group.visible = this.#open > 0.02;
    this.#lips.mesh.visible = last;
    this.#signals.points.visible = go < 0.6;
    this.#embers.points.visible = this.#gang.group.visible;
    if (this.#gang.group.visible) {
      this.#gang.tick(this.#time, me, go, this.#tall);
      this.#embers.tick(this.#time, this.#gang.fuse, this.#up);
    }
    for (const [way, m] of this.#walls) {
      const near = this.#flow.seen.findIndex((v) => v.way === way);
      m.visible = near >= 0;
      m.renderOrder = near - 7;
    }
  }
  /** The camera never goes into a wall. */
  #inside(eye: Vector3, s: number) {
    const way = s < 0 && this.#way.before ? this.#way.before : this.#way;
    const at = way === this.#way ? s : way.long + s;
    const near = way.nearest(eye, at - 7, at + 7);
    const most = way.radius(near.s) - 0.45;
    if (near.far <= most) return;
    const f = way.frame(near.s, frame());
    eye
      .sub(f.at)
      .multiplyScalar(most / near.far)
      .add(f.at);
  }
  #tick = (now: number) => {
    this.#raf = 0;
    if (this.#dead || this.#rests || document.hidden) {
      this.#last = 0;
      this.meter.rest();
      this.#fine.rest();
      return;
    }
    const gone = this.#last ? Math.max(0, (now - this.#last) / 1000) : 1 / 60;
    this.#last = now;
    this.meter.frame(now);
    this.#pace(gone, (dt, drawn) => {
      this.#step(dt);
      if (drawn) this.#place(Math.min(0.1, gone));
    });
    // Another size empties the picture, so this comes before it is drawn.
    if (this.#fine.frame(now)) this.#fit();
    this.#gl.render(this.#scene, this.#camera);
    this.onFrame?.();
    this.#start();
  };
  #start() {
    if (!this.#raf && !this.#dead && !this.#rests && this.#hero)
      this.#raf = requestAnimationFrame(this.#tick);
  }
  #fit() {
    const { clientWidth: w, clientHeight: h } = this.#canvas;
    if (!w || !h || this.#dead) return;
    this.#gl.setPixelRatio(this.#fine.pixels);
    this.#gl.setSize(w, h, false);
    this.#tall = h > w;
    this.#camera.aspect = w / h;
    this.#camera.fov = this.#tall ? 68 : 54;
    this.#camera.updateProjectionMatrix();
    const points = this.#signals.points.material.uniforms.uHigh;
    if (points)
      points.value = (h * this.#gl.getPixelRatio()) / (2 * Math.tan((this.#camera.fov * Math.PI) / 360));
  }
  #hide = () => {
    if (!document.hidden) this.#start();
  };
  #lost = (e: Event) => {
    e.preventDefault();
    this.#o.onLost?.();
  };
  dispose() {
    this.#dead = true;
    this.#bin.abort();
    cancelAnimationFrame(this.#raf);
    this.#resize.disconnect();
    this.#canvas.removeEventListener("webglcontextlost", this.#lost);
    document.removeEventListener("visibilitychange", this.#hide);
    for (const m of [...this.#walls.values(), this.#den]) {
      m?.geometry.dispose();
      (m?.material as { dispose(): void } | undefined)?.dispose();
    }
    this.#flow.dispose();
    this.#signals.dispose();
    this.#embers.dispose();
    this.#lips.dispose();
    this.#hero?.dispose();
    this.#gang?.dispose();
    for (const t of this.#textures) t.dispose();
    this.#gl.dispose();
    this.#gl.forceContextLoss();
  }
}
