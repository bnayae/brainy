import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  Group,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";
import type { Point } from "../scenery";
import type { Paint } from "./paint";

const CORNERS = 8;
const SPARKS = 90;
const over = {
  transparent: true,
  depthWrite: false,
  depthTest: false,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
} as const;

const vertex = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0.0, 1.0);
}`;
const fragment = /* glsl */ `
#include <common>
uniform vec2 corners[${CORNERS}];
uniform int count;
uniform float drawn, wide, much, pane, ring, ringMuch, time, inked, still;
uniform vec3 color;
varying vec2 vAt;
float noise(float x) {
  float i = floor(x), f = fract(x);
  return mix(fract(sin(i * 91.7) * 4375.5), fract(sin((i + 1.0) * 91.7) * 4375.5), f * f * (3.0 - 2.0 * f));
}
void main() {
  float line = 1e3, edge = 1e3, side = 1.0;
  vec2 head = corners[0];
  for (int i = 0; i < ${CORNERS}; i++) {
    if (i >= count) break;
    vec2 a = corners[i];
    vec2 b = i + 1 == count ? corners[0] : corners[i + 1];
    vec2 e = b - a, w = vAt - a;
    float done = clamp(drawn - float(i), 0.0, 1.0);
    if (done > 0.0) {
      vec2 g = e * done;
      line = min(line, length(w - g * clamp(dot(w, g) / dot(g, g), 0.0, 1.0)));
      head = a + g;
    }
    edge = min(edge, length(w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0)));
    // Inside or outside: how many edges are crossed on the way out.
    bvec3 c = bvec3(vAt.y >= a.y, vAt.y < b.y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) side = -side;
  }
  float turn = atan(vAt.y, vAt.x);
  float shake = still > 0.5 ? 0.0 : noise(turn * 9.0 + time * 14.0) - 0.5;
  float px = fwidth(vAt.x);
  float w = max(wide, px * 1.1);
  float closed = step(float(count) - 0.001, drawn);
  float inside = closed * step(side, 0.0);
  if (inked > 0.5) {
    // Ink: a brush line on a white edge, so it shows over the drawing.
    float ink = smoothstep(w * 1.15 + px, w * 1.15 - px, line + shake * w * 0.5);
    float paper = smoothstep(w * 2.6 + px, w * 2.6 - px, line);
    float hatch = inside * pane * smoothstep(0.42, 0.3, abs(fract((vAt.x + vAt.y) / (w * 7.0)) - 0.5) * 2.0);
    float echo = ringMuch * smoothstep(w * 0.8 + px, w * 0.8 - px, abs(edge * side - ring));
    float black = max(max(ink, hatch), echo);
    float a = max(paper, black) * much;
    gl_FragColor = vec4(vec3((1.0 - black) * paper * much), a);
    return;
  }
  // Light: a white core, a glow around it, and a thin pane of light once it is closed.
  float d = line + shake * w * 0.7;
  float core = smoothstep(w * 0.75 + px, w * 0.35, d);
  float glow = exp(-d / (w * 1.9)) * 0.85 + exp(-d / (w * 6.0)) * 0.35;
  // Gone before the end of the plate that it is painted on.
  glow *= smoothstep(16.0, 5.0, d / w);
  float open = 1.0 - closed;
  float tip = length(vAt - head);
  glow += open * step(0.001, drawn) * (exp(-tip / (w * 3.0)) * 1.3);
  core = max(core, open * step(0.001, drawn) * smoothstep(w * 2.0, w * 1.0, tip));
  float fill = inside * pane * (0.22 + 0.5 * exp(-edge / (w * 5.0)));
  float echo = ringMuch * exp(-pow((edge * side - ring) / (w * 2.2), 2.0));
  float a = clamp(glow * 0.75 + fill + echo * 0.7, 0.0, 1.0);
  vec3 c = color * (glow * 1.1 + fill * 1.2 + echo) + vec3(1.0, 0.94, 1.0) * core;
  gl_FragColor = vec4(c * much, max(a, core) * much);
  gl_FragColor.rgb = sRGBTransferOETF(vec4(gl_FragColor.rgb, 1.0)).rgb;
}`;

/** One closed shape of light. It stands straight, like the wall behind it, so its angles are seen as they are. */
class Outline {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  constructor(paint: Paint) {
    this.mesh = new Mesh(
      new PlaneGeometry(1, 1),
      new ShaderMaterial({
        ...over,
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
          corners: { value: Array.from({ length: CORNERS }, () => new Vector2()) },
          count: { value: 3 },
          drawn: { value: 0 },
          wide: { value: 0.03 },
          much: { value: 1 },
          pane: { value: 0 },
          ring: { value: 0 },
          ringMuch: { value: 0 },
          time: { value: 0 },
          inked: { value: paint.inked ? 1 : 0 },
          still: { value: 0 },
          color: { value: new Color(paint.energy) },
        },
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
    this.mesh.visible = false;
  }
  set(name: string, value: number) {
    (this.mesh.material.uniforms[name] as { value: number }).value = value;
  }
  /** Puts the shape up. The points are around `at`, in metres. */
  put(points: readonly Point[], at: Vector3, size: number, wide: number) {
    const { uniforms } = this.mesh.material;
    const to = (uniforms.corners as { value: Vector2[] }).value;
    points.forEach((p, i) => {
      to[i]?.set(p[0] * size, p[1] * size);
    });
    this.set("count", points.length);
    this.set("wide", wide);
    const room = Math.max(wide * 17, 1.05);
    const xs = points.map((p) => p[0] * size);
    const ys = points.map((p) => p[1] * size);
    const [x0, x1] = [Math.min(...xs) - room, Math.max(...xs) + room];
    const [y0, y1] = [Math.min(...ys) - room, Math.max(...ys) + room];
    const p = this.mesh.geometry.getAttribute("position");
    p.setXY(0, x0, y1);
    p.setXY(1, x1, y1);
    p.setXY(2, x0, y0);
    p.setXY(3, x1, y0);
    p.needsUpdate = true;
    this.mesh.position.copy(at);
    this.mesh.visible = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Where the energy lands: the corners of a thing around the middle of its base, and where that stands. */
export interface Target {
  points: readonly Point[];
  at: Vector3;
}

interface Spark {
  at: Vector3;
  v: Vector3;
  left: number;
  all: number;
}

/** What a character sends instead of a ball: the shape of the very thing it is sent to, drawn in light. */
export class Energy {
  readonly group = new Group();
  #shape: Outline;
  #trail: Outline[];
  #sparks: Points<BufferGeometry, ShaderMaterial>;
  #bits: Spark[] = Array.from({ length: SPARKS }, () => ({
    at: new Vector3(),
    v: new Vector3(),
    left: 0,
    all: 1,
  }));
  #next = 0;
  #asked: () => boolean;
  #after = 9;
  #time = 0;

  constructor(paint: Paint, calm: () => boolean) {
    this.#asked = calm;
    this.#shape = new Outline(paint);
    this.#trail = [0, 1].map(() => new Outline(paint));
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(SPARKS * 3), 3));
    g.setAttribute("left", new BufferAttribute(new Float32Array(SPARKS), 1));
    this.#sparks = new Points(
      g,
      new ShaderMaterial({
        ...over,
        uniforms: {
          color: { value: new Color(paint.inked ? "#000000" : paint.energy) },
          inked: { value: paint.inked ? 1 : 0 },
          size: { value: 60 },
        },
        vertexShader: /* glsl */ `
