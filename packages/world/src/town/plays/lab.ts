import * as T from "three";
import type { Shot, Stage } from "../live";
import { type Choice, Mark, type Place } from "./choices";
import { INK, KIND, type Letter, seam, tube } from "./garden";
import { sign } from "./paint";
import { type Looks, Portrait, type SitterName } from "./portrait";
import { bright, drawn, flat } from "./things";

/**
 * Where the laboratory stands: the foot of the middle of its round glass, which way it looks, and how large it is next
 * to how it was made. It is one thing in itself, so another street can have it too.
 */
export interface LabSpot {
  x: number;
  z: number;
  turn: number;
  large: number;
}
/** The microscope of the living garden, as large as it stands there (`larger` in places.ts). */
const LARGE = 1.85;
const MICROSCOPE = { x: 10.6, z: 9, turn: -0.55 };
/** From its foot to the glass: to the right, and towards whoever looks. */
export const GLASS = { right: 2.7, near: -0.38, high: 2.9, wide: 1.245 };
const from = ({ x, z, turn }: Omit<LabSpot, "large">, right: number, near: number): [number, number] => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [x + right * c + near * s, z - right * s + near * c];
};
const [glassX, glassZ] = from(MICROSCOPE, GLASS.right * LARGE, GLASS.near * LARGE);
export const GARDEN_LAB: LabSpot = { x: glassX, z: glassZ, turn: MICROSCOPE.turn, large: LARGE };

/** From the laboratory: to its right for whoever looks at it, and towards them. */
export const labAt = (at: LabSpot, right: number, near: number) => from(at, right, near);
/** The same the other way round. */
export const fromLab = (at: LabSpot, x: number, z: number): [right: number, near: number] => {
  const [c, s] = [Math.cos(at.turn), Math.sin(at.turn)];
  const [a, b] = [x - at.x, z - at.z];
  return [a * c - b * s, a * s + b * c];
};
/** Where the circles lie, for so many of them, and the one that leads back. */
const ROW = 3.55;
export const labRow = (at: LabSpot, many: number, aside = 0): Place[] =>
  Array.from({ length: many }, (_, i) =>
    from(at, (i - (many - 1) / 2) * (many > 3 ? 1.42 : 1.54) - aside, ROW),
  );
export const labBack = (at: LabSpot): Place => from(at, 0, ROW + 1.85);
/** Beside the row, where words lie under the circles. */
export const labBeside = (at: LabSpot): Place => from(at, 2.5, ROW);

const LETTERS = ["A", "T", "G", "C"] as const;
export const FITS: Record<Letter, Letter> = { A: "T", T: "A", G: "C", C: "G" };
type Draw = CanvasRenderingContext2D;

/** A step whose letter isn't told here. */
const BLANK = ["#8db3cd", "#3c5f7c", "#1b2f45"] as const;
/** How much shorter the teeth of a step that stands are than those of the ladder: there is less room for them. */
const TEETH = 0.52;
/**
 * One half of a step that stands, from its strand at `start` to where the two meet: the same joint as in the ladder of
 * the tower, turned up, and its letter is read all the same.
 */
