import { keenOf } from "../keen";

/** What packages/world/model/area.mjs writes about a painted area, beside its shapes. All in metres. */
export interface Area {
  /** The paintings that the shapes wear. Each one is one mesh. */
  sheets: string[];
  floor: Floor;
  mood: Mood;
  /** Trees that were cut out of a painting and always face us: which one, x, z, how high, and what it stands on. */
  cards: [name: string, x: number, z: number, high: number, y?: number][];
  /** Where each of them is in the painting: left, bottom, right, top, and how wide it is for its height. */
  boxes: Record<string, RGB4>;
  /** Glass towers far behind: x, z, width, height, and how far they turn on the way up. */
  towers: [x: number, z: number, wide: number, high: number, twist?: number][];
}
type RGB4 = [number, number, number, number, number];
export type RGB = [number, number, number];
type XY = [number, number];

export interface Mood {
  mist: RGB;
  /** What the dark side of a painting is multiplied by, and all of it. */
  dark: RGB;
  shade: RGB;
  /** The sky straight above. */
  top: RGB;
  leaf: RGB;
  /** How many degrees up the painting of the sky reaches. */
  tall: number;
  sun: {
    /** Towards the sun. */
    dir: RGB;
    /** The part of the ground that gets shadows: its middle, and how far from there. */
    middle: RGB;
    wide: number;
    colour: RGB;
    shade: RGB;
  };
}
/** Six-sided stones, square slabs one step higher at the back, and between them shapes that are painted on the ground. */
export interface Floor {
  /** The painting that holds all three, in metres. */
  size: XY;
  /** Where the step is, and how high. */
  edge: number;
  rise: number;
  /** How big a stone is, and the middle of each painted one in the painting. */
  hex: number;
  stones: XY[];
  slabs: { at: XY; count: XY };
  paint: { at: XY };
  /** From where to where shapes are painted, and the shapes with their colours. */
  court: XY;
  fields: [corners: XY[], colour: RGB][];
  /** White lines that go around: x, z and radius. */
  rings: [x: number, z: number, radius: number, colour: RGB | null][];
}

const num = (v: number) => (Number.isInteger(v) ? `${v}.` : `${v}`);
const vec = (a: readonly number[]) => `vec${a.length}(${a.map(num).join(",")})`;
export const towards = (a: RGB): RGB => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** What every painted thing goes through: its own light and dark, the sun of the area with its shadows, and the mist. */
export const air = ({ dark, shade, mist, sun }: Mood) => /* glsl */ `
precision highp float;
varying vec3 vAt;
varying vec2 vMap;
varying float vShade;
uniform sampler2D map;
#if SHADOWS > 0
uniform highp sampler2DShadow depths;
uniform mat4 sunsEye;
uniform float fine;
// Four looks around the place, and the chip mixes four dots of the map in each: a soft edge.
float open(vec3 q) {
  #define AT(a, b) texture(depths, vec3(q.xy + vec2(a, b) / fine, q.z))
  return (AT(-0.4, -1.2) + AT(1.2, -0.4) + AT(0.4, 1.2) + AT(-1.2, 0.4)) / 4.0;
}
#endif
vec3 grade(vec3 c, float s) {
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  float warm = smoothstep(0.10, 0.34, c.r - c.b) * smoothstep(0.42, 0.72, l);
  return mix(pow(c, vec3(1.16)) * ${vec(shade)} * mix(${vec(dark)}, vec3(1.0), s), c, warm);
}
vec3 sunny(vec3 c, vec3 n) {
  float k = dot(n, ${vec(towards(sun.dir))}), lit = step(0.0, k);
#if SHADOWS > 0
  if (k > 0.0) {
    vec3 q = (sunsEye * vec4(vAt + n * 0.09, 1.0)).xyz;
    if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
      lit = open(q - vec3(0.0, 0.0, 0.0009));
    }
  }
#endif
  return c * mix(${vec(sun.shade)}, ${vec(sun.colour)}, lit * smoothstep(0.03, 0.20, k));
}
vec3 mist(vec3 c) {
  return mix(c, ${vec(mist)}, (1.0 - exp(-max(0.0, distance(vAt, cameraPosition) - 16.0) * 0.0075)) * 0.8);
}
vec3 facing() {
  return normalize(cross(dFdx(vAt), dFdy(vAt)));
}
${keenOf()}`;

