import * as T from "three";
import { formula, SIDEWAYS, soft, strip } from "./jelly";
import { fading, GLASS, type LabSpot, PER, STRIP, see } from "./lab";
import { sign } from "./paint";
import { chromosomeAt, DEPTHS, type Depth, paintDepth } from "./scenes";
import { drawn, flat } from "./things";

const SIDE = 768;
/** How long the way in is, in seconds. */
const LONG = 1.1;
/** The four letters stand over the circles that one reads them from. */
const FOUR = { wide: 5.9, each: 1.2 };
const fourX = (i: number) => (i - 1.5) * FOUR.each;

const glass = /* glsl */ `
varying vec2 vU;
uniform sampler2D was, now;
uniform vec2 goes;
uniform vec4 mark;
uniform float k, time, much;
float soft(float d) { float w = fwidth(d); return smoothstep(w, -w, d); }
void main() {
  vec2 p = vU * 2. - 1.;
  float r = length(p), e = k * k * (3. - 2. * k);
  // One goes in where the next picture is: this one grows until only that is left, and there the next one opens.
  vec2 a = goes + (p - goes) / mix(1., 6., e * e);
  vec2 b = (p - goes * (1. - e)) * mix(3.4, 1., e);
  float calm = 1. + .008 * sin(time * 1.3);
  vec3 c = texture2D(was, clamp(a * calm * .5 + .5, 0., 1.)).rgb;
  vec2 q = b * calm + .006 * vec2(sin(time * .9 + b.y * 3.), cos(time * .7 + b.x * 3.));
  c = mix(c, texture2D(now, clamp(q * .5 + .5, 0., 1.)).rgb, smoothstep(0., .5, e) * smoothstep(1.02, .9 - .2 * (1. - e), length(b) * step(e, .999)));
  float there = smoothstep(mark.z * 1.9, mark.z * .6, distance(p, mark.xy));
  c *= 1. + mark.w * (there * .55 - .22);
  c *= 1. - .6 * smoothstep(.82, 1., r);
  float t = atan(p.y, p.x);
  c += .3 * soft(abs(r - .93) - .008) * (smoothstep(2., 2.1, t) * smoothstep(2.75, 2.65, t));
  gl_FragColor = vec4(c, soft(r - .995) * much);
}`;

/** What is told of a letter: its name, and what it is made of. */
export interface Told {
  name: string;
  formula: string;
}
export interface CellSeen {
  on: boolean;
  /** How much of what stands before the glass is seen. */
  strip: number;
  depth: Depth;
  /** The chromosome that is meant, or null. */
  meant: number | null;
  /** What is written on the glass, or null. */
  told: Told | null;
  /** The picture is lower than it is wide, and needs larger letters. */
  low: boolean;
}

/** On the round glass one goes from cells into the nucleus, to the chromosomes, and on until one sees the letters. */
export class Cell {
  readonly group = new T.Group();
  readonly #calm: boolean;
  readonly #chosen: readonly number[];
  readonly #glass: T.Mesh<T.CircleGeometry, T.ShaderMaterial>;
  readonly #words: T.Mesh;
  readonly #strip: T.Mesh;
  readonly #said: T.CanvasTexture;
  readonly #four: T.Texture;
  /** Each is painted when one comes near to it, and not before. */
  readonly #seen = new Map<Depth, T.Texture>();
  #depth: Depth = "cell";
  #way = 1;
  #much = 0;
  #time = 0;
  #letters = 0;
  #large = 1;
  #told: Told | null = null;
  #last: [x: number, y: number] = [0, 0];

