import {
  BackSide,
  type BufferGeometry,
  Color,
  DoubleSide,
  EqualStencilFunc,
  Group,
  IncrementStencilOp,
  Mesh,
  ShaderMaterial,
} from "three";
import type { Paint } from "../characters/paint";
import { SUN } from "../street/sun";

const vertex = /* glsl */ `
attribute vec4 paint;
varying vec4 vPaint;
varying vec3 vNormal, vWorld;
void main() {
  vPaint = paint;
  vNormal = mat3(modelMatrix) * normal;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
/** The light of the characters, with a hard shine for lacquer and bands of sky and ground for metal, as in the drawings. */
const fragment = /* glsl */ `
#include <common>
uniform vec3 sun, sunColor, shade, edge, light;
uniform float inked, bright;
varying vec4 vPaint;
varying vec3 vNormal, vWorld;
void main() {
  vec3 c = vPaint.rgb;
  float finish = floor(vPaint.a * 3.0 + 0.5);
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 to = normalize(cameraPosition - vWorld);
  float d = dot(n, sun);
  if (inked > 0.5) {
    float g = dot(c, vec3(0.3, 0.6, 0.1));
    float wash = smoothstep(0.006, 0.05, g) * 0.42 + smoothstep(0.05, 0.42, g) * 0.58;
    if (finish > 2.5) wash = 1.0;
    c = vec3(mix(0.05, 1.0, wash) * mix(0.62, 1.0, finish > 2.5 ? 1.0 : smoothstep(-0.16, -0.06, d)));
  } else if (finish > 2.5) {
    // A line of light: paint when it is off, its own colour when it is on, and nearly white at the top of the beat.
    c = mix(c * mix(shade, sunColor, 0.7) * 0.72, c * 1.12 + 0.35 * c * c * bright + 0.12 * bright, smoothstep(0.0, 0.4, bright));
  } else {
    float w = fwidth(d) + 0.03;
    float lit = smoothstep(-0.04 - w, -0.04 + w, d);
    vec3 r = reflect(-to, n);
    if (finish > 1.5) {
      // Metal shows the sky above, a dark line at the horizon and the warm ground below.
      float y = r.y + 0.12 * r.x;
      float b = fwidth(y) + 0.02;
      float sky = smoothstep(0.06 - b, 0.06 + b, y);
      float high = smoothstep(0.55 - b, 0.55 + b, y) * (1.0 - smoothstep(0.82 - b, 0.82 + b, y));
      float line = smoothstep(-0.2 - b, -0.2 + b, y) * (1.0 - sky);
      vec3 m = mix(c * vec3(0.62, 0.52, 0.5), c * vec3(0.95, 0.98, 1.06), sky);
      m = mix(m, c * 0.3, line);
      m = mix(m, c * 1.25 + 0.16, high);
      c = m * mix(mix(shade, vec3(1.0), 0.35), sunColor, lit);
    } else c *= mix(shade, sunColor, lit);
    if (finish > 0.5) {
      float s = dot(r, sun);
      float e = fwidth(s) + 0.01;
      float hot = finish > 1.5 ? 0.95 : 0.9;
      c = mix(c, vec3(1.0, 0.98, 0.95), smoothstep(hot - e, hot + e, s) * (finish > 1.5 ? 0.9 : 0.75));
    }
    if (finish > 0.5 && finish < 1.5) {
      // Two stripes of a window that slide over lacquer when it moves.
      float x = r.x * 0.8 + r.y * 0.6;
      float e = fwidth(x) + 0.004;
      float bands = smoothstep(0.2 - e, 0.2 + e, x) * (1.0 - smoothstep(0.27 - e, 0.27 + e, x));
      bands = max(bands, smoothstep(0.295 - e, 0.295 + e, x) * (1.0 - smoothstep(0.31 - e, 0.31 + e, x)));
      c += (c * 0.35 + 0.1) * bands * mix(0.35, 1.0, lit);
    }
    float rim = 1.0 - max(0.0, dot(n, to));
    c += edge * smoothstep(0.66, 0.76, rim) * smoothstep(0.0, 0.4, d) * (c + 0.05);
    c += light * (0.25 + 0.75 * max(0.0, n.y * 0.4 + n.z * 0.6)) * (c + 0.04);
  }
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
const line = /* glsl */ `
attribute vec3 way;
attribute vec4 paint;
uniform float wide;
void main() {
  vec4 view = viewMatrix * modelMatrix * vec4(position, 1.0);
  vec2 n = (viewMatrix * modelMatrix * vec4(way, 0.0)).xy;
  // Lights have no line around them.
  float w = paint.a > 0.9 ? 0.0 : wide;
  view.xy += n / max(0.2, length(n)) * w;
  view.z -= 0.004;
  gl_Position = projectionMatrix * view;
}`;
const fallen = /* glsl */ `
uniform vec3 sun;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  float ground = 0.018;
  world.xyz -= sun * (max(0.0, world.y - ground) / sun.y);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

/** How the instruments are painted: the light of the look, and lines of light that beat with the music. */
export class Lacquer {
  readonly #body: ShaderMaterial;
  readonly #line: ShaderMaterial;
  readonly #shadow: ShaderMaterial;
  readonly #light = { value: new Color(0, 0, 0) };
  readonly #bright = { value: 0.35 };

  constructor(paint: Paint) {
    this.#body = new ShaderMaterial({
      side: DoubleSide,
      uniforms: {
        sun: { value: SUN.clone().normalize() },
        sunColor: { value: new Color(paint.sun) },
        shade: { value: new Color(paint.shade) },
        edge: { value: new Color(paint.edge) },
        inked: { value: paint.inked ? 1 : 0 },
        light: this.#light,
        bright: this.#bright,
      },
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    this.#line = new ShaderMaterial({
      side: BackSide,
      uniforms: {
        wide: { value: paint.inked ? 0.009 : 0.0042 },
        ink: { value: new Color(paint.inked ? "#111111" : "#1d1420") },
      },
      vertexShader: line,
      fragmentShader:
        "uniform vec3 ink;\nvoid main() {\n  gl_FragColor = vec4(ink, 1.0);\n  #include <colorspace_fragment>\n}",
    });
    this.#shadow = new ShaderMaterial({
      uniforms: { sun: { value: SUN }, dark: { value: paint.shadow } },
      vertexShader: fallen,
      fragmentShader: "uniform float dark;\nvoid main() {\n  gl_FragColor = vec4(0.04, 0.05, 0.1, dark);\n}",
      transparent: true,
      depthWrite: false,
      stencilWrite: true,
      stencilFunc: EqualStencilFunc,
      stencilRef: 0,
      stencilZPass: IncrementStencilOp,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  }
  /** How strong the lines of light are, from 0 to 1. */
  set bright(much: number) {
    this.#bright.value = much;
  }
  /** The light of the show that falls on the instruments. */
  light(color: Color, much: number) {
    this.#light.value.copy(color).multiplyScalar(much);
  }
  /** One part, with its line and its shadow. A small part may go without them. */
  mesh(geometry: BufferGeometry, { lined = true, shadow = true } = {}): Group {
    const g = new Group();
    g.add(new Mesh(geometry, this.#body));
    if (lined) g.add(new Mesh(geometry, this.#line));
    if (shadow) {
      const s = new Mesh(geometry, this.#shadow);
      s.renderOrder = 2;
      s.frustumCulled = false;
      g.add(s);
    }
    return g;
  }
  dispose() {
    for (const m of [this.#body, this.#line, this.#shadow]) m.dispose();
  }
}
