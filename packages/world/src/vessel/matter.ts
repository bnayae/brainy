import { AdditiveBlending, BackSide, Color, DoubleSide, ShaderMaterial, type Texture, Vector3 } from "three";
import { keenOf } from "../street/keen";

/** What all of it shares, so that one change lights everything. Distances are in metres. */
export const air = () => ({
  /** The light that one carries, and the way forward. */
  uLamp: { value: new Vector3() },
  uAhead: { value: new Vector3(0, 0, -1) },
  /** What everything fades into far ahead, and how far that is. */
  uFar: { value: new Color("#ffb070").multiplyScalar(1.15) },
  uReach: { value: 30 },
  /** The gap in the wall: where it is, along the vessel, to its side, and how open it is. */
  uHole: { value: new Vector3(0, -999, 0) },
  uAlong: { value: new Vector3(0, 0, 1) },
  uSide: { value: new Vector3(0, 1, 0) },
  uOpen: { value: 0 },
  /** How near the place is: the wall around the gap glows. */
  uWarm: { value: 0 },
  /** While the blood carries one round again, all of it is in a red mist. */
  uVeil: { value: 0 },
  uBeat: { value: 0 },
  uTime: { value: 0 },
});
export type Air = ReturnType<typeof air>;

const shared = /* glsl */ `
uniform vec3 uLamp, uAhead, uFar, uHole, uAlong, uSide;
uniform float uVeil, uReach, uOpen, uWarm, uBeat, uTime;
varying vec3 vAt;
varying vec3 vOut;
/** Far away it is dark, unless light comes from there. */
vec3 fade(vec3 c, float far, float light) {
  float k = 1. - exp(-pow(far / uReach, 1.7));
  c = mix(c, mix(vec3(.085, .012, .035), uFar, light * light * .85), k);
  return mix(c, vec3(.30, .030, .055), uVeil * min(1., .55 + far * .09));
}
/** Less than 1 is inside the gap. */
float gap(vec3 at) {
  vec3 q = at - uHole;
  float a = dot(q, uAlong), b = dot(q, uSide), c = length(q - a * uAlong - b * uSide);
  return c > 2.2 ? 9. : length(vec2(a / (.60 + .50 * uOpen), b / (.05 + .85 * uOpen)));
}
`;
const end = "\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n";