attribute float left;
uniform float size;
varying float vLeft;
void main() {
  vLeft = left;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = left > 0.0 ? max(2.0, size * (0.4 + left) / gl_Position.w) : 0.0;
}`,
        fragmentShader: /* glsl */ `
#include <common>
uniform vec3 color;
uniform float inked;
varying float vLeft;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = (inked > 0.5 ? step(r, 0.6) : exp(-r * r * 4.0)) * min(1.0, vLeft * 2.0);
  vec3 c = mix(color, vec3(1.0), (1.0 - inked) * smoothstep(0.5, 0.0, r));
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c, 1.0)).rgb * a, a * mix(0.6, 1.0, inked));
}`,
      }),
    );
    this.#sparks.frustumCulled = false;
    this.#sparks.renderOrder = 21;
    this.group.add(this.#shape.mesh, ...this.#trail.map((t) => t.mesh), this.#sparks);
  }

  /** Less motion was asked for: no sparks, no flash and no shaking. */
  get #calm() {
    return this.#asked();
  }

  /** The point where the line has come to: `drawn` counts edges, from 0 to all of them. */
  static head(points: readonly Point[], drawn: number, out: Vector3): Vector3 {
    const i = Math.min(points.length - 1, Math.floor(drawn));
    const a = points[i] as Point;
    const b = points[(i + 1) % points.length] as Point;
    const t = Math.min(1, drawn - i);
    return out.set(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0);
  }

  /** Draws a shape, up to `drawn` edges of it. */
  draw(points: readonly Point[], at: Vector3, size: number, wide: number, drawn: number, pane = 0) {
    this.#after = 9;
    this.#shape.put(points, at, size, wide);
    this.#shape.set("much", 1);
    this.#shape.set("ringMuch", 0);
    this.#shape.set("drawn", drawn);
    this.#shape.set("pane", pane);
    for (const t of this.#trail) t.mesh.visible = false;
  }
  /** What it leaves behind while it flies. */
  follow(points: readonly Point[], steps: { at: Vector3; size: number; wide: number }[]) {
    if (this.#calm) return;
    this.#trail.forEach((t, i) => {
      const s = steps[i];
      t.mesh.visible = !!s;
      if (!s) return;
      t.put(points, s.at, s.size, s.wide);
      t.set("drawn", points.length);
      t.set("much", 0.4 - i * 0.18);
    });
  }
  /** The shape lies on the thing it was made for, shines, and goes out. */
  land({ points, at }: Target) {
    this.#shape.put(points, at, 1, 0.075);
    this.#shape.set("drawn", points.length);
    for (const t of this.#trail) t.mesh.visible = false;
    this.#after = 0;
    if (this.#calm) return;
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length] as Point;
      for (let k = 0; k < 16; k++) {
        const t = Math.random();
        this.spark(v.set(at.x + a[0] + (b[0] - a[0]) * t, at.y + a[1] + (b[1] - a[1]) * t, at.z), 2.2);
      }
    });
  }
  spark(at: Vector3, quick: number) {
    if (this.#calm) return;
    const b = this.#bits[this.#next++ % SPARKS] as Spark;
    b.at.copy(at);
    b.v.set(Math.random() * 2 - 1, Math.random() * 1.6 - 0.4, Math.random() * 0.8).multiplyScalar(quick);
    b.all = 0.3 + Math.random() * 0.5;
    b.left = b.all;
  }
  hide() {
    if (this.#after > 1) this.#shape.mesh.visible = false;
    for (const t of this.#trail) t.mesh.visible = false;
  }

  /** How bright it is, for the light on the character. */
  get power() {
    return this.#shape.mesh.visible ? (this.#after < 1 ? 1 - this.#after : 1) : 0;
  }

  step(dt: number, pixels: number) {
    this.#time += dt;
    for (const t of [this.#shape, ...this.#trail]) {
      t.set("time", this.#time);
      t.set("still", this.#calm ? 1 : 0);
    }
    if (this.#after < 1) {
      this.#after += dt / (this.#calm ? 0.9 : 0.7);
      const k = Math.min(1, this.#after);
      this.#shape.set("much", 1 - k * k);
      this.#shape.set("pane", this.#calm ? 0.6 : 2.2 * (1 - k) ** 2);
      this.#shape.set("ring", this.#calm ? 0 : 0.95 * (1 - (1 - k) ** 2));
      this.#shape.set("ringMuch", this.#calm ? 0 : (1 - k) ** 1.5);
      if (k === 1) this.#shape.mesh.visible = false;
    }
    const g = this.#sparks.geometry;
    const p = g.getAttribute("position");
    const left = g.getAttribute("left");
    let any = false;
    this.#bits.forEach((b, i) => {
      if (b.left > 0) {
        any = true;
        b.left -= dt;
        b.v.y -= 4.5 * dt;
        b.at.addScaledVector(b.v, dt);
        p.setXYZ(i, b.at.x, b.at.y, b.at.z);
      }
      left.setX(i, Math.max(0, b.left / b.all));
    });
    this.#sparks.visible = any;
    (this.#sparks.material.uniforms.size as { value: number }).value = pixels;
    p.needsUpdate = true;
    left.needsUpdate = true;
  }
  dispose() {
    for (const t of [this.#shape, ...this.#trail]) t.dispose();
    this.#sparks.geometry.dispose();
    this.#sparks.material.dispose();
  }
}
const v = new Vector3();
