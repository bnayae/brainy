import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from "three";

/** How the circles on the ground are painted in a look. */
export interface CirclePaint {
  /** Drawn with ink on paper, and not painted on a court. */
  inked: boolean;
  line: string;
  /** One for each place in the row, like the paint of what stands there. */
  fill: readonly string[];
  /** Where other colours stand in one part of the street, by its name. */
  parts?: Record<string, readonly string[]>;
  /** How worn the paint is, from 0 to 1. On a dark ground a little is enough. */
  wear?: number;
}

/** Metres from the middle to the outer line. */
export const RADIUS = 1.05;
/** How long after someone ran out of a circle a press still belongs to it, in seconds. */
export const AFTER = 0.45;
/** The plate that a circle is painted on, in the same measure as the circle: there is room for its light around it. */
const PLATE = 1.6;
const where = new Matrix4();

const fragment = /* glsl */ `
#include <common>
uniform vec3 line, light;
uniform float time, inked, still, pointer, wear;
varying vec2 vAt;
varying vec3 vFill;
varying vec4 vIs;
#define fill vFill
#define lit vIs.x
#define off vIs.y
#define call vIs.z
#define seen vIs.w
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}
/** The distance to a triangle with equal sides, less than zero inside. It points at what stands behind the circle. */
float triangle(vec2 p, float r) {
  p.y -= r * 0.12;
  return max(abs(p.x) * 0.866 + p.y * 0.5, -p.y) - r * 0.5;
}
void main() {
  float r = length(vAt);
  float around = atan(vAt.y, vAt.x) / PI2 + 0.5;
  // Seen from the side one direction is much finer than the other, so each edge is as soft as it is there.
  float px = fwidth(r) * 0.8;
  float t = triangle(vAt, 0.62);
  float pt = fwidth(t) * 0.8;
  #define BAND(at, wide) (smoothstep(at - wide - px, at - wide + px, r) * smoothstep(at + wide + px, at + wide - px, r))
  float outer = BAND(0.94, 0.06);
  float inner = BAND(0.78, 0.02);
  float disc = smoothstep(0.95 + px, 0.95 - px, r);
  float solid = smoothstep(pt, -pt, t) * pointer;
  float edge = smoothstep(0.035 + pt, 0.035 - pt, abs(t)) * pointer;
  float dashes = step(0.45, fract(around * 18.0));
  if (inked > 0.5) {
    // The rays around it say that it is on, without any colour.
    float ray = BAND(1.24, 0.12) * step(0.62, fract(around * 24.0 + (still > 0.5 ? 0.0 : time * 0.6))) * max(lit, call);
    float hatch = lit * (inner + BAND(0.86, 0.03));
    float open = max(max(outer, inner), max(edge, solid * lit));
    float ink = mix(max(max(open, hatch), ray), outer * dashes * 0.5, off);
    float paper = disc * (1.0 - off);
    float a = max(ink, paper * 0.9);
    gl_FragColor = vec4(line * ink + vec3(1.0) * max(0.0, a - ink), a) * seen;
    return;
  }
  // Paint on a court: a little worn, and the ground shows through.
  float worn = 0.8 + 0.2 * noise(vAt * 9.0);
  worn *= 1.0 - 0.5 * smoothstep(0.62, 0.8, noise(vAt * 23.0 + 7.0));
  worn = mix(1.0, worn, wear);
  float lines = max(outer, max(inner * 0.8, edge));
  vec3 c = mix(fill, line, lines);
  float a = max(disc * 0.72, lines * 0.95) * worn;
  // Checked already: only the broken edge is left.
  c = mix(c, line, off);
  a = mix(a, outer * dashes * 0.45 * worn, off);
  // The light comes on in the lines and in the middle, and falls on the ground around.
  float wave = still > 0.5 ? 0.0 : pow(max(0.0, 1.0 - abs(fract(time * 0.55) * 1.7 - r) * 7.0), 2.0) * step(r, PLATE);
  float beat = still > 0.5 ? 1.0 : 0.88 + 0.12 * sin(time * 5.0);
  float on = max(lit, call * 0.75);
  float glow = exp(-abs(r - 0.94) * 7.0) * 0.9 + exp(-max(0.0, r - 0.94) * 4.5) * 0.35;
  glow *= smoothstep(PLATE, 1.15, r);
  // Its line is a tube of light: white in its middle, and its own colour at both sides. Inside it one sees the ground.
  vec3 tube = mix(light, vec3(1.0), 0.35 + 0.55 * exp(-abs(r - 0.94) * 40.0));
  vec3 shine = light * (glow * beat * (1.0 - 0.45 * disc) + disc * 0.16 + wave * 0.3) + tube * outer + vec3(1.0) * max(edge, solid * lit) * 0.9;
  float cover = clamp(glow * 0.45 * (1.0 - 0.45 * disc) + disc * 0.3 + outer + max(edge, solid * lit), 0.0, 1.0);
  c = mix(c * a, shine, on);
  a = mix(a, cover, on);
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c / max(a, 0.001), 1.0)).rgb * a, a) * seen;
}`.replaceAll("PLATE", PLATE.toFixed(2));

