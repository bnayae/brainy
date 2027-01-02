import * as T from "three";
import { BOTTLES, CAULDRON, eye, ROUND } from "./eye";

/** What is in the cauldron or in a bottle: its colour, what floats in it, and how much light it gives. */
export interface Brew {
  colour: string;
  /** The colour of its slow currents. */
  bright: string;
  /** How much light it gives. 1 is what hardly shines, and 3.4 lights the room. */
  light: number;
}

/**
 * The painting was kept as it looks on a screen. Here it becomes light again, and what shines in the room is added to it as
 * light. Then all of it is looked at the same way as when it was painted (model/potions/post.py, `tone`).
 */
const LIGHT = /* glsl */ `
vec3 look(vec3 x) {
  x = max(x, 0.0) * 0.9;
  return pow(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0), vec3(1.0 / 2.2));
}
vec3 back(vec3 s) {
  vec3 y = pow(min(s, 0.985), vec3(2.2));
  vec3 a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y;
  return (sqrt(b * b + 0.56 * a * y) - b) / (1.8 * a);
}
// What is strong lights the room around it, and not only itself.
float thrown(float p) {
  return p * (1.0 + smoothstep(1.3, 3.0, p));
}`;

const vertex = /* glsl */ `
uniform vec4 part;
varying vec2 at;
void main() {
  at = part.xy + part.zw * vec2(uv.x, 1.0 - uv.y);
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const fragment = /* glsl */ `
uniform sampler2D base, glow, mask;
uniform vec3 eye, ahead, right, up;
uniform vec2 spread;
uniform vec3 pot;
uniform float round_[${ROUND.length}];
uniform float level, time, power, boils, stirs;
uniform vec3 colour, bright;
// Where it was touched. The third number of the second one: it is there.
uniform vec3 touch, other;
uniform float frozen, grows;
uniform vec3 bottle[3], drink[3], drinkBright[3];
uniform vec2 fill[3];
varying vec2 at;
${LIGHT}
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float clouds(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 3.1) * 0.2; }
float radius(float y) {
  float k = clamp((y - 0.4) * 10.0, 0.0, 15.999);
  int i = int(k);
  return mix(round_[i], round_[i + 1], fract(k));
}
// Slow currents, with a hard edge like paint and light that gathers in them.
vec3 currents(vec2 p, float high, vec3 c, vec3 hi, float low) {
  float a = clouds(p);
  float b = clamp((a - 0.47) * 9.0, 0.0, 1.0) * 0.55 + clamp((a - 0.6) * 12.0, 0.0, 1.0) * 0.45;
  float g = low + (1.0 - low) * pow(clamp(1.0 - high, 0.0, 1.0), 0.7);
  return (c * (1.0 + 0.25 * b) + hi * b * 0.5) * g;
}
// Round bubbles on their way up: a bright edge, and a point of light.
float bubbles(vec2 p, float size, float speed, float many) {
  p /= size;
  float lane = floor(p.x);
  p.y -= time * speed * (0.7 + 0.6 * hash(vec2(lane, 3.0))) / size + hash(vec2(lane, 9.0)) * 31.0;
  vec2 cell = vec2(lane, floor(p.y));
  float h = hash(cell);
  if (h > many) return 0.0;
  vec2 q = fract(p) - 0.5 - 0.22 * vec2(sin(time * 2.0 + h * 40.0), 0.0);
  float r = 0.12 + 0.16 * fract(h * 57.0), d = length(q);
  return smoothstep(r, r - 0.06, d) * (0.35 + 0.65 * smoothstep(r - 0.12, r - 0.03, d)) + smoothstep(0.07, 0.03, length(q - vec2(-0.3, 0.3) * r));
}
// What froze: needles that all run away from where it was touched, pale and hard, and the edge that is growing now. It is
// counted on the glass as one sees it from before it, so that it is as far to a mark as it looks.
vec3 ice(vec2 p, out float much) {
  vec2 q = p - touch.xy, o = p - other.xy;
  bool second = other.z > 0.5 && length(o) < length(q);
  if (second) q = o;
  float far = length(q);
  float turn = atan(q.x, -q.y) + (second ? 9.0 : 0.0);
  float fan = noise(vec2(turn * 9.0, far * 0.8)), fine = noise(vec2(turn * 30.0 + 5.0, far * 1.3));
  much = smoothstep(0.0, 0.03, frozen - far + 0.16 * (fine - 0.5) + 0.1 * (fan - 0.5)) * step(0.005, frozen);
  float tone = fan * 0.6 + fine * 0.4;
  vec3 c = mix(vec3(0.17, 0.36, 0.58), vec3(0.27, 0.50, 0.72), smoothstep(0.34, 0.37, tone));
  c = mix(c, vec3(0.40, 0.66, 0.86), smoothstep(0.55, 0.58, tone));
  c = mix(c, vec3(0.80, 1.0, 1.12), smoothstep(0.74, 0.76, tone));
  c += vec3(0.9, 1.1, 1.2) * smoothstep(0.12, 0.0, abs(frozen - far)) * grows;
  // Where two of them met there is a seam.
  if (other.z > 0.5) c *= 1.0 - 0.45 * smoothstep(0.03, 0.0, abs(length(o) - length(p - touch.xy)));
  return c;
}
void main() {
  vec3 light = back(texture2D(base, at).rgb);
  vec3 near = texture2D(mask, at).rgb;
  light += back(texture2D(glow, at).rgb) / 2.6 * colour * thrown(power);
  // A strong potion lays its colour on the floor, and a little on the wall behind it, over the stones as they were painted.
  vec2 off = (at - vec2(0.525, 0.70)) * vec2(980.0, 780.0);
  off.y *= off.y > 0.0 ? 1.55 : 1.7;
  float pool = smoothstep(0.9, 3.0, power) / (1.0 + dot(off, off) / 26000.0) * smoothstep(300.0, 80.0, length(off));
  light = light * (1.0 - 0.72 * pool) + dot(light, vec3(0.45, 0.4, 0.15)) * pow(colour, vec3(1.8)) * 4.2 * pool;
  vec3 way = ahead + right * (at.x * 2.0 - 1.0) * spread.x + up * (1.0 - at.y * 2.0) * spread.y;
  if (near.r > 0.004) {
    // The glass before us: the ray meets it where it is as wide as it is there.
    vec2 o = eye.xz - pot.xz;
    float y = 1.2, t = 0.0;
    float aa = dot(way.xz, way.xz), bb = dot(o, way.xz), cc = dot(o, o);
    for (int i = 0; i < 5; i++) {
      float r = radius(y), q = bb * bb - aa * (cc - r * r);
      t = (-bb - sqrt(max(q, 0.0))) / aa;
      y = mix(y, eye.y + way.y * t, 0.7);
    }
    float wave = (0.008 + 0.03 * stirs) * (sin(at.x * 190.0 + time * 1.7) + 0.6 * sin(at.x * 330.0 - time * 2.3));
    float over = y - level - wave;
    vec3 side = vec3(0.0);
    vec2 on = o + way.xz * t;
    float turn = atan(on.x, on.y);
    vec2 p = vec2(turn * 1.1 + time * (0.05 + 0.5 * stirs), y * 3.6 + 0.25 * sin(turn * 2.0 + time * 0.4) + time * 0.03);
    float high = clamp((level - y) / (level - 0.47), 0.0, 1.0);
    side = currents(p, 1.0 - high, colour, bright, 0.42) * power * 0.5;
    side += bright * (bubbles(vec2(turn * 1.1, y), 0.13, 0.16 + 0.5 * boils, 0.1 + 0.5 * boils) + 0.7 * bubbles(vec2(turn * 1.1 + 3.7, y), 0.075, 0.11 + 0.4 * boils, 0.1 + 0.5 * boils)) * power * 0.5;
    // Just under its surface it is deeper.
    side *= mix(0.55, 1.0, smoothstep(0.0, 0.07, -over));
    // The surface, seen through the glass over it.
    float far = (level - eye.y) / way.y;
    vec2 top = o + way.xz * far;
    float r = length(top) / radius(level);
    float rings = 0.5 + 0.5 * sin(r * 26.0 - time * 3.0);
    vec3 flat_ = colour * power * (0.86 + 0.14 * rings * (0.25 + stirs)) + bright * power * 0.2 * clamp((clouds(top * 2.0 + time * 0.12) - 0.55) * 7.0, 0.0, 1.0);
    flat_ += bright * power * 0.5 * smoothstep(0.93, 0.99, r);
    float edge = fwidth(over) + 0.0005;
    float in_ = smoothstep(edge, -edge, over);
    float on_ = (1.0 - in_) * smoothstep(1.0, 0.985, r);
    if (frozen > 0.01) {
      float hard;
      vec3 f = ice(vec2(eye.x + way.x * t, y), hard);
      side = mix(side, f * mix(0.62, 1.0, 1.0 - high * 0.4), hard);
      f = ice(vec2(pot.x + top.x, level), hard);
      flat_ = mix(flat_, f * 0.8, hard);
    }
    vec3 liquid = mix(flat_, side, in_);
    light = mix(light, liquid + light * 0.1, near.r * max(in_, on_));
  }
  if (near.g > 0.004) {
    int i = at.x < 0.48 ? 0 : at.x < 0.58 ? 1 : 2;
    float t = (bottle[i].z - eye.z) / way.z;
    vec3 q = eye + way * t - bottle[i];
    float top = fill[i].x * 1.25;
    float s = top - q.y + 0.01 * sin(q.x * 9.0 + time * 1.3 + float(i));
    float high = clamp(q.y / top, 0.0, 1.0);
    vec3 c = currents(vec2(q.x * 2.2 + time * 0.05, q.y * 4.0 + float(i) * 5.0), high, drink[i], mix(drink[i], drinkBright[i], 0.55), 0.5);
    c += drinkBright[i] * bubbles(q.xy + float(i), 0.09, 0.1, 0.16) * 0.5;
    c *= 1.0 + 0.5 * smoothstep(0.05, 0.0, s);
    float in_ = smoothstep(0.0, fwidth(s) * 1.5 + 0.0005, s);
    light = mix(light, c * fill[i].y + light * 0.1, near.g * in_);
    // A streak of light on the glass.
    light += 0.9 * near.g * smoothstep(0.03, 0.0, abs(q.x + 0.3 - 0.35 * (q.y - 0.35) * (q.y - 0.35))) * smoothstep(0.16, 0.24, q.y) * smoothstep(0.62, 0.5, q.y);
  }
  gl_FragColor = vec4(look(light), 1.0);
}`;

/** Only the copper before the cauldron, over whatever grows in it. */
const before = /* glsl */ `
uniform sampler2D base, glow, mask;
uniform vec3 colour;
uniform float power;
varying vec2 at;
${LIGHT}
void main() {
  float a = texture2D(mask, at).b;
  if (a < 0.01) discard;
  gl_FragColor = vec4(look(back(texture2D(base, at).rgb) + back(texture2D(glow, at).rgb) / 2.6 * colour * thrown(power)), a);
}`;

const linear = (hex: string, to = new T.Vector3()) => {
  const c = new T.Color(hex);
  return to.set(c.r, c.g, c.b);
};
const ease = (a: T.Vector3, b: T.Vector3, k: number) => a.lerp(b, k);

/** The room as it was painted, and the liquids that live in it. */
export class Painting {
  readonly back: T.Mesh;
  readonly front: T.Mesh;
  /** How full the cauldron is, in metres from the floor, and how much it bubbles and turns. Each goes there by itself. */
  level: number = CAULDRON.full;
  boils = 0;
  stirs = 0;
  brew: Brew;
  /** What is in the bottles, and how full they are, from 0 to 1. */
  readonly bottles: [Brew, Brew, Brew];
  readonly fill: [number, number, number] = [0.72, 0.72, 0.72];
  /** How far it froze from where it was touched, in metres, and where that was. */
  frozen = 0;
  readonly touch = new T.Vector3(CAULDRON.x, CAULDRON.full, 0);
  /** Another place where it was touched. The third number is 1 when there is one. */
  readonly other = new T.Vector3();
  /** It is growing now, and its edge shines. */
  grows = false;
  readonly #u: Record<string, T.IUniform>;
  readonly #own: { dispose(): void }[] = [];
  readonly #part = new T.Vector4(0, 0, 1, 1);
  #first = true;

  constructor(
    pictures: { base: T.Texture; glow: T.Texture; mask: T.Texture },
    brew: Brew,
    bottles: [Brew, Brew, Brew],
  ) {
    this.brew = brew;
    this.bottles = bottles;
    const c = eye();
    const axis = (i: number) => new T.Vector3().setFromMatrixColumn(c.matrixWorld, i);
    const tall = Math.tan((c.fov * Math.PI) / 360);
    const three = () => [new T.Vector3(), new T.Vector3(), new T.Vector3()];
    this.#u = {
      ...Object.fromEntries(Object.entries(pictures).map(([k, value]) => [k, { value }])),
      part: { value: this.#part },
      eye: { value: c.position.clone() },
      ahead: { value: axis(2).negate() },
      right: { value: axis(0) },
      up: { value: axis(1) },
      spread: { value: new T.Vector2(tall * c.aspect, tall) },
      pot: { value: new T.Vector3(CAULDRON.x, 0, CAULDRON.z) },
      round_: { value: ROUND },
      level: { value: this.level },
      time: { value: 0 },
      power: { value: 1 },
      boils: { value: 0 },
      stirs: { value: 0 },
      colour: { value: new T.Vector3() },
      bright: { value: new T.Vector3() },
      touch: { value: this.touch },
      other: { value: this.other },
      grows: { value: 0 },
      frozen: { value: 0 },
      bottle: { value: BOTTLES.map((b) => new T.Vector3(...b)) },
      drink: { value: three() },
      drinkBright: { value: three() },
      fill: { value: [new T.Vector2(), new T.Vector2(), new T.Vector2()] },
    };
    const shape = new T.PlaneGeometry(2, 2);
    const mesh = (fragmentShader: string, renderOrder: number, transparent: boolean) => {
      const paint = new T.ShaderMaterial({
        uniforms: this.#u,
        vertexShader: vertex,
        fragmentShader,
        transparent,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
      const m = new T.Mesh(shape, paint);
      m.frustumCulled = false;
      m.renderOrder = renderOrder;
      this.#own.push(paint);
      return m;
    };
    this.#own.push(shape, ...Object.values(pictures));
    this.back = mesh(fragment, -20, false);
    this.front = mesh(before, 6, true);
    this.step(0, true);
  }
  /** What part of the painting is seen, from 0 to 1. */
  see(x: number, y: number, w: number, h: number) {
    this.#part.set(x, y, w, h);
  }
  /** How high what is in it stands now. */
  get stands(): number {
    return this.#u.level?.value as number;
  }
  /** The colour that the cauldron throws now, as light. */
  get shine(): { colour: T.Vector3; power: number } {
    return { colour: this.#u.colour?.value as T.Vector3, power: this.#u.power?.value as number };
  }
  step(dt: number, calm: boolean) {
    const u = this.#u;
    const k = this.#first ? 1 : 1 - Math.exp(-dt * 2.6);
    this.#first = false;
    const to = (name: string, v: number, by = k) => {
      const at = u[name] as T.IUniform<number>;
      at.value += (v - at.value) * by;
    };
    if (u.time) u.time.value += dt * (calm ? 0.25 : 1);
    to("frozen", this.frozen, 1);
    to("grows", this.grows ? 1 : 0);
    to("level", this.level);
    to("power", this.brew.light);
    to("boils", calm ? this.boils * 0.3 : this.boils);
    to("stirs", calm ? 0 : this.stirs);
    ease(u.colour?.value, linear(this.brew.colour, v), k);
    ease(u.bright?.value, linear(this.brew.bright, v), k);
    this.bottles.forEach((b, i) => {
      ease(u.drink?.value[i], linear(b.colour, v), k);
      ease(u.drinkBright?.value[i], linear(b.bright, v), k);
      const f = u.fill?.value[i] as T.Vector2;
      f.x += ((this.fill[i] ?? 0) - f.x) * k;
      f.y += (b.light - f.y) * k;
    });
  }
  dispose() {
    for (const o of this.#own) o.dispose();
  }
}
const v = new T.Vector3();
