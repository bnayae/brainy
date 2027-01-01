import * as T from "three";
import { type Body, readBody } from "../../characters/body";
import { colours } from "../../characters/hues";
import { characterById } from "../../characters/list";
import { Motion } from "../../characters/motion";
import { bytes } from "../../street/load";

/** Somebody of the world as they stand before the glass: from where one sees their face, and the colours they came with. */
interface Sitter {
  /** From the joint of the head: how far the camera is, and how much higher what it looks at is. */
  far: number;
  up: number;
  /** And how much higher the eyes are than that, for whoever comes closer. */
  eyes: number;
  skin: string;
  iris: number;
  hair: number;
}
const SITTERS = {
  decoder: { far: 1.08, up: 0.085, eyes: -0.005, skin: "#ab7250", iris: 0.2, hair: 0.5 },
  runner: { far: 1.12, up: 0.075, eyes: 0, skin: "#aa704a", iris: 0.2, hair: 0.06 },
  builder: { far: 1.28, up: 0.1, eyes: -0.02, skin: "#bc8358", iris: 0.2, hair: 0.05 },
} satisfies Record<string, Sitter>;
export type SitterName = keyof typeof SITTERS;

/**
 * Who comes next: somebody else than last time, and not whoever plays, as long as there is anyone. `color` is the light
 * of whoever plays, by which one knows them.
 */
export function comesNext(
  from: readonly SitterName[],
  last: SitterName | null,
  color: string,
  random: () => number,
) {
  const others = from.filter((w) => w !== last);
  const strangers = others.filter((w) => characterById(w).power.color !== color);
  const all = strangers.length ? strangers : others.length ? others : from;
  return all[Math.floor(random() * all.length)] as SitterName;
}

/** The colours one sees there now. Null: as they came. */
export interface Looks {
  skin: string | null;
  iris: string | null;
  hair: string | null;
  /** One comes closer, to see the eyes well. */
  close?: boolean;
}
/** In how much time a colour becomes another one, in seconds. */
const TURNS = 0.5;
/** They go on living for so long after nobody looks at them any more. */
const ALONE = 1.5;

interface Seated {
  body: Body;
  motion: Motion;
  tones: ReturnType<typeof colours>;
  head: T.Vector3;
  sitter: Sitter;
}

/**
 * A living face on a round glass. It is drawn apart, into a picture of its own, and only while that glass is on the
 * screen. Whoever sits there came with the app: only one of them is here at a time, and the next one comes quietly.
 */
export class Portrait {
  readonly target: T.WebGLRenderTarget;
  readonly #scene = new T.Scene();
  readonly #eye = new T.PerspectiveCamera(22, 1, 0.1, 20);
  readonly #calm: boolean;
  #here: Seated | null = null;
  #next: Seated | null = null;
  #builds = false;
  #asked = "";
  #gone = false;
  #looks: Looks = { skin: null, iris: null, hair: null };
  #glad = 9;
  /** How close one is now, from 0 to 1. */
  #close = 0;
  /** How much of the face is there, from 0 to 1. */
  seen = 0;
  /** Nothing has changed since the last picture. The face is drawn for every third picture of the street: that is enough. */
  #still = false;
  #turn = 0;
  /** For how long nobody looks at them from close by, in seconds. */
  #alone = 0;
  readonly #bin = new AbortController();