/** One of them: where it lies, and the light that stands in it. */
interface One {
  x: number;
  y: number;
  z: number;
  size: number;
  /** It was laid while it was seen. */
  laid?: boolean;
  beam?: Mesh<CylinderGeometry, ShaderMaterial>;
}

/** The circles in front of the things of one part of the street. Standing in one turns its light on. */
export class Circles {
  readonly group = new Group();
  readonly #all: One[];
  /** All of them are painted in one go. */
  readonly #ground: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  /** Of each one: how much it is lit, whether it is shut, how much it calls, and how much of it is seen. */
  readonly #is: InstancedBufferAttribute;
  #lit: number[];
  #off: boolean[];
  #here: boolean[];
  #seen: number[];
  #near: number[] = [];
  #call = 0;
  /** This one goes on calling, until someone stands in it. -1: none. */
  next = -1;
  /** All of them go on calling together. */
  all = false;
  /** And this one is what the place is for: it shines all the time, and a light stands over it. -1: none. */
  leads = -1;
  /** All of them share it. */
  #color: Color;
  #time = 0;

  /** `pointer`: the triangle in the middle, that points at what stands behind the circle. */
  constructor(paint: CirclePaint, light: string, count: number, pointer = true) {
    this.#lit = Array(count).fill(0);
    this.#off = Array(count).fill(false);
    this.#here = Array(count).fill(true);
    this.#seen = Array(count).fill(1);
    this.#color = new Color(light);
    const color = this.#color;
    const plate = new PlaneGeometry(2 * PLATE, 2 * PLATE).rotateX(-Math.PI / 2);
    this.#is = new InstancedBufferAttribute(
      Float32Array.from({ length: count * 4 }, (_, i) => +(i % 4 === 3)),
      4,
    );
    plate.setAttribute("is", this.#is);
    const fill = new InstancedBufferAttribute(new Float32Array(count * 3), 3);
    for (let i = 0; i < count; i++) new Color(paint.fill[i % paint.fill.length]).toArray(fill.array, i * 3);
    plate.setAttribute("fill", fill);
    this.#ground = new InstancedMesh(
      plate,
      new ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: {
          line: { value: new Color(paint.line) },
          light: { value: color },
          time: { value: 0 },
          inked: { value: paint.inked ? 1 : 0 },
          still: { value: 0 },
          pointer: { value: pointer ? 1 : 0 },
          wear: { value: paint.wear ?? 1 },
        },
        vertexShader: /* glsl */ `
attribute vec4 is;
attribute vec3 fill;
varying vec2 vAt;
varying vec3 vFill;
varying vec4 vIs;
void main() {
  vAt = vec2(position.x, -position.z);
  vFill = fill;
  vIs = is;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`,
        fragmentShader: fragment,
      }),
      count,
    );
    // Over the ground, and under the shadow of whoever stands there.
    this.#ground.renderOrder = 1;
    this.group.add(this.#ground);
    this.#all = Array.from({ length: count }, () => {
      const one: One = { x: 0, y: 0, z: 0, size: RADIUS };
      if (paint.inked) return one;
      const beam = new Mesh(tube(), haze(color));
      beam.renderOrder = 19;
      beam.visible = false;
      this.group.add(beam);
      return { ...one, beam };
    });
  }
  /** On which layer the plates on the ground lie. The light that stands over them stays where it was. */
  lies(layer: number) {
    this.#ground.layers.set(layer);
  }
  /** Another colour of light. */
  paint(light: string) {
    this.#color.set(light);
  }
  place(index: number, x: number, z: number) {
    const c = this.#all[index];
    if (!c) return;
    [c.x, c.y, c.z] = [x, 0.015, z];
    c.beam?.position.set(x, 0, z);
    this.#lay(index, c);
  }
  /** It jumps: how high it is over its place, in metres, and how big. */
  jump(index: number, up: number, scale: number) {
    const c = this.#all[index];
    if (!c) return;
    [c.y, c.size] = [0.015 + up, RADIUS * Math.max(0.001, scale)];
    this.#lay(index, c);
  }
  /** How big one is, next to a usual one. */
  size(index: number, much: number) {
    const c = this.#all[index];
    if (!c) return;
    c.size = RADIUS * much;
    c.beam?.scale.set(much, 1, much);
    this.#lay(index, c);
  }
  /** This one was checked, and can't be chosen now. */
  shut(index: number, off: boolean) {
    this.#off[index] = off;
  }
  /** How much of it is seen, from 0 to 1: it may wake only when one comes near. */
  wake(index: number, seen: number) {
    this.#near[index] = seen;
  }
  /** There is nothing to do in this one now, so it fades away, or it comes back. `now`: at once. */
  show(index: number, here: boolean, now = false) {
    this.#here[index] = here;
    if (now) this.#seen[index] = here ? 1 : 0;
  }
  /** How much of it is seen, from 0 to 1. */
  seen(index: number): number {
    return this.#seen[index] ?? 0;
  }
  /** All of them shine for a moment: this is where to go. */
  beckon() {
    this.#call = 1;
  }
  /** `inside` is the one that someone stands in, or -1. */
  step(dt: number, inside: number, calm: boolean) {
    this.#time += dt;
    this.#call = Math.max(0, this.#call - dt / 1.6);
    const shared = this.#ground.material.uniforms as Record<"time" | "still", { value: number }>;
    shared.time.value = this.#time;
    shared.still.value = calm ? 1 : 0;
    this.#all.forEach((one, i) => {
      const { beam } = one;
      const here = this.#here[i] ? 1 : 0;
      const seen = this.#seen[i] as number;
      const left = calm ? here : seen + (here - seen) * (1 - Math.exp(-dt * 5));
      this.#seen[i] = Math.abs(here - left) < 0.01 ? here : left;
      const to = i === inside && here && !this.#off[i] ? 1 : 0;
      const now = this.#lit[i] as number;
      const lit = calm ? to : now + (to - now) * (1 - Math.exp(-dt * (to ? 14 : 8)));
      this.#lit[i] = Math.abs(to - lit) < 0.004 ? to : lit;
      // Less motion: it doesn't blink, it is only bright for that moment.
      const call = this.#off[i] ? 0 : this.#call;
      const come =
        (i === this.next || (this.all && here && !this.#off[i])) && !to
          ? calm
            ? 0.8
            : 0.5 + 0.4 * Math.sin(this.#time * 4)
          : 0;
      const leads = i === this.leads && !to ? (calm ? 0.9 : 0.85 + 0.15 * Math.sin(this.#time * 2.6)) : 0;
      this.#is.setXYZW(
        i,
        lit,
        this.#off[i] ? 1 : 0,
        Math.max(come, leads, calm ? Math.ceil(call) : call * (0.6 + 0.4 * Math.cos(call * 15))),
        (this.#seen[i] as number) * (this.#near[i] ?? 1),
      );
      if (one.laid !== (this.#seen[i] as number) > 0.01) this.#lay(i, one);
      if (!beam) return;
      const stands = Math.max(lit, leads);
      beam.visible = stands > 0.01;
      (beam.material.uniforms.much as { value: number }).value = stands;
      (beam.material.uniforms.time as { value: number }).value = calm ? 0 : this.#time;
    });
    this.#is.needsUpdate = true;
    this.#ground.visible = this.#seen.some((much) => much > 0.01);
  }
  /** It lies where it is now. What isn't seen has no size. */
  #lay(i: number, one: One) {
    one.laid = (this.#seen[i] as number) > 0.01;
    const k = one.laid ? one.size : 0;
    this.#ground.setMatrixAt(i, where.makeScale(k, k, k).setPosition(one.x, one.y, one.z));
    this.#ground.instanceMatrix.needsUpdate = true;
    // Where all of them are is asked again before the next picture, and behind the player they aren't drawn.
    this.#ground.boundingSphere = null;
  }
  dispose() {
    this.#ground.dispose();
    for (const m of [this.#ground, ...this.#all.map((c) => c.beam)]) {
      m?.geometry.dispose();
      m?.material.dispose();
    }
    this.#ground.dispose();
  }
}

/** The light that stands up from the edge of a circle, up to the knees. */
function tube() {
  const g = new CylinderGeometry(RADIUS * 1.0, RADIUS * 0.94, 0.9, 40, 1, true);
  g.translate(0, 0.45, 0);
  g.setAttribute(
    "high",
    new BufferAttribute(
      Float32Array.from({ length: 82 }, (_, i) => (i < 41 ? 1 : 0)),
      1,
    ),
  );
  return g;
}
const haze = (color: Color) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { color: { value: color }, much: { value: 0 }, time: { value: 0 } },
    vertexShader: /* glsl */ `
attribute float high;
varying float vHigh;
varying float vAround;
void main() {
  vHigh = high;
  vAround = atan(position.z, position.x);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
#include <common>
uniform vec3 color;
uniform float much, time;
varying float vHigh;
varying float vAround;
void main() {
  float rays = 0.75 + 0.25 * sin(vAround * 14.0 + time * 1.3) * sin(vAround * 5.0 - time);
  float a = pow(1.0 - vHigh / max(much, 0.05), 2.0) * step(vHigh, much) * rays * 0.55 * much;
  gl_FragColor = vec4(sRGBTransferOETF(vec4(color, 1.0)).rgb, a);
}`,
  });