export function half(
  c: Draw,
  letter: Letter | null,
  x: number,
  w: number,
  start: number,
  end: number,
  big = 0.62,
) {
  const [light, own, dark, long, teeth] = letter ? KIND[letter] : [...BLANK, true, 0];
  const far = Math.abs(end - start) / TEETH;
  c.save();
  c.translate(x, start);
  c.rotate(end > start ? Math.PI / 2 : -Math.PI / 2);
  c.scale(TEETH, 1);
  c.beginPath();
  c.moveTo(0, -w / 2);
  c.lineTo(far, -w / 2);
  if (teeth) seam(c, teeth, far, w, long ? -1 : 1, (long ? 0.018 : -0.018) * w);
  c.lineTo(far, w / 2);
  c.lineTo(0, w / 2);
  c.closePath();
  c.fillStyle = tube(c, w, [light, own, dark]);
  c.fill();
  c.scale(1 / TEETH, 1);
  c.lineWidth = w * 0.05;
  c.lineJoin = "round";
  c.strokeStyle = INK;
  c.stroke();
  c.restore();
  if (!letter) return;
  c.save();
  c.font = `800 ${w * big}px ${sign.font}`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = sign.text;
  c.shadowColor = "rgba(6,10,20,.9)";
  // Between the strand and the teeth.
  const room = Math.abs(end - start) - (long ? w * 0.56 * TEETH : 0);
  const y = start + Math.sign(end - start) * room * 0.56 + w * 0.04;
  for (const soft of [0.2, 0.1, 0.05]) {
    c.shadowBlur = w * soft;
    c.fillText(letter, x, y);
  }
  c.restore();
}
/** A letter on its half, in a circle on the ground. */
const tile = (letter: Letter) => (c: Draw, size: number) => {
  c.save();
  c.scale(size / 400, size / 400);
  half(c, letter, 200, 150, 160, 300);
  c.restore();
};
export const TILES: Readonly<Record<Letter, NonNullable<Choice["draw"]>>> = {
  A: tile("A"),
  T: tile("T"),
  G: tile("G"),
  C: tile("C"),
};
/** A drawing of a few lines in a square of 24, in a circle on the ground. */
export const lined =
  (...lines: readonly string[]) =>
  (c: Draw, size: number): void => {
    c.save();
    c.translate(size * 0.27, size * 0.33);
    c.scale((size * 0.46) / 24, (size * 0.46) / 24);
    c.lineWidth = 1.7;
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = "#fffaf0";
    for (const d of lines) c.stroke(new Path2D(d));
    c.restore();
  };

/** How high the piece of the coil is, and how high its middle lies. */
export const STRIP = { high: 1.62, wide: 5.5, y: 2.05, near: 1.5 };
export const PER = 200;
/** How far the strands are from the middle, as a share of its height. */
export const OUT = 0.36;
const STEP = { wide: 0.56, high: STRIP.high * OUT * 2 };
/** So far apart are places that lie in other chromosomes. */
const APART = 1.3;

export function strand(c: Draw, points: readonly (readonly [number, number])[]) {
  c.lineCap = c.lineJoin = "round";
  for (const [wide, hue, up] of [
    [43, "#0f1a2c", 0],
    [34, "#5d78a6", 0],
    [23, "#aac3e6", -3],
    [8, "#e6f1ff", -7],
  ] as const) {
    c.lineWidth = wide * 0.72;
    c.strokeStyle = hue;
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y + up);
    c.stroke();
  }
}
/** A piece of the coil without the letter that is meant: the others aren't told here. */
const coil = () =>
  drawn(STRIP.wide * PER, STRIP.high * PER, (c, w, h) => {
    const [mid, a, end] = [h / 2, h * OUT, w * 0.16];
    const at = (x: number) => {
      const t = x < end ? (end - x) / end : x > w - end ? (x - w + end) / end : 0;
      return a * Math.cos(t * Math.PI * 0.9);
    };
    const step = (w - 2 * end) / 7;
    for (let i = -2; i < 9; i++) {
      const x = end + step * (i + 0.5);
      const out = at(x);
      if (i === 3 || x < 20 || x > w - 20) continue;
      for (const s of [-1, 1]) half(c, null, x, step * 0.46, mid + s * out, mid);
    }
    const xs = Array.from({ length: 61 }, (_, i) => 24 + (i / 60) * (w - 48));
    for (const s of [1, -1])
      strand(
        c,
        xs.map((x) => [x, mid + s * at(x)] as const),
      );
  });
/** Four short pieces that don't touch each other, because these letters are far apart. */
const pieces = () =>
  drawn(STRIP.wide * PER, STRIP.high * PER, (c, w, h) => {
    for (let i = 0; i < 4; i++)
      for (const s of [-1, 1]) {
        const x = w / 2 + (i - 1.5) * APART * PER;
        const y = h / 2 + s * h * OUT;
        strand(c, [
          [x - 0.42 * PER, y],
          [x + 0.42 * PER, y],
        ]);
      }
  });
