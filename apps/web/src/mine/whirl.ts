import { CARD } from "@brainy/game-sdk";
import water from "./water.webp";

/** Where the whirlpool is on the card, and how large. */
export const SEA = { x: 166, y: 182, r: 70 } as const;
/** As fine as it is drawn: water has no thin lines, so half of the pixels of a phone are enough. */
const SHARP = 1.5;
const [W, H] = [CARD.w, CARD.h];

const CORNERS = "attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
/**
 * The water of our own sea, and in it a whirlpool: arms of foam with ink between them, a dark middle while it swallows
 * (`pull`), and a white fountain while it blows (`blow`).
 */
const WATER = `precision highp float;
varying vec2 u;
uniform sampler2D s;
uniform vec3 o;
uniform float spin, pull, blow, t;
float n(vec2 p) { return fract(sin(dot(floor(p), vec2(41.3, 289.1))) * 43758.5); }
float vn(vec2 p) {
  vec2 f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(n(p), n(p + vec2(1, 0)), f.x), mix(n(p + vec2(0, 1)), n(p + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = vec2(u.x * ${W}., (1. - u.y) * ${H}.);
  vec2 d = p - o.xy;
  float q = length(d) / o.z, a = atan(d.y, d.x);
  vec2 w = vec2(sin(p.y * .05 + t * .9), cos(p.x * .045 + t * .7)) * 1.6;
  vec3 c = texture2D(s, (p + w + vec2(0., ${H / 2} - o.y)) / vec2(${W}., ${H}.) * .94 + .03).rgb * 1.12;
  float b = (vn(d * .055 + 9.) - .5) * .10, e = q + b * .5;
  float arm = sin(4. * a + 9. * log(e + .07) + spin * 4. + b * 3.), k = smoothstep(1.12, .95, q);
  vec3 v = mix(vec3(.10, .42, .47), vec3(.05, .20, .30), smoothstep(.75, .15, q));
  float foam = smoothstep(.30, .52, arm), ink = smoothstep(.16, .30, arm) * (1. - foam);
  float thin = smoothstep(.93, .99, sin(12. * a + 27. * log(e + .07) + spin * 12. + b * 8.));
  v = mix(v, vec3(.62, .86, .90), thin * .55);
  v = mix(v, vec3(.03, .06, .13), ink * .8);
  vec3 white = mix(vec3(.93, .95, 1.), vec3(.95, .80, .80), vn(d * .05 + 3.) * .6);
  v = mix(v, white, foam * (.55 + .45 * smoothstep(.1, .6, q)));
  v = mix(v, vec3(.01, .02, .06), smoothstep(.34 * pull + .04, .02, q));
  v *= mix(1., .55 + .45 * smoothstep(0., .8, q), pull);
  v = mix(v, vec3(.93, .94, 1.), exp(-pow((q - 1.02) / .07, 2.)) * .75);
  c = mix(c, v, k * (.42 + .58 * max(pull, blow)));
  c = mix(c, vec3(.93, .94, 1.), exp(-pow((q - 1.05) / .05, 2.)) * (.35 + .4 * pull));
  if (blow > 0.) {
    float z = smoothstep(.72 * blow, .1, q + .10 * sin(a * 7. + t * 5.) + .08 * sin(a * 11. - t * 7.));
    c = mix(c, vec3(.90, .96, 1.), z * blow * .92);
    float drops = smoothstep(.62, .7, vn(d * .35 - d / length(d) * t * 9.)) * smoothstep(1.1, .6, q);
    c = mix(c, vec3(1.), drops * blow * .75);
  }
  gl_FragColor = vec4(c, 1.);
}`;

let sheet: HTMLCanvasElement | undefined;
let gl: WebGLRenderingContext | undefined;
let set: Record<"o" | "spin" | "pull" | "blow" | "t", WebGLUniformLocation | null> | undefined;

/** Brings the water and builds the whirlpool. Where there is no graphics chip the water stands still. */
let still: HTMLImageElement | undefined;
export async function ready() {
  const picture = new Image();
  picture.src = water;
  await picture.decode();
  still = picture;
  if (gl) return;
  const c = document.createElement("canvas");
  c.width = W * SHARP;
  c.height = H * SHARP;
  const g = c.getContext("webgl", { alpha: false, preserveDrawingBuffer: true });
  const made = g?.createProgram();
  if (!g || !made) return;
  for (const [kind, text] of [
    [g.VERTEX_SHADER, CORNERS],
    [g.FRAGMENT_SHADER, WATER],
  ] as const) {
    const part = g.createShader(kind);
    if (!part) return;
    g.shaderSource(part, text);
    g.compileShader(part);
    g.attachShader(made, part);
  }
  g.linkProgram(made);
  if (!g.getProgramParameter(made, g.LINK_STATUS)) return;
  // biome-ignore lint/correctness/useHookAtTopLevel: this is WebGL, and no hook of React.
  g.useProgram(made);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
  g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const corner = g.getAttribLocation(made, "p");
  g.enableVertexAttribArray(corner);
  g.vertexAttribPointer(corner, 2, g.FLOAT, false, 0, 0);
  g.bindTexture(g.TEXTURE_2D, g.createTexture());
  g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, picture);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  g.viewport(0, 0, c.width, c.height);
  const at = (name: string) => g.getUniformLocation(made, name);
  set = { o: at("o"), spin: at("spin"), pull: at("pull"), blow: at("blow"), t: at("t") };
  [sheet, gl] = [c, g];
}
/** Gives the graphics chip back to the game behind the card. */
export function close() {
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  sheet = gl = set = undefined;
}
export function whirl(
  x: CanvasRenderingContext2D,
  { spin, pull, blow, t }: { spin: number; pull: number; blow: number; t: number },
) {
  if (gl && set && sheet) {
    gl.uniform3f(set.o, SEA.x, SEA.y, SEA.r);
    gl.uniform1f(set.spin, spin);
    gl.uniform1f(set.pull, pull);
    gl.uniform1f(set.blow, blow);
    gl.uniform1f(set.t, t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    x.drawImage(sheet, 0, 0, W, H);
  } else if (still) x.drawImage(still, 0, 0, W, H);
}