/** The wall of a vessel: painted cells, lit by whoever swims there and by the light ahead. */
export function wallMatter(
  map: Texture,
  a: Air,
  o: {
    turns?: { from: number; times: number };
    /** Only the vessel one leaves by has a gap, and the light round it. */
    gap?: boolean;
    /** For a weak phone: without what shines and without the light along the edges. */
    easy?: boolean;
  } = {},
) {
  const { turns } = o;
  return new ShaderMaterial({
    // Where fewer cells go round than in the vessel before, one picture turns into the other.
    defines: { ...(turns && { TURNS: 1 }), ...(o.gap && { GAP: 1 }), ...(o.easy && { EASY: 1 }) },
    uniforms: {
      map: { value: map },
      uTurns: { value: [turns?.from ?? 0, turns?.times ?? 1] },
      ...a,
    },
    side: DoubleSide,
    vertexShader: `${shared}
attribute float own, shade, light;
varying vec2 vUv;
varying float vOwn, vShade, vLight;
void main() {
  vUv = uv; vOwn = own; vShade = shade; vLight = light; vOut = normal;
  vec3 p = position - normal * .05 * uBeat * step(.9, own);
  vAt = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`,
    fragmentShader: `${shared}
uniform sampler2D map; uniform vec2 uTurns;
varying vec2 vUv;
varying float vOwn, vShade, vLight;
${keenOf(String(!!o.easy), 4)}
void main() {
  if (vOwn < -.015) discard;
#ifdef GAP
  float hole = gap(vAt);
  if (hole < 1.) discard;
#endif
  vec3 t = keen(map, vUv).rgb;
#ifdef TURNS
  t = mix(keen(map, vec2(vUv.x * uTurns.y, vUv.y)).rgb, t, smoothstep(.05, .5, vUv.y - uTurns.x));
#endif
  vec3 n = normalize(vOut), v = cameraPosition - vAt;
  float far = length(v); v /= far;
  vec3 l = uLamp - vAt;
  float dl = length(l); l /= dl;
  float h = dot(t, vec3(.4, .5, .1));
  float lamp = (max(dot(n, l), 0.) * .75 + .25) / (1. + dl * dl * .055);
  float top = .5 + .5 * n.y;
#ifndef EASY
  float wet = pow(max(dot(n, normalize(l + v)), 0.), 110.) / (1. + dl * .25);
  float edge = pow(1. - max(dot(n, v), 0.), 3.);
#endif
  // What is painted light gets lighter, and what is dark gets deeper and a little violet.
  t = mix(t * vec3(.66, .40, .58), t * vec3(1.16, 1.04, .98), smoothstep(.10, .34, h));
  // Near one it is dusky, and the light comes from where the way leads.
  float on = smoothstep(2., 24., dot(vAt - cameraPosition, uAhead));
  vec3 c = t * (mix(vec3(.52, .20, .30), vec3(.34, .12, .30), top) * (.62 + .30 * on) + vec3(1.25, .98, .84) * lamp + vec3(3.5, 1.62, .78) * vLight * on * on * (1. - .86 * pow(max(dot(n, v), 0.), .8)));
  c *= mix(vec3(1.), vec3(1.22, 1.16, 1.16), vShade);
#ifdef EASY
  c += t * vec3(1.1, .42, .28) * (.03 + .16 * on);
#else
  c += vec3(1., .80, .66) * wet * .22 * (.3 + h) + t * vec3(1.1, .42, .28) * edge * (.15 + .9 * on);
#endif
#ifdef GAP
  float q = length(vAt - uHole);
  c += uWarm * (t * .8 + .05) * vec3(1.5, .80, .26) * exp(-q * q * .16) * (.85 + .15 * sin(uTime * 4.));
  c += uWarm * vec3(1., .55, .15) * smoothstep(1.35, 1., hole) * .7;
#endif
  c = fade(c, far, vLight);
  gl_FragColor = vec4(c, 1.);${end}}`,
  });
}