export const halo = (rgb: string) =>
  drawn(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, `rgba(${rgb},.9)`);
    g.addColorStop(0.4, `rgba(${rgb},.35)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });

/** The colours of skin, one going over into the other. They have no names, and nobody begins at one of them. */
export const SKINS = ["#3a2118", "#5d3825", "#87553a", "#b07a55", "#d3a27c", "#ecc8a8", "#f4d5bb"] as const;
/** The shade at one place of them, from 0 to 1. */
export function skinAt(t: number): string {
  const k = Math.min(1, Math.max(0, t)) * (SKINS.length - 1);
  const i = Math.min(SKINS.length - 2, Math.floor(k));
  const at = (hex = "#000000", c = 0) => Number.parseInt(hex.slice(1 + c * 2, 3 + c * 2), 16);
  const mixed = [0, 1, 2].map((c) =>
    Math.round(at(SKINS[i], c) + (at(SKINS[i + 1], c) - at(SKINS[i], c)) * (k - i)),
  );
  return `#${mixed.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
const glass = /* glsl */ `
varying vec2 vU;
uniform sampler2D face;
uniform vec3 skins[${SKINS.length}];
uniform float seen, arc, at, wave, alone;
vec3 screen(vec3 c) { return mix(1.055 * pow(c, vec3(1. / 2.4)) - .055, c * 12.92, step(c, vec3(.0031308))); }
float soft(float d) { float w = fwidth(d); return smoothstep(w, -w, d); }
void main() {
  vec2 p = vU * 2. - 1.;
  float r = length(p);
  vec3 g = mix(vec3(.11, .36, .43), vec3(.03, .1, .17), smoothstep(0., 1., length(p - vec2(-.1, .25))));
  vec4 f = texture2D(face, vU);
  vec3 c = mix(g, screen(f.rgb / max(f.a, .001)), f.a * seen);
  c *= 1. - .62 * smoothstep(.8, 1., r);
  float a = atan(p.y, p.x);
  c += .3 * soft(abs(r - .93) - .008) * (smoothstep(2., 2.1, a) * smoothstep(2.75, 2.65, a));
  // Where this shade lies among all of them.
  float t = clamp((a + 2.7) / 2.26, 0., 1.);
  float band = soft(abs(r - .875) - .046) * step(-2.7, a) * step(a, -.44) * arc;
  float edge = soft(abs(r - .875) - .058) * step(-2.73, a) * step(a, -.41) * arc;
  float k = t * ${SKINS.length - 1}.;
  vec3 hue = skins[0];
  for (int i = 1; i < ${SKINS.length}; i++) hue = mix(hue, skins[i], clamp(k - float(i - 1), 0., 1.));
  c = mix(c, vec3(.06, .1, .17), edge);
  c = mix(c, hue, band);
  float q = -2.7 + 2.26 * at;
  float knob = distance(p, .875 * vec2(cos(q), sin(q)));
  c = mix(c, vec3(.04, .08, .14), soft(knob - .088) * arc);
  vec3 mine = skins[0];
  for (int i = 1; i < ${SKINS.length}; i++) mine = mix(mine, skins[i], clamp(at * ${SKINS.length - 1}. - float(i - 1), 0., 1.));
  c = mix(c, vec3(1.), soft(knob - .078) * arc);
  c = mix(c, mine, soft(knob - .054) * arc);
  // What was sent up from the letter goes over the glass once.
  float far = distance(p, vec2(0., -1.));
  c += vec3(.55, .9, 1.) * .3 * smoothstep(.22, 0., abs(far - wave * 2.6)) * step(.001, wave) * (1. - wave);
  gl_FragColor = vec4(c, soft(r - .995) * alone);
}`;

/** What is shown there now. */
export interface LabShown {
  /** The letters one can change, from left to right. None: one hasn't chosen yet what this is about. */
  letters: readonly Letter[];
  /** They lie far apart, each in a chromosome of its own. */
  apart: boolean;
  looks: Looks;
  /** Where the shade of the skin lies among all of them, from 0 to 1, or null when this isn't about it. */
  shade: number | null;
}

/** Who is there. */
export interface LabSeen {
  /** From further away the face keeps still. */
  near: boolean;
  /** Only then there are letters. */
  on: boolean;
  /** Which letter they stand at, or -1. */
  here: number;
  /** How far to the right they are. */
  right: number;
  /** Something else is on the glass, and nobody sits before it. */
  away?: boolean;
}

/** Turning a step takes so long, and then a light goes up to the glass. */
const TURN = 0.45;
const RISE = 0.5;

/** The laboratory: a face on a round glass, a piece of the coil before it, and letters that can be changed. */
export class Laboratory {
  readonly group = new T.Group();
  readonly #at: LabSpot;
  readonly #calm: boolean;
  readonly #face: Portrait;
  readonly #glass: T.Mesh<T.CircleGeometry, T.ShaderMaterial>;
  readonly #coil: T.Mesh;
  readonly #pieces: T.Mesh;
  readonly #steps: { letter: Letter | null; next: Letter | null; time: number }[];
  /** All the steps are one thing to draw. */
  readonly #row: T.Mesh;
  readonly #hot: T.Mesh;
  readonly #light: T.Mesh;
  readonly #maps: T.Texture[] = [];
  readonly #where: Mark;
  #shown: LabShown = {
    letters: [],
    apart: false,
    looks: { skin: null, iris: null, hair: null },
    shade: null,
  };
  #much = { strip: 0, apart: 0 };
  #rise: { time: number; x: number } | null = null;
  #wave = 0;
  #told = "";

  readonly #paints: (gl: T.WebGLRenderer, eye: T.PerspectiveCamera) => boolean;
  readonly #scene: Stage["scene"];

  constructor({ calm, scene }: Stage, at: LabSpot, light: boolean) {
    this.#at = at;
    this.#calm = calm;
    this.#face = new Portrait(light ? 448 : 640, calm);
    const k = at.large;
    const paint = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        face: { value: this.#face.target.texture },
        skins: { value: SKINS.map((s) => new T.Color().setStyle(s, T.LinearSRGBColorSpace)) },
        seen: { value: 0 },
        arc: { value: 0 },
        at: { value: 0.5 },
        wave: { value: 0 },
        alone: { value: 1 },
      },
      vertexShader:
        "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: glass,
    });
    this.#glass = new T.Mesh(new T.CircleGeometry(GLASS.wide * k, 64), paint);
    this.#glass.position.set(0, GLASS.high * k, 0.32 * k);
    this.#glass.renderOrder = 6;
    const sees = new T.Frustum();
    const both = new T.Matrix4();
    // Nobody is painted for a glass that isn't in the picture.
    this.#paints = (gl, eye) => {
      if (!this.#glass.visible || !this.group.visible) return false;
      sees.setFromProjectionMatrix(both.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
      return sees.intersectsObject(this.#glass) && this.#face.draw(gl);
    };
    this.#scene = scene;
    scene.paints.push(this.#paints);
    const map = (t: T.Texture) => {
      this.#maps.push(t);
      return t;
    };
    const plane = (wide: number, high: number, t: T.Texture, order: number) => {
      const mesh = new T.Mesh(flat(wide, high), fading(t));
      mesh.renderOrder = order;
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    };
    this.group.add(this.#glass);
    this.#hot = plane(2.5, 2.5, map(halo("200,240,255")), 7);
    this.#coil = plane(STRIP.wide, STRIP.high, map(coil()), 9);
    this.#pieces = plane(STRIP.wide, STRIP.high, map(pieces()), 9);
    const pairs = map(
      drawn(4 * 128, 272, (c, w, h) => {
        LETTERS.forEach((l, i) => {
          const x = (w / 4) * (i + 0.5);
          // The two that are longer reach a little further.
          const meet = h / 2 + (KIND[l][3] ? 1 : -1) * h * 0.06;
          half(c, FITS[l], x, 112, h, meet);
          half(c, l, x, 112, 0, meet);
        });
      }),
    );
    this.#steps = [0, 1, 2, 3].map(() => ({ letter: null, next: null, time: TURN }));
    this.#row = plane(1, 1, pairs, 8);
    this.#row.geometry.dispose();
    this.#row.geometry = rowOf(this.#steps.length);
    this.#row.position.set(0, STRIP.y, STRIP.near);
    this.#light = plane(1.5, 1.5, map(halo("190,240,255")), 10);
    for (const m of [this.#coil, this.#pieces]) m.position.set(0, STRIP.y, STRIP.near + 0.02);
    this.group.position.set(at.x, 0, at.z);
    this.group.rotation.y = at.turn;
    this.#where = new Mark("", [0, 0, 0], 0.62);
    this.group.updateMatrixWorld(true);
  }
  /** What stands by itself in the street. */
  get marks() {
    return [this.#where];
  }
  /** Somebody else comes to sit before the glass. Without a net whoever is there stays. */
  ask(who: SitterName) {
    return this.#face.ask(who).catch(() => {});
  }
  show(now: LabShown) {
    const was = this.#shown;
    this.#shown = now;
    now.letters.forEach((letter, i) => {
      const step = this.#steps[i];
      if (!step) return;
      const fresh = !was.letters.length || was.apart !== now.apart || this.#calm;
      if (fresh) Object.assign(step, { letter, next: null, time: TURN });
      else if (letter !== (step.next ?? step.letter)) Object.assign(step, { next: letter, time: 0 });
    });
  }
  /** Where a letter is, for what is sent to it. */
  aim(i: number): [x: number, y: number, z: number] {
    const [x, z] = from(this.#at, this.#x(i), STRIP.near);
    return [x, STRIP.y, z];
  }
  #x(i: number) {
    return this.#shown.apart ? (i - 1.5) * APART : 0;
  }
  /** The light of a change is on its way to the face. */
  get rises() {
    return !!this.#rise;
  }
  /** What was changed is seen: a light goes up to the face. */
  changed(i: number) {
    this.send(this.#x(i));
    this.#face.glad();
  }
  /** A light goes up to the glass from so far to the right. */
  send(x: number) {
    if (!this.#calm) this.#rise = { time: -TURN * 0.6, x };
  }
  /** How far the light that came to the glass is on its way over it, from 0 to 1. */
  get wave() {
    return this.#wave;
  }
  /** Then the name of the chromosome that the letter lies in where they stand, and how much of it is seen. */
  step(
    dt: number,
    { near, on, here, right, away }: LabSeen,
    [where, much]: readonly [string, number],
    cam: T.PerspectiveCamera,
  ) {
    const go = (k: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * k));
    const { letters, apart, looks, shade } = this.#shown;
    const some = on && letters.length > 0;
    this.#much.strip += ((some ? 1 : 0) - this.#much.strip) * go(7);
    this.#much.apart += ((apart ? 1 : 0) - this.#much.apart) * go(9);
    const { strip } = this.#much;
    see(this.#coil, strip * (1 - this.#much.apart));
    see(this.#pieces, strip * this.#much.apart);
    this.#steps.forEach((s, i) => {
      if (s.time < TURN) {
        s.time = Math.min(TURN, s.time + dt);
        if (s.next && s.time > TURN / 2) Object.assign(s, { letter: s.next, next: null });
      }
      const k = s.time / TURN;
      const turn = k < 0.5 ? k * Math.PI : (k - 1) * Math.PI;
      stand(this.#row.geometry, i, i < letters.length ? s.letter : null, this.#x(i), turn);
    });
    see(this.#row, letters.length ? strip : 0);
    const hot = some && here >= 0 ? 1 : 0;
    this.#hot.position.set(this.#x(Math.max(0, here)), STRIP.y, STRIP.near - 0.02);
    see(this.#hot, hot * 0.8 * strip);
    this.#climb(dt);
    const u = this.#glass.material.uniforms;
    // The colours wait for the light that brings them.
    if (!this.#rise) {
      this.#face.looks = looks;
      if (shade !== null && u.at) u.at.value += (shade - u.at.value) * go(5);
    }
    this.#glass.visible = !away;
    if (near && !away) this.#face.step(dt, on);
    if (u.seen) u.seen.value = this.#face.seen;
    if (u.arc) u.arc.value += ((shade === null ? 0 : 1) - u.arc.value) * go(6);
    if (this.#wave > 0) this.#wave = this.#wave + dt / 0.8 >= 1 ? 0 : this.#wave + dt / 0.8;
    if (u.wave) u.wave.value = this.#wave;
    if (where && where !== this.#told) {
      this.#told = where;
      this.#where.write(where);
    }
    // On the side where nobody stands before it.
    const side = (apart ? this.#x(Math.max(0, here)) : right) > 0.1 ? -1 : 1;
    const [x, z] = from(this.#at, (apart ? this.#x(Math.max(0, here)) : 0) + side * 1.75, STRIP.near + 0.1);
    this.#where.move([x, 0.95, z]);
    this.#where.step(where ? much * strip : 0, cam);
    // Lower pictures need larger words for the same size on the screen.
    if (cam.aspect > 1) this.#where.mesh.scale.multiplyScalar(1.6);
  }
  #climb(dt: number) {
    const it = this.#rise;
    if (!it) return see(this.#light, 0);
    it.time += dt;
    const k = Math.min(1, Math.max(0, it.time / RISE));
    const top = GLASS.high * this.#at.large - GLASS.wide * this.#at.large;
    this.#light.position.set(it.x * (1 - k), STRIP.y + (top - STRIP.y) * k, STRIP.near + 0.05 - k * 0.8);
    see(this.#light, it.time > 0 ? Math.sin(Math.PI * (0.15 + k * 0.85)) : 0);
    if (k < 1) return;
    this.#rise = null;
    this.#wave = 0.001;
  }
  /** From where one sees all of it. In a tall picture the camera stands further away. */
  shot(x: number, z: number, upright: boolean): Shot {
    const aside = Math.max(-3, Math.min(3, fromLab(this.#at, x, z)[0]));
    const [a, b] = from(this.#at, aside * (upright ? 0.05 : 0.14), upright ? 15.6 : 13.6);
    const look = (y: number): Shot["to"] => [this.#at.x, y, this.#at.z];
    return upright
      ? { from: [a, 4.9, b], to: look(3.35), fov: 57 }
      : { from: [a, 5.5, b], to: look(2.45), fov: 48 };
  }
  dispose() {
    const { paints } = this.#scene;
    const mine = paints.indexOf(this.#paints);
    if (mine >= 0) paints.splice(mine, 1);
    this.#face.dispose();
    this.#where.dispose();
    for (const t of this.#maps) t.dispose();
    this.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}
/** A picture that gives light of its own, and comes and goes. */
export function fading(map: T.Texture) {
  const m = bright(map);
  m.uniforms.much = { value: 1 };
  m.fragmentShader = m.fragmentShader
    .replace("void main(){", "uniform float much;void main(){")
    .replace("gl_FragColor=t;", "t.a*=much;gl_FragColor=t;");
  return m;
}
export function see(mesh: T.Mesh, much: number) {
  const { much: to } = (mesh.material as T.ShaderMaterial).uniforms;
  if (to) to.value = much;
  mesh.visible = much > 0.01;
}
/** So many steps side by side, in one thing. */
function rowOf(many: number): T.BufferGeometry {
  const g = new T.BufferGeometry();
  const put = (name: string, size: number, fill = 0) =>
    g.setAttribute(name, new T.BufferAttribute(new Float32Array(many * 4 * size).fill(fill), size));
  put("position", 3);
  put("uv", 2);
  put("shade", 1, 1);
  g.setIndex(Array.from({ length: many }, (_, i) => [0, 2, 1, 2, 3, 1].map((k) => i * 4 + k)).flat());
  // It moves in front of the whole strip.
  const far = new T.Vector3(STRIP.wide, STRIP.high, STEP.wide).multiplyScalar(0.5);
  g.boundingBox = new T.Box3(far.clone().negate(), far);
  g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere());
  return g;
}
/** One step of them: its letter, or none, so far to the right, and turned. It shows its own part of the picture. */
function stand(g: T.BufferGeometry, i: number, letter: Letter | null, x: number, turn: number) {
  const [at, uv] = [g.getAttribute("position"), g.getAttribute("uv")];
  const wide = letter ? STEP.wide / 2 : 0;
  const part = Math.max(0, letter ? LETTERS.indexOf(letter) : 0);
  for (const [k, u, v] of [
    [0, 0, 1],
    [1, 1, 1],
    [2, 0, 0],
    [3, 1, 0],
  ] as const) {
    const side = (u * 2 - 1) * wide;
    at.setXYZ(i * 4 + k, x + side * Math.cos(turn), (v - 0.5) * STEP.high, -side * Math.sin(turn));
    uv.setXY(i * 4 + k, (part + u) / 4, v);
  }
  at.needsUpdate = uv.needsUpdate = true;
}