export const standing = /* glsl */ `
attribute float shade;
varying vec3 vAt;
varying vec2 vMap;
varying float vShade;
void main() {
  vMap = uv;
  vShade = shade;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vAt = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const covered = (mood: Mood) => /* glsl */ `${air(mood)}
void main() {
  gl_FragColor = vec4(mist(sunny(grade(keen(map, vMap).rgb, vShade), facing())), 1.0);
}`;

/** Trees: a picture that stands on one line and turns to whoever looks. \`from\` is the camera, or the sun for their shadow. */
export const turning = /* glsl */ `
attribute vec2 corner;
uniform vec3 from;
uniform float time;
varying vec3 vAt;
varying vec2 vMap;
varying float vShade;
void main() {
  vMap = uv;
  vShade = 1.0;
  vec2 d = normalize(from.xz - position.xz + vec2(1e-4));
  // The top moves a little in the wind, each tree in its own time.
  float x = corner.x + sin(time * 0.9 + position.x * 1.7) * 0.0022 * corner.y * corner.y;
  vAt = position + vec3(d.y * x, corner.y, -d.x * x);
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
}`;
export const leafy = (mood: Mood) => /* glsl */ `${air(mood)}
void main() {
  vec4 t = texture2D(map, vMap);
  if (t.a < 0.5) discard;
  if (t.g > t.r * 0.98) t.rgb *= ${vec(mood.leaf)};
  gl_FragColor = vec4(mist(sunny(grade(t.rgb, 1.0), facing())), 1.0);
}`;

export const dome = {
  vertex: /* glsl */ `
varying vec3 vWay;
void main() {
  vWay = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  // The painting goes twice around, once as in a mirror. Where the two meet other clouds are laid over it.
  fragment: ({ top, tall }: Mood) => /* glsl */ `
varying vec3 vWay;
uniform sampler2D map;
float there(float a) { return abs(mod(a, 2.0) - 1.0); }
void main() {
  vec3 n = normalize(vWay);
  float a = atan(n.x, -n.z) / 3.14159265 + 0.5, m = there(a + 1.0);
  float v = (asin(n.y) * 57.29578 + 5.0) / ${num(tall)}, y = clamp(v, 0.004, 0.996), s = min(m, 1.0 - m);
  vec3 c = textureLod(map, vec2(m, y), 0.0).rgb;
  c = mix(c, textureLod(map, vec2(there(a + 1.37), y), 0.0).rgb, (1.0 - smoothstep(0.05, 0.27, s)) * smoothstep(0.24, 0.42, v));
  c = mix(c, ${vec(top)}, smoothstep(0.86, 1.05, v));
  gl_FragColor = vec4(pow(c, vec3(1.12)) * vec3(0.96, 0.96, 1.05), 1.0);
}`,
};

const noise = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.0); }
float clouds(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}`;

/**
 * The ground. One painting holds its three kinds, and they are laid here: every six-sided stone is one of the painted
 * stones, so no two places repeat and no seam is seen, and the edges of the painted shapes stay sharp from any distance.
 */
export const ground = (f: Floor, mood: Mood) => {
  const [w, h] = f.size;
  const at = ([x, y]: XY) => vec([0.5 + x / w, 0.5 + y / h]);
  /** How far a place is outside of a shape, or less than nothing inside. */
  const outside = (p: XY[]) => {
    const next = (i: number) => p[(i + 1) % p.length] as XY;
    const turn = Math.sign(p.reduce((s, [x, y], i) => s + x * next(i)[1] - y * next(i)[0], 0));
    return p
      .map(([x, y], i) => {
        const [a, b] = next(i);
        const long = Math.hypot(a - x, b - y) * turn;
        return `dot(u-${vec([x, y])},${vec([(b - y) / long, (x - a) / long])})`;
      })
      .reduce((a, b) => `max(${a},${b})`);
  };
  const { middle, wide, colour, shade } = mood.sun;
  return /* glsl */ `${air(mood)}