  constructor(at: LabSpot, calm: boolean, chosen: readonly number[]) {
    this.#calm = calm;
    this.#chosen = chosen;
    const k = at.large;
    const none = { value: null as T.Texture | null };
    this.#glass = new T.Mesh(
      new T.CircleGeometry(GLASS.wide * k, 64),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          was: { ...none },
          now: { ...none },
          goes: { value: new T.Vector2() },
          mark: { value: new T.Vector4(0, 0, 0.17, 0) },
          k: { value: 1 },
          time: { value: 0 },
          much: { value: 0 },
        },
        vertexShader:
          "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: glass,
      }),
    );
    this.#glass.position.set(0, GLASS.high * k, 0.325 * k);
    this.#glass.renderOrder = 7;
    const plane = (wide: number, high: number, map: T.Texture, order: number) => {
      const mesh = new T.Mesh(flat(wide, high), fading(map));
      mesh.renderOrder = order;
      return mesh;
    };
    this.#said = drawn(3.4 * PER, 0.95 * PER, () => {});
    this.#words = plane(3.4, 0.95, this.#said, 10);
    this.#words.position.set(0, 3.88, 0.325 * k + 0.05);
    this.#four = drawn(FOUR.wide * PER, STRIP.high * PER, (c, w, h) =>
      strip(c, w, h, "ATGC", { many: 4, where: fourX }),
    );
    this.#strip = plane(FOUR.wide, STRIP.high, this.#four, 9);
    this.#strip.position.set(0, STRIP.y, STRIP.near);
    this.group.add(this.#glass, this.#words, this.#strip);
    this.group.position.set(at.x, 0, at.z);
    this.group.rotation.y = at.turn;
    this.group.visible = false;
  }
  get covers() {
    return this.#much > 0.98;
  }
  /** One is on the way in, and sees nothing clearly. */
  get goes() {
    return this.#way < 0.9;
  }
  #picture(depth: Depth): T.Texture {
    const old = this.#seen.get(depth);
    if (old) return old;
    const map = drawn(SIDE, SIDE, (c) => paintDepth(c, SIDE, depth, this.#chosen));
    map.generateMipmaps = false;
    map.minFilter = T.LinearFilter;
    this.#seen.set(depth, map);
    return map;
  }
  step(dt: number, { on, strip: before, depth, meant, told, low }: CellSeen) {
    const go = (k: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * k));
    this.#much += ((on ? 1 : 0) - this.#much) * go(7);
    this.group.visible = this.#much > 0.01;
    if (!this.group.visible) return;
    if (!this.#calm) this.#time += dt;
    this.#large = low ? SIDEWAYS : 1;
    this.#strip.scale.setScalar(this.#large);
    this.#strip.position.y = STRIP.y - (this.#large - 1) * 0.3;
    this.#words.scale.setScalar(low ? 1.5 : 1);
    this.#words.position.y = low ? 4.02 : 3.88;
    const { uniforms: u } = this.#glass.material;
    const set = (name: string, v: unknown) => {
      const one = u[name];
      if (one) one.value = v;
    };
    const mark = u.mark?.value as T.Vector4;
    const goes = u.goes?.value as T.Vector2;
    if (depth !== this.#depth || !u.now?.value) {
      const deeper = DEPTHS.indexOf(depth) > DEPTHS.indexOf(this.#depth);
      const from = this.#picture(deeper ? this.#depth : depth);
      // Into the nucleus, into the chromosome that was chosen, and then to where the coil lies open.
      const into = { cell: [0, 0], pairs: [0, 0], opened: this.#last, letters: [0.1, -0.5] }[depth];
      goes.set(into[0] ?? 0, into[1] ?? 0);
      set("was", from);
      set("now", this.#picture(depth));
      this.#depth = depth;
      this.#way = deeper && !this.#calm ? 0 : 1;
    }
    this.#way = Math.min(1, this.#way + dt / LONG);
    const at = meant ? chromosomeAt(meant) : null;
    if (at) {
      this.#last = [at[0], -at[1]];
      mark.x = at[0];
      mark.y = -at[1] - 0.05;
    }
    mark.w += ((at && depth === "pairs" ? 1 : 0) - mark.w) * go(7);
    set("k", this.#way);
    set("time", this.#time);
    set("much", this.#much);
    if (told && told.name !== this.#told?.name) this.#write(told);
    this.#told = told;
    const near = depth === "letters" && this.#way > 0.6;
    this.#letters += ((near ? 1 : 0) - this.#letters) * go(6);
    see(this.#strip, this.#letters * before * this.#much);
    see(this.#words, told ? this.#letters * this.#much : 0);
  }
  #write({ name, formula: made }: Told) {
    const canvas = this.#said.image as HTMLCanvasElement;
    const c = canvas.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.textAlign = "center";
    c.textBaseline = "middle";
    soft(c, name, canvas.width / 2, 52, 72, sign.text);
    formula(c, made, canvas.width / 2, 130, 72);
    c.restore();
    this.#said.needsUpdate = true;
  }
  /** How far to the right a letter stands. */
  xOf(i: number) {
    return fourX(i) * this.#large;
  }
  dispose() {
    for (const map of [...this.#seen.values(), this.#said, this.#four]) map.dispose();
    this.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}