  constructor(size: number, calm: boolean) {
    this.#calm = calm;
    this.target = new T.WebGLRenderTarget(size, size, { samples: 4, colorSpace: T.SRGBColorSpace });
  }
  get here() {
    return !!this.#here;
  }
  /** Somebody else is asked to sit there. Until they have come, whoever is there stays. */
  async ask(who: SitterName) {
    if (this.#asked === who) return;
    this.#asked = who;
    const sitter = SITTERS[who];
    const { file, power, stance } = characterById(who);
    const light = new T.Vector3(-0.35, 0.55, 0.85);
    const paint = {
      inked: false,
      light,
      shadow: 0,
      sun: "#fff6ea",
      shade: "#a9a3c6",
      edge: "#ffffff",
      bright: 1.02,
    };
    const body = await bytes(file, undefined, this.#bin.signal).then((b) => readBody(b, paint, power.color));
    if (this.#gone || this.#asked !== who) return body.dispose();
    body.group.traverse((o) => {
      if (o instanceof T.Mesh && o.material instanceof T.ShaderMaterial && o.material.stencilWrite)
        o.visible = false;
    });
    const tones = colours(body.group, sitter);
    const motion = new Motion(body, 1, stance);
    for (let i = 0; i < 20; i++) motion.update(1 / 30, 0, 0);
    body.group.rotation.y = 0.24;
    body.group.updateMatrixWorld(true);
    const head = body.joint("Head").getWorldPosition(new T.Vector3());
    this.#drop(this.#next);
    this.#next = { body, motion, tones, head, sitter };
    this.#builds = false;
  }
  /** They are glad about it for a moment. */
  glad() {
    this.#glad = 0;
  }
  set looks(now: Looks) {
    this.#looks = now;
  }
  /** `lives`: somebody looks at them from close by. From further away one picture of them is enough. */
  step(dt: number, lives = true) {
    const it = this.#here;
    this.seen += ((it ? 1 : 0) - this.seen) * (this.#calm ? 1 : 1 - Math.exp(-dt * 5));
    this.#alone = lives ? 0 : this.#alone + dt;
    if (!it || this.#alone > ALONE) return;
    this.#glad += dt;
    it.motion.mood.smile = this.#glad < 2 ? 1 : 0;
    if (!this.#calm) it.motion.update(dt, 0, 0);
    const close = this.#looks.close ? 1 : 0;
    this.#close += (close - this.#close) * (this.#calm ? 1 : 1 - Math.exp(-dt * 4));
    this.#paint(it, this.#calm ? 1 : 1 - Math.exp((-dt * 3) / TURNS));
    this.#still = false;
  }
  #paint({ tones }: Seated, k: number) {
    const { skin, iris, hair } = this.#looks;
    for (const [to, much, now] of [
      [tones.toSkin, tones.skinMuch, skin],
      [tones.toIris, tones.irisMuch, iris],
      [tones.toHair, tones.hairMuch, hair],
    ] as const) {
      if (now) to.value.lerp(goal.set(now), much.value < 0.01 ? 1 : k);
      much.value += ((now ? 1 : 0) - much.value) * k;
    }
  }
  /** Called while the street is drawn, before the glass is. */
  draw(gl: T.WebGLRenderer) {
    const before = gl.getRenderTarget();
    const next = this.#next;
    if (next && !this.#builds) {
      // Its programs are built at the side, for this very picture, and only then one sees it.
      this.#builds = true;
      const alone = new T.Scene();
      alone.add(next.body.group);
      gl.setRenderTarget(this.target);
      const ready = gl.compileAsync(alone, this.#eye);
      gl.setRenderTarget(before);
      void ready.then(() => {
        if (this.#next !== next || this.#gone) return;
        this.#drop(this.#here);
        this.#here = next;
        this.#next = null;
        this.#scene.add(next.body.group);
        this.#paint(next, 1);
        this.#still = false;
        this.#alone = 0;
      });
    }
    const it = this.#here;
    // The puddles show the glass too, so one picture of the street may ask twice.
    if (!it || this.#still) return;
    this.#still = true;
    this.#turn = (this.#turn + 1) % 3;
    if (this.#turn && this.seen > 0.1) return;
    const { far, up } = it.sitter;
    const k = this.#close * this.#close * (3 - 2 * this.#close);
    const high = it.head.y + up + k * it.sitter.eyes;
    this.#eye.position.set(it.head.x, high + 0.03, it.head.z + far * (1 - 0.27 * k));
    this.#eye.lookAt(it.head.x, high, it.head.z);
    // Around the face it is clear, and the glass shows through.
    const clear = gl.getClearAlpha();
    gl.setClearAlpha(0);
    gl.setRenderTarget(this.target);
    gl.clear();
    gl.render(this.#scene, this.#eye);
    gl.setRenderTarget(before);
    gl.setClearAlpha(clear);
  }
  #drop(it: Seated | null) {
    it?.body.group.removeFromParent();
    it?.body.dispose();
  }
  dispose() {
    this.#gone = true;
    this.#bin.abort();
    this.#drop(this.#here);
    this.#drop(this.#next);
    this.target.dispose();
  }
}
const goal = new T.Color();