${noise}
uniform sampler2D light;
const vec2 S = 1.0 / ${vec(f.size)};
void main() {
  vec3 c;
  vec2 u = vAt.xz, dx = dFdx(u), dy = dFdy(u), p = vec2(u.x, -u.y);
  float far = length(dx) + length(dy), l = 0.8;
  dx.y = -dx.y;
  dy.y = -dy.y;
  vec3 up = facing();
  if (vAt.y > ${num(f.rise / 2)}) {
    vec2 e = p / 0.9, i = floor(e), k = floor(vec2(hash(i), hash(i + 7.0)) * ${vec(f.slabs.count)});
    c = keen(map, ${at(f.slabs.at)} + (k * 0.9 + fract(e) * 0.9) * S, dx * S, dy * S).rgb * (0.94 + 0.12 * hash(i + 3.0));
    vec2 o = min(fract(e), 1.0 - fract(e)) * 0.9;
    c = mix(vec3(0.30, 0.24, 0.22), c, 0.62 + 0.38 * smoothstep(0.0, 0.016 + far, min(o.x, o.y)));
    // The stones of the edge.
    if (u.y > ${num(f.edge - 0.24)})
      c = keen(map, ${at(f.paint.at)} + vec2(fract(u.x * 0.25) * 2.0, 0.4) * S, dx * S * 0.5, dy * S * 0.5).rgb * vec3(0.93, 0.90, 0.86)
        * mix(0.35, 1.0, smoothstep(0.0, 0.014 + far, min(u.y + ${num(0.24 - f.edge)}, min(fract(u.x / 1.2), 1.0 - fract(u.x / 1.2)) * 1.2)));
  } else {
    const vec2 r = ${vec([f.hex * Math.sqrt(3), f.hex * 3])};
    vec2 a = mod(p, r) - r * 0.5, b = mod(p - r * 0.5, r) - r * 0.5, g = dot(a, a) < dot(b, b) ? a : b, id = floor((p - g) / r * 2.0 + 0.5);
    float q = floor(hash(id * 1.7 + 5.0) * ${num(f.stones.length)});
    vec2 m = ${f.stones.map((o, i) => (i < f.stones.length - 1 ? `q<${num(i + 0.5)}?${at(o)}:` : at(o))).join("")};
    c = keen(map, m + g * S, dx * S, dy * S).rgb * (0.95 + 0.10 * hash(id + 3.0));
    g = abs(g);
    c = mix(vec3(0.25, 0.20, 0.18), c, smoothstep(0.002, 0.012 + far, ${num(f.hex * 0.866)} - max(g.x, g.x * 0.5 + g.y * 0.866)));
    float d = 1e3;
    vec3 k = vec3(1.0);
    if (u.y > ${num(f.court[0])} && u.y < ${num(f.court[1])}) {
      float t;
      ${f.fields.map(([p, colour]) => `t=${outside(p)};if(t<d){d=t;k=${vec(colour)};}`).join("\n      ")}
    }
    if (d < far) {
      vec3 stone = c;
      vec2 e = abs(fract(p / 8.0) * 2.0 - 1.0);
      l = dot(keen(map, ${at(f.paint.at)} + e * vec2(3.9, 3.0) * S, dx * S * 0.9, dy * S * 0.75).rgb, vec3(0.3, 0.59, 0.11));
      float worn = smoothstep(0.62, 0.80, clouds(u * 0.9) * 0.55 + clouds(u * 3.7) * 0.30 + clouds(u * 13.0) * 0.15);
      c = mix(k * (0.42 + 0.72 * l), c, worn * 0.45);
      c = mix(c, vec3(0.95, 0.93, 0.86) * (0.5 + 0.55 * l), smoothstep(-0.075 - far, -0.055 + far * 0.5, d) * (1.0 - worn * 0.7));
      c = mix(stone, c, smoothstep(far, 0.0, d));
    }
    ${f.rings.map(([x, z, r]) => `c=mix(c,vec3(.97,.95,.90)*(.5+.55*l),smoothstep(.055+far*.6,.050-far*.6,abs(length(u-${vec([x, z])})-${num(r)})));`).join("\n    ")}
  }
  c = grade(c, 1.0);
  vec2 q = (u - ${vec([middle[0], middle[2]])}) / ${num(2 * wide)} + 0.5;
  float lit = q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 ? 1.0 : texture2D(light, q).r;
  c = up.y > 0.5 ? c * mix(${vec(shade)}, ${vec(colour)}, lit) : sunny(c, up);
  gl_FragColor = vec4(mist(c), 1.0);
}`;
};
