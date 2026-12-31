import {
  Color,
  CustomBlending,
  Group,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";
import type { Point } from "../../street/scenery";
import type { Target } from "./power";
import { type Burst, Sparks } from "./sparks";

const CORNERS = 8;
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
  // Of the nearest edge: how far along it, and how far beside it.
  vec2 by = vec2(0.0);
  for (int i = 0; i < ${CORNERS}; i++) {
    if (i >= count) break;
    vec2 a = corners[i];
    vec2 b = i + 1 == count ? corners[0] : corners[i + 1];
    vec2 e = b - a, w = vAt - a;
    float done = clamp(drawn - float(i), 0.0, 1.0);
    if (done > 0.0) {
      vec2 g = e * done;
      float off = length(w - g * clamp(dot(w, g) / dot(g, g), 0.0, 1.0));
      if (off < line) {
        line = off;
        vec2 u = normalize(e);
        by = vec2(dot(w, u) + float(i) * 7.0, u.x * w.y - u.y * w.x);
      }
      head = a + g;
    }
    edge = min(edge, length(w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0)));
    // Inside or outside: how many edges are crossed on the way out.
    bvec3 c = bvec3(vAt.y >= a.y, vAt.y < b.y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) side = -side;
  }
  float px = fwidth(vAt.x);
  float w = max(wide, px * 1.1);
  float shake = still > 0.5 ? 0.0 : noise(by.x / (w * 4.0) + time * 14.0) - 0.5;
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
  float core = smoothstep(w * 0.6 + px, w * 0.25, d);
  float glow = exp(-d / (w * 1.5)) * 0.9 + exp(-d / (w * 4.5)) * 0.28;
  // Two thin threads that run around the line.
  float threads = 0.0;
  if (still < 0.5 && line < w * 5.0) {
    float one = (noise(by.x / (w * 7.0) - time * 9.0) + noise(by.x / (w * 2.3) - time * 17.0) * 0.5 - 0.75) * w * 6.0;
    float two = (noise(by.x / (w * 4.5) + time * 7.0 + 40.0) - 0.5) * w * 5.0;
    float thin = max(w * 0.2, px * 0.6);
    threads = max(exp(-abs(by.y - one) / thin), 0.7 * exp(-abs(by.y - two) / thin));
    // Not past the ends of the line.
    threads *= smoothstep(w, 0.0, line - abs(by.y));
  }
  // Gone before the end of the plate that it is painted on.
  glow *= smoothstep(16.0, 5.0, d / w);
  float open = 1.0 - closed;
  float tip = length(vAt - head);
  glow += open * step(0.001, drawn) * (exp(-tip / (w * 3.0)) * 1.3);
  core = max(core, open * step(0.001, drawn) * smoothstep(w * 2.0, w * 1.0, tip));
  float fill = inside * pane * (0.22 + 0.5 * exp(-edge / (w * 5.0)));
  float echo = ringMuch * exp(-pow((edge * side - ring) / (w * 2.2), 2.0));
  float a = clamp(glow * 0.75 + fill + echo * 0.7, 0.0, 1.0);
  vec3 c = color * (glow * 1.1 + fill * 1.2 + echo) + vec3(1.0, 0.94, 1.0) * max(core, threads * 0.6);
  gl_FragColor = vec4(c * much, max(a, max(core, threads * 0.6)) * much);
  gl_FragColor.rgb = sRGBTransferOETF(vec4(gl_FragColor.rgb, 1.0)).rgb;
}`;

/** One closed shape of light. It stands straight, like the wall behind it, so its angles are seen as they are. */
class Outline {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  constructor(inked: boolean, color: string) {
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
          inked: { value: inked ? 1 : 0 },
          still: { value: 0 },
          color: { value: new Color(color) },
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
    this.mesh.rotation.y = 0;
    this.mesh.visible = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

const LINE: Burst = { cone: 0.38, speed: [2, 12], life: [0.14, 0.42], wide: 0.011 };
const HIT: Burst = {
  along: new Vector3(0, 0.12, 0.15),
  speed: [4, 18],
  life: [0.28, 0.9],
  tail: [0.035, 0.09],
  wide: 0.032,
  drag: 2.8,
  fall: 5,
};

/** What a character sends instead of a ball: the shape of the very thing it is sent to, drawn in light. */
export class Light {
  readonly group = new Group();
  #shape: Outline;
  #trail: Outline[];
  #sparks: Sparks;
  /** How much of the shape was drawn a moment ago, and how long until the line throws sparks again. */
  #drawn = 0;
  #wait = 0;
  #asked: () => boolean;
  #after = 9;
  #time = 0;

  constructor(inked: boolean, color: string, calm: () => boolean) {
    this.#asked = calm;
    this.#shape = new Outline(inked, color);
    this.#trail = [0, 1].map(() => new Outline(inked, color));
    this.#sparks = new Sparks(inked, color);
    this.#sparks.mesh.renderOrder = 21;
    this.group.add(this.#shape.mesh, ...this.#trail.map((t) => t.mesh), this.#sparks.mesh);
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
  /** The sparks of the line while it is being drawn, `size` times the shape and with its base at `at`. */
  scatter(dt: number, points: readonly Point[], at: Vector3, size: number, drawn: number) {
    const before = this.#drawn > drawn ? 0 : this.#drawn;
    this.#drawn = drawn;
    if (this.#calm || drawn <= 0) return;
    const on = (share: number, out: Vector3) => Light.head(points, share, out).multiplyScalar(size).add(at);
    const n = points.length;
    if (drawn >= n) {
      // It closes: a few from every corner.
      if (before < n) for (const i of points.keys()) this.#corner(points, on(i, v), at, size, 5);
      return;
    }
    on(drawn, v);
    if (Math.floor(drawn) > Math.floor(before)) this.#corner(points, v, at, size, 7);
    this.#wait -= dt;
    if (this.#wait > 0) return;
    this.#wait = 0.012 + 0.075 * Math.random() ** 2;
    // Small uneven bunches, thrown back and to a side.
    on(Math.max(Math.floor(drawn), drawn - 0.05), w)
      .sub(v)
      .normalize();
    const side = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 1.3);
    w.set(w.x - w.y * side, w.y + w.x * side, 0).normalize();
    this.#sparks.emit(v, 1 + Math.floor(Math.random() ** 2 * 4.6), { ...LINE, along: w });
  }
  #corner(points: readonly Point[], from: Vector3, at: Vector3, size: number, many: number) {
    let [x, y] = [0, 0];
    for (const p of points) {
      x += p[0] / points.length;
      y += p[1] / points.length;
    }
    w.set(from.x - at.x - x * size, from.y - at.y - y * size, 0).normalize();
    this.#sparks.emit(from, many, { ...LINE, along: w, cone: 0.8 });
  }
  /** What it leaves behind while it flies. */
  follow(
    dt: number,
    points: readonly Point[],
    now: Vector3,
    steps: { at: Vector3; size: number; wide: number }[],
  ) {
    if (this.#calm) return;
    const last = steps[0];
    this.#wait -= dt;
    if (last && this.#wait <= 0) {
      this.#wait = 0.01 + 0.05 * Math.random();
      const p = points[Math.floor(Math.random() * points.length)] as Point;
      w.copy(last.at).sub(now).normalize();
      v.set(p[0], p[1], 0).multiplyScalar(last.size).add(now);
      this.#sparks.emit(v, 1, { ...LINE, along: w, wide: 0.014, tail: [0.04, 0.1] });
    }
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
  land({ points, at, turn = 0 }: Target) {
    this.#shape.put(points, at, 1, 0.075);
    this.#shape.mesh.rotation.y = turn;
    this.#shape.set("drawn", points.length);
    for (const t of this.#trail) t.mesh.visible = false;
    this.#after = 0;
    if (this.#calm) return;
    for (let k = 0; k < 46; k++) {
      Light.head(points, Math.random() * points.length, v);
      v.set(v.x * Math.cos(turn), v.y, -v.x * Math.sin(turn)).add(at);
      this.#sparks.emit(v, 1, HIT);
    }
  }
  hide() {
    if (this.#after > 1) this.#shape.mesh.visible = false;
    for (const t of this.#trail) t.mesh.visible = false;
  }

  /** How bright it is, from 0 to 1. */
  get bright() {
    return this.#shape.mesh.visible ? (this.#after < 1 ? 1 - this.#after : 1) : 0;
  }

  step(dt: number) {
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
    this.#sparks.step(dt);
  }
  dispose() {
    for (const t of [this.#shape, ...this.#trail]) t.dispose();
    this.#sparks.dispose();
  }
}
const [v, w] = [new Vector3(), new Vector3()];
