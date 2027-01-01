import {
  BackSide,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  QuadraticBezierCurve3,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import type { Paint } from "../characters";
import { fallen, hullVertex, inking, inkOf, inkOnly, sunOf } from "./cow";

// What goes from hand to hand: a bunch of clover, an apple, and a glass of milk. Each has the line and the light of the
// characters. They are built from numbers, so nothing is loaded for them.

const [Y, Z] = [new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const noise = /* glsl */ `
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1) * 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float grain(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;
/** A thing in the light of the place. `body` gives its colour `c` from its own `kind`, `seed` and `vUv`. */
const painted = (paint: Paint, body: string, clear = false) =>
  new ShaderMaterial({
    side: DoubleSide,
    transparent: clear,
    depthWrite: !clear,
    uniforms: {
      sun: { value: sunOf(paint) },
      sunColor: { value: new Color(paint.sun).multiplyScalar(1.05) },
      shade: { value: new Color(paint.shade) },
      ink: { value: inkOf(paint) },
      inked: { value: paint.inked ? 1 : 0 },
    },
    vertexShader: /* glsl */ `
attribute vec2 kind;
varying vec2 vKind, vUv;
varying vec3 vNormal, vWorld, vAt;
void main() {
  vKind = kind;
  vUv = uv;
  vAt = position;
  vNormal = mat3(modelMatrix) * normal;
  vec4 at = modelMatrix * vec4(position, 1.0);
  vWorld = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 sun, sunColor, shade, ink;
uniform float inked;
varying vec2 vKind, vUv;
varying vec3 vNormal, vWorld, vAt;
${noise}
${inking}
vec3 real(vec3 c) { return pow(c, vec3(2.2)); }
void main() {
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 v = normalize(cameraPosition - vWorld);
  float d = dot(n, sun);
  float lit = smoothstep(-0.02, 0.10, d);
  vec3 light = mix(shade, sunColor, lit);
  vec3 c = vec3(1.0);
  float a = 1.0;
  float line = 0.0;
  ${body}
  if (inked > 0.5) c = inkOf(c, 1.0);
  gl_FragColor = vec4(mix(c, ink, line), a);
  #include <colorspace_fragment>
}`,
  });
const outline = (paint: Paint, wide: number) =>
  new ShaderMaterial({
    side: BackSide,
    uniforms: { ink: { value: inkOf(paint) }, wide: { value: wide * (paint.inked ? 1.5 : 1) } },
    vertexShader: hullVertex,
    fragmentShader: inkOnly,
  });

interface Piece {
  shape: BufferGeometry;
  at?: Matrix4;
  /** What it is, and a number of its own. */
  kind: number;
  seed?: number;
}
/** Many small pieces as one shape, so that they are drawn at once. */
function join(pieces: Piece[]): BufferGeometry {
  const p: number[] = [];
  const n: number[] = [];
  const u: number[] = [];
  const k: number[] = [];
  const ix: number[] = [];
  for (const { shape, at, kind, seed = 0 } of pieces) {
    if (at) shape.applyMatrix4(at);
    const first = p.length / 3;
    p.push(...shape.getAttribute("position").array);
    n.push(...shape.getAttribute("normal").array);
    u.push(...shape.getAttribute("uv").array);
    const count = shape.getAttribute("position").count;
    for (let i = 0; i < count; i++) k.push(kind, seed);
    const own = shape.index?.array ?? Array.from({ length: count }, (_, i) => i);
    for (const i of own) ix.push(first + i);
    shape.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new Float32BufferAttribute(n, 3));
  g.setAttribute("uv", new Float32BufferAttribute(u, 2));
  g.setAttribute("kind", new Float32BufferAttribute(k, 2));
  g.setIndex(ix);
  return g;
}
/** Always the same row of numbers, so that a bunch looks the same every time. */
const rowOf = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

/** What can be held, and let go of. */
export class Thing {
  readonly group = new Group();
  add(...meshes: Mesh[]) {
    this.group.add(...meshes);
    return this;
  }
  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}

const STEM = 0;
const LEAF = 1;
const HEART = 2;
const PETAL = 3;
const clover = /* glsl */ `
if (vKind.x < 0.5) c = real(mix(vec3(0.40, 0.60, 0.24), vec3(0.58, 0.74, 0.34), vUv.x)) * light;
else if (vKind.x < 1.5) {
  float s = abs(vUv.x), t = vUv.y;
  vec3 green = mix(vec3(0.33, 0.60, 0.17), vec3(0.45, 0.72, 0.23), t);
  green *= 0.90 + 0.18 * grain(vec3(vUv * vec2(4.0, 5.0), vKind.y));
  // The pale mark, the veins, and the fold in the middle.
  green = mix(green, vec3(0.66, 0.82, 0.46), 0.55 * smoothstep(0.085, 0.02, abs(t - 0.50 + 0.26 * s)) * smoothstep(1.0, 0.7, s));
  float vein = abs(fract((t + 0.42 * s) * 7.0) - 0.5);
  green = mix(green, green * 0.82, smoothstep(0.10, 0.03, vein) * smoothstep(0.02, 0.12, s) * 0.65);
  green = mix(green, vec3(0.62, 0.80, 0.40), smoothstep(0.05, 0.02, s));
  // The sun comes through a thin leaf.
  c = real(green) * light + real(vec3(0.62, 0.85, 0.18)) * max(-d, 0.0) * 0.34;
  c += pow(max(dot(n, normalize(sun + v)), 0.0), 24.0) * 0.10;
  float rim = min(1.0 - s, min(t * 3.0, (1.0 - t) * 2.2));
  float w = fwidth(rim);
  line = smoothstep(0.055 + w, 0.055 - w, rim);
} else if (vKind.x < 2.5) c = real(vec3(0.88, 0.62, 0.68)) * light;
else c = real(mix(vec3(0.86, 0.50, 0.66), vec3(1.0, 0.90, 0.94), smoothstep(-0.5, 0.9, vKind.y))) * light;`;

/** One of the three leaves at the end of a stem. */
function leaflet(long: number, bend: number): BufferGeometry {
  const [n, m] = [7, 6];
  const wide = long * 0.5;
  const p: number[] = [];
  const uv: number[] = [];
  const ix: number[] = [];
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const t = i / n;
      const s = (j / m) * 2 - 1;
      const w = t < 1 ? wide * Math.max(Math.sin(Math.PI * t ** 1.12 * 0.965 + 0.02), 0) ** 0.62 : 0;
      const y =
        t * long * (1 - 0.13 * (1 - Math.abs(s)) ** 2.2 * t ** 6) - long * 0.1 * Math.abs(s) ** 3 * t * t;
      p.push(
        s * w,
        y,
        Math.abs(s) * w * 0.2 - bend * t * t * long + 0.03 * long * Math.sin(t * 9 + s * 4) * Math.abs(s),
      );
      uv.push(s, t);
    }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j;
      ix.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1);
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
interface Bunch {
  stems: number;
  /** Which of the stems carry a flower. */
  flowers: readonly number[];
  high: number;
  spread: number;
  leaf: number;
  seed: number;
}
export const BUNCH: Bunch = { stems: 13, flowers: [3, 8], high: 0.115, spread: 0.072, leaf: 0.037, seed: 7 };
/** What still looks out of her mouth while she chews. */
export const SPRIG: Bunch = { stems: 4, flowers: [], high: 0.085, spread: 0.055, leaf: 0.032, seed: 3 };

/** Fresh clover. Its stems are at the origin, where a hand holds them. */
export function cloverOf(paint: Paint, o: Bunch = BUNCH): Thing {
  const r = rowOf(o.seed);
  const leaves: Piece[] = [];
  const round: Piece[] = [];
  for (let i = 0; i < o.stems; i++) {
    r();
    // Four in the middle, and the others around them.
    const inner = i % 13 < 4;
    const a = inner ? (i / 4) * 6.283 + 0.5 : ((i - 4) / 9) * 6.283 + r() * 0.3;
    const out = (inner ? 0.42 : 1) * o.spread * (0.85 + r() * 0.3);
    const high = o.high * (inner ? 1.1 + r() * 0.22 : 0.72 + r() * 0.3);
    const end = new Vector3(
      Math.cos(a) * out * 1.15,
      high + (inner ? 0 : 0.022 * Math.sin(-a)),
      Math.sin(a) * out * 0.7,
    );
    const foot = new Vector3((r() - 0.5) * 0.012, -0.07 - r() * 0.02, (r() - 0.5) * 0.012);
    const bow = new QuadraticBezierCurve3(foot, new Vector3(end.x * 0.15, high * 0.62, end.z * 0.15), end);
    round.push({ shape: new TubeGeometry(bow, 7, 0.003, 5), kind: STEM });
    if (o.flowers.includes(i)) {
      end.z += 0.018;
      round.push(...flower(end));
      continue;
    }
    const long = o.leaf * (0.88 + r() * 0.28);
    const face = new Vector3(end.x, 0.055, end.z + 0.105).normalize();
    const whole = new Matrix4()
      .makeTranslation(end)
      .multiply(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(Z, face)))
      .multiply(new Matrix4().makeRotationZ(r() * 6.28));
    for (let k = 0; k < 3; k++) {
      const at = whole
        .clone()
        .multiply(new Matrix4().makeTranslation(0, 0, 0.0006 * k))
        .multiply(new Matrix4().makeRotationX(-0.12))
        .multiply(new Matrix4().makeRotationZ((k * Math.PI * 2) / 3 + (r() - 0.5) * 0.12));
      leaves.push({ shape: leaflet(long, 0.12 + r() * 0.16), at, kind: LEAF, seed: i * 3 + k });
    }
  }
  const body = painted(paint, clover);
  const full = join(round);
  return new Thing().add(
    new Mesh(join(leaves), body),
    new Mesh(full, body),
    new Mesh(full, outline(paint, 0.0017)),
  );
}
/** A round flower of many small petals. */
function flower(at: Vector3): Piece[] {
  const big = 0.0235;
  const all: Piece[] = [
    { shape: new SphereGeometry(big * 0.72, 10, 7), at: new Matrix4().makeTranslation(at), kind: HEART },
  ];
  const n = 60;
  for (let k = 0; k < n; k++) {
    const y = 1 - (2 * (k + 0.5)) / n;
    if (y < -0.75) continue;
    const [q, f] = [Math.sqrt(1 - y * y), k * 2.39996];
    const way = new Vector3(Math.cos(f) * q, y, Math.sin(f) * q);
    const up = new Quaternion().setFromUnitVectors(
      Y,
      way
        .clone()
        .add(new Vector3(0, 0.75, 0))
        .normalize(),
    );
    all.push({
      shape: new SphereGeometry(big * 0.24, 5, 4).scale(0.52, 2, 0.52),
      at: new Matrix4().compose(way.multiplyScalar(big * 0.7).add(at), up, new Vector3(1, 1, 1)),
      kind: PETAL,
      seed: 0.25 + 0.5 * y,
    });
  }
  return all;
}

/** How big an apple is around, in metres. */
export const APPLE = 0.041;
const apple = /* glsl */ `
if (vKind.x < 0.5) {
  float t = vUv.y;
  float streak = grain(vec3(vUv.x * 60.0, t * 3.0, 2.0));
  vec3 red = mix(vec3(0.70, 0.07, 0.09), vec3(0.90, 0.20, 0.13), smoothstep(0.1, 0.8, t));
  red = mix(red, vec3(0.95, 0.62, 0.26), smoothstep(0.86, 1.0, t + 0.10 * streak) * 0.85);
  red *= 0.92 + 0.16 * streak;
  c = real(red) * light;
  c += 0.75 * smoothstep(0.90, 0.955, dot(n, normalize(sun + v)));
} else if (vKind.x < 1.5) c = real(vec3(0.40, 0.25, 0.13)) * light;
else {
  c = real(mix(vec3(0.33, 0.60, 0.20), vec3(0.50, 0.75, 0.27), vUv.y)) * light;
  float w = fwidth(vUv.x);
  c = mix(c, c * 1.5, smoothstep(0.08 + w, 0.08 - w, abs(vUv.x)));
  float rim = min(1.0 - abs(vUv.x), min(vUv.y * 3.0, (1.0 - vUv.y) * 2.2));
  line = smoothstep(0.09 + fwidth(rim), 0.09 - fwidth(rim), rim);
}`;
/** A red apple around the origin, with its stem up. */
export function appleOf(paint: Paint): Thing {
  const dots: Vector2[] = [];
  const n = 18;
  for (let i = 0; i <= n; i++) {
    // Broad shoulders, a hollow for the stem, and a narrower foot.
    const a = -Math.PI / 2 + (Math.PI * i) / n;
    const up = Math.sin(a);
    const out = Math.cos(a) ** 0.8 * (1 + 0.07 * up);
    dots.push(
      new Vector2(Math.max(0, out) * APPLE, (up * 0.88 - 0.3 * Math.max(0, up - 0.72) ** 0.9) * APPLE),
    );
  }
  const stem = new QuadraticBezierCurve3(
    new Vector3(0, APPLE * 0.6, 0),
    new Vector3(0, APPLE * 1.0, 0),
    new Vector3(APPLE * 0.22, APPLE * 1.38, 0),
  );
  const round = join([
    { shape: new LatheGeometry(dots, 26), kind: 0 },
    { shape: new TubeGeometry(stem, 5, 0.0026, 6), kind: 1 },
  ]);
  const leaf = join([
    {
      shape: leaflet(APPLE * 1.05, 0.3),
      at: new Matrix4()
        .makeTranslation(APPLE * 0.05, APPLE * 1.02, 0)
        .multiply(new Matrix4().makeRotationZ(1.05))
        .multiply(new Matrix4().makeRotationY(-0.5)),
      kind: 2,
    },
  ]);
  const body = painted(paint, apple);
  return new Thing().add(
    new Mesh(round, body),
    new Mesh(round, outline(paint, 0.0024)),
    new Mesh(leaf, body),
  );
}

/** A glass, in metres: how high it is, and how wide at its top. */
export const GLASS = { high: 0.15, round: 0.043 } as const;
const roundAt = (y: number) => GLASS.round * (0.8 + (0.2 * y) / GLASS.high);
/** The milk stands on the bottom of the glass, and never gets to its edge. */
const [LOW, TOP] = [0.014, 0.144];
const milk = /* glsl */ `
vec3 white = n.y > 0.7 ? vec3(1.0, 0.995, 0.97)
  : mix(vec3(0.90, 0.88, 0.90), vec3(1.0, 0.992, 0.965), smoothstep(-0.4, 0.5, d));
c = real(white) * mix(vec3(0.80, 0.82, 0.92), vec3(1.03, 1.0, 0.95), smoothstep(-0.35, 0.25, d));`;
const clear = /* glsl */ `
if (vKind.x > 0.5) c = mix(vec3(0.62, 0.74, 0.82), vec3(0.97, 1.0, 1.0), lit);
else {
  float e = 1.0 - abs(dot(n, v));
  c = mix(vec3(0.80, 0.90, 0.95), vec3(0.95, 0.99, 1.0), lit);
  a = 0.10 + 0.45 * pow(e, 3.0);
  // Two streaks of light, always to the left of whoever looks.
  vec3 q = normalize(vec3(v.x, 0.0, v.z));
  float x = dot(normalize(vec3(n.x, 0.0, n.z)), vec3(q.z, 0.0, -q.x));
  float t = vAt.y / ${GLASS.high.toFixed(3)};
  float k = smoothstep(0.055, 0.035, abs(x + 0.52)) * smoothstep(0.12, 0.2, t) * smoothstep(0.93, 0.85, t);
  k += 0.7 * smoothstep(0.022, 0.010, abs(x + 0.36)) * smoothstep(0.3, 0.36, t) * smoothstep(0.8, 0.74, t);
  if (gl_FrontFacing) { c = mix(c, vec3(1.0), k); a = max(a, k * 0.92); }
  float w = fwidth(e);
  line = smoothstep(0.90 - w, 0.90 + w, e);
  a = max(a, line);
}`;
const fallenThing = /* glsl */ `
uniform vec3 sun;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  at.xyz -= sun * (max(0.0, at.y - 0.018) / sun.y);
  at.y = 0.018;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;

/** A glass that fills with milk. It stands on the origin. */
export class Glass extends Thing {
  #milk: Mesh;
  #foam: Mesh;
  #full = 0;

  constructor(paint: Paint) {
    super();
    const white = painted(paint, milk);
    this.#milk = new Mesh(
      join([{ shape: new CylinderGeometry(1, 1, 1, 40, 1).translate(0, 0.5, 0), kind: 0 }]),
      white,
    );
    const r = rowOf(5);
    const inside = GLASS.round - 0.0055;
    const foam: Piece[] = [{ shape: new TorusGeometry(inside, 0.002, 5, 36).rotateX(Math.PI / 2), kind: 0 }];
    for (let i = 0; i < 9; i++) {
      const [a, q] = [r() * 6.28, inside * 0.86 * Math.sqrt(r())];
      const bubble = new SphereGeometry(0.0028 + r() * 0.003, 7, 5);
      foam.push({ shape: bubble.translate(Math.cos(a) * q, 0, Math.sin(a) * q), kind: 0 });
    }
    this.#foam = new Mesh(join(foam), white);
    const side = new LatheGeometry(
      [
        new Vector2(0, 0),
        ...Array.from(
          { length: 7 },
          (_, i) => new Vector2(roundAt((GLASS.high * i) / 6), (GLASS.high * i) / 6),
        ),
      ],
      40,
    );
    const shell = new Mesh(join([{ shape: side, kind: 0 }]), painted(paint, clear, true));
    shell.renderOrder = 6;
    const rims = join([
      { shape: ring(GLASS.round, 0.0024, GLASS.high), kind: 1 },
      { shape: ring(roundAt(0), 0.003, 0.006), kind: 1 },
    ]);
    const shadow = new Mesh(shell.geometry, fallen(paint, fallenThing));
    shadow.renderOrder = 2;
    this.add(
      this.#milk,
      this.#foam,
      shell,
      new Mesh(rims, painted(paint, clear)),
      new Mesh(rims, outline(paint, 0.0018)),
      shadow,
    );
    this.fill(0);
  }
  /** How high the milk stands in it, in metres. */
  get level() {
    return LOW + (TOP - LOW) * this.#full;
  }
  /** From 0, empty, to 1. */
  fill(full: number) {
    this.#full = full;
    this.#milk.visible = this.#foam.visible = full > 0.005;
    const round = roundAt(this.level) - 0.0045;
    this.#milk.position.y = LOW;
    this.#milk.scale.set(round, Math.max(0.0001, this.level - LOW), round);
    this.#foam.position.y = this.level;
    this.#foam.scale.set(round / (GLASS.round - 0.0045), 1, round / (GLASS.round - 0.0045));
  }
}
const ring = (round: number, thick: number, y: number) =>
  new TorusGeometry(round, thick, 6, 40).rotateX(Math.PI / 2).translate(0, y, 0);

/** Milk that runs down from her into the glass. */
export class Stream extends Thing {
  constructor(paint: Paint) {
    super();
    const g = join([{ shape: new CylinderGeometry(1, 1, 1, 10, 1).translate(0, -0.5, 0), kind: 0 }]);
    this.add(new Mesh(g, painted(paint, milk)), new Mesh(g, new ShaderMaterial({ ...outlineOf(paint) })));
    this.group.visible = false;
  }
  /** Runs from one height to another, and beats a little. */
  run(at: Vector3, high: number, low: number, time: number) {
    this.group.visible = high - low > 0.004;
    const wide = 0.0075 * (0.62 + 0.14 * Math.sin(time * 15));
    this.group.position.set(at.x, high, at.z);
    this.group.scale.set(wide, Math.max(0.0001, high - low), wide);
  }
  stop() {
    this.group.visible = false;
  }
}
/** The same line on a thing that is stretched: it is a share of how wide the thing is. */
const outlineOf = (paint: Paint) => ({
  side: BackSide,
  uniforms: { ink: { value: inkOf(paint) } },
  vertexShader:
    "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position * vec3(1.4, 1.0, 1.4), 1.0); }",
  fragmentShader: inkOnly,
});