/** The place behind the wall: fibres and cells, lit by the ones who shouldn't be there. */
export function denMatter(map: Texture, a: Air, glow: { value: Vector3 }) {
  return new ShaderMaterial({
    uniforms: { map: { value: map }, uGlow: glow, ...a },
    side: BackSide,
    vertexShader: `${shared}
varying vec2 vUv;
void main() { vUv = uv; vOut = -normal; vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `${shared}
uniform sampler2D map; uniform vec3 uGlow;
varying vec2 vUv;
void main() {
  if (gap(vAt) < 1.05) discard;
  vec3 t = texture2D(map, vUv).rgb, n = normalize(vOut), l = uGlow - vAt;
  float h = dot(t, vec3(.4, .5, .1));
  n = normalize(n - (dFdx(h) * dFdx(vAt) + dFdy(h) * dFdy(vAt)) / max(dot(dFdx(vAt), dFdx(vAt)) + dot(dFdy(vAt), dFdy(vAt)), 1e-7) * .12);
  float d = length(l); l /= d;
  vec3 k = uLamp - vAt; float dk = length(k);
  float fire = (max(dot(n, l), 0.) * .85 + .15) / (1. + d * d * .085);
  float mine = (max(dot(n, k / dk), 0.) * .7 + .3) / (1. + dk * dk * .09);
  // What is deep between the fibres stays dark, and only what is near the gang is warm.
  t = mix(t * t * vec3(1.1, .9, 1.3), t, .45);
  vec3 c = t * (vec3(.10, .05, .16) + .07 * n.y + vec3(2.5, 1.25, .42) * fire * (.94 + .06 * sin(uTime * 9.)) + vec3(.25, .55, .95) * mine * .6);
  gl_FragColor = vec4(c, 1.);${end}}`,
  });
}

/** Everyone who moves here: painted with its own shadows, and lit by the place it is in. */
export function bodyMatter(a: Air, o: { map?: Texture; color?: string }) {
  return new ShaderMaterial({
    defines: o.map ? { PICTURE: 1 } : {},
    uniforms: {
      map: { value: o.map ?? null },
      uColor: { value: new Color(o.color ?? "#ffffff") },
      /** How far each arm is stretched, in radians. */
      uArms: { value: new Vector3() },
      uGlow: { value: 1 },
      uMist: { value: 1 },
      ...a,
    },
    vertexShader: `${shared}
#ifdef PICTURE
attribute vec2 kind;
varying vec2 vUv;
varying float vGlow;
#endif
uniform vec3 uArms;
attribute float lit;
varying float vLit;
void main() {
  vLit = lit;
  vec3 p = position, n = normal;
#ifdef PICTURE
  vUv = uv; vGlow = kind.x;
  float w = kind.y > .5 && kind.y < 1.5 ? uArms.x : kind.y > 1.5 && kind.y < 2.5 ? uArms.y : 0.;
  float c = cos(w), s = sin(w); mat2 m = mat2(c, s, -s, c);
  p.yz = m * p.yz; n.yz = m * n.yz;
#endif
  mat4 at = modelMatrix;
#ifdef USE_INSTANCING
  at = at * instanceMatrix;
#endif
  vec4 q = at * vec4(p, 1.);
  vAt = q.xyz;
  // Whoever is squeezed is narrower on one side, so the normal is turned the other way round.
  mat3 r = mat3(at); vec3 k = vec3(dot(r[0], r[0]), dot(r[1], r[1]), dot(r[2], r[2]));
  vOut = r * (n / k);
  gl_Position = projectionMatrix * viewMatrix * q;
}`,
    fragmentShader: `${shared}
uniform sampler2D map; uniform vec3 uColor; uniform float uGlow, uMist;
varying float vLit;
#ifdef PICTURE
varying vec2 vUv;
varying float vGlow;
#endif
void main() {
  vec3 n = normalize(vOut), v = cameraPosition - vAt;
  float far = length(v); v /= far;
#ifdef PICTURE
  vec3 t = texture2D(map, vUv).rgb; float glow = smoothstep(.4, .6, vGlow);
#else
  vec3 t = uColor; float glow = 0.;
#endif
  vec3 key = normalize(v * .55 + vec3(-.35, .85, .1));
  float d = dot(n, key);
  float edge = pow(1. - max(dot(n, v), 0.), 2.6);
  float front = max(dot(n, uAhead), 0.);
  vec3 c = t * (mix(vec3(.34, .20, .36), vec3(.60, .52, .56), .5 + .5 * n.y) + vec3(1.25, 1.14, 1.04) * smoothstep(-.25, 1., d));
  c += (t * .55 + .12) * vec3(1.25, .78, .58) * (edge * .95 + front * .25);
  c += vec3(1., .96, .9) * pow(max(dot(reflect(-v, n), key), 0.), 30.) * .34;
  c = mix(c, t * 1.9 * uGlow, glow);
  gl_FragColor = vec4(mix(c, fade(c, far, vLit), uMist), 1.);${end}}`,
  });
}

/** The jets, the signals and the halos: light only. */
export function lightMatter(color: string, a: Air) {
  return new ShaderMaterial({
    uniforms: { uColor: { value: new Color(color) }, uPower: { value: 1 }, ...a },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: `${shared}
varying vec2 vUv;
uniform float uPower;
void main() {
  vUv = uv; vec3 p = position;
  p.z *= (.45 + .5 * uPower) * (1. + .10 * sin(uTime * 31. + p.x * 40.) + .06 * sin(uTime * 53.));
  vec4 q = modelMatrix * vec4(p, 1.); vAt = q.xyz; vOut = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * q;
}`,
    fragmentShader: `${shared}
uniform vec3 uColor; uniform float uPower; varying vec2 vUv;
void main() {
  float core = .30 + .70 * abs(dot(normalize(vOut), normalize(cameraPosition - vAt)));
  float k = pow(1. - vUv.y, 1.4) * core;
  gl_FragColor = vec4((uColor * .95 + k * k * .22) * k * (.55 + .3 * uPower), 1.);${end}}`,
  });
}
