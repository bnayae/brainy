import * as T from "three";
import { GLASS, type LabSpot } from "./lab";

/** How long the way in is, in seconds, and how long one picture takes to become another one in the same place. */
const IN = 1.1;
const SAME = 0.6;
const glass = /* glsl */ `
varying vec2 vU;
uniform sampler2D was, now;
uniform vec2 goes;
uniform vec4 mark;
uniform float k, time, much, stays;
float soft(float d) { float w = fwidth(d); return smoothstep(w, -w, d); }
void main() {
  vec2 p = vU * 2. - 1.;
  float r = length(p), e = k * k * (3. - 2. * k);
  // One goes in where the next picture is: this one grows until only that is left, and there the next one opens.
  vec2 a = goes + (p - goes) / mix(1., 6., e * e * (1. - stays));
  vec2 b = (p - goes * (1. - e)) * mix(3.4, 1., e);
  float calm = 1. + .008 * sin(time * 1.3);
  vec3 c = texture2D(was, clamp(a * calm * .5 + .5, 0., 1.)).rgb;
  vec2 q = b * calm + .006 * vec2(sin(time * .9 + b.y * 3.), cos(time * .7 + b.x * 3.));
  c = stays > .5 ? mix(c, texture2D(now, clamp(p * calm * .5 + .5, 0., 1.)).rgb, e) : mix(c, texture2D(now, clamp(q * .5 + .5, 0., 1.)).rgb, smoothstep(0., .5, e) * smoothstep(1.02, .9 - .2 * (1. - e), length(b) * step(e, .999)));
  float there = smoothstep(mark.z * 1.9, mark.z * .6, distance(p, mark.xy));
  c *= 1. + mark.w * (there * .55 - .22);
  c *= 1. - .6 * smoothstep(.82, 1., r);
  float t = atan(p.y, p.x);
  c += .3 * soft(abs(r - .93) - .008) * (smoothstep(2., 2.1, t) * smoothstep(2.75, 2.65, t));
  gl_FragColor = vec4(c, soft(r - .995) * much);
}`;

/** Pictures on the round glass of the laboratory. One goes into them, or one becomes the next. */
export class RoundGlass {
  readonly mesh: T.Mesh<T.CircleGeometry, T.ShaderMaterial>;
  readonly #calm: boolean;
  readonly #u = {
    was: { value: null as T.Texture | null },
    now: { value: null as T.Texture | null },
    goes: { value: new T.Vector2() },
    mark: { value: new T.Vector4(0, 0, 0.17, 0) },
    k: { value: 1 },
    time: { value: 0 },
    much: { value: 0 },
    stays: { value: 0 },
  };
  #long = IN;

  constructor({ large }: LabSpot, calm: boolean) {
    this.#calm = calm;
    this.mesh = new T.Mesh(
      new T.CircleGeometry(GLASS.wide * large, 64),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: this.#u,
        vertexShader:
          "varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: glass,
      }),
    );
    this.mesh.position.set(0, GLASS.high * large, 0.325 * large);
    this.mesh.renderOrder = 7;
  }
  get empty() {
    return !this.#u.now.value;
  }
  /** One is on the way in, and sees nothing clearly. */
  get goes() {
    return this.#u.k.value < 0.9;
  }
  /** From 0 to 1, how far the last change is. */
  get way() {
    return this.#u.k.value;
  }
  /** The next picture. `into`: where in the old one it lies, from the middle and up. Null: in the same place. At once: no way at all. */
  show(map: T.Texture, into: readonly [x: number, y: number] | null, atOnce = false) {
    const u = this.#u;
    u.was.value = u.now.value ?? map;
    u.now.value = map;
    u.goes.value.set(...(into ?? [0, 0]));
    u.stays.value = into ? 0 : 1;
    this.#long = into ? IN : SAME;
    u.k.value = atOnce || this.#calm ? 1 : 0;
  }
  /** What is meant in the picture, from its middle and up, or null. */
  mark(at: readonly [x: number, y: number] | null, dt: number) {
    const { value } = this.#u.mark;
    if (at) [value.x, value.y] = at;
    value.w += ((at ? 1 : 0) - value.w) * (this.#calm ? 1 : 1 - Math.exp(-dt * 7));
  }
  step(dt: number, much: number) {
    const u = this.#u;
    u.k.value = Math.min(1, u.k.value + dt / this.#long);
    if (!this.#calm) u.time.value += dt;
    u.much.value = much;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
