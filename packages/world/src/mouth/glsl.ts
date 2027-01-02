/** How much is left of what one sees through: the cheek, a tooth before the tongue, and the gum. Agreed with the owners. */
const VEIL = { cheek: 0.34, tooth: 0.24, gum: 0.16 };
const number = (v: number) => v.toFixed(3);

// Of each point, `how` is: x its part (sheet.ts), y how wet it is, z and w by its part. On the face z is how much it is skin
// and w how far out it is, on the tongue z is how high and w how far from the tip, and on a tooth w is how far from the gum.
const varyings = /* glsl */ `
varying vec3 N, P, K, L;
varying vec4 H;
varying vec2 Q;
varying float W;`;

export const vertex = /* glsl */ `
attribute vec4 how;
attribute vec3 lit;
attribute vec2 drawnAt;
attribute float drawn;
uniform float grow;
${varyings}
void main() {
  vec3 n = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.);
  if (grow > 0.) {
    w.xyz += n * grow * clamp(length(w.xyz - cameraPosition) * .075, .2, 2.5);
    w.xyz += normalize(w.xyz - cameraPosition) * grow * (how.x > .5 && how.x < 1.5 ? 7. : 2.5);
  }
  N = n; P = w.xyz; K = color;
  // What comes is the root of half of the light.
  L = lit * lit * 2.;
  H = how; Q = drawnAt; W = drawn;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** What is clear at this point: gz is the window in the cheek, and ghost is a tooth or a gum that one sees through. */
const window = /* glsl */ `
  bool isFace = H.x < .5, isTongue = H.x > .5 && H.x < 1.5, isTooth = H.x > 1.5 && H.x < 2.5;
  bool isGum = H.x > 2.5 && H.x < 3.5, isDeep = H.x > 3.5, isSkin = isFace && H.w > .5;
  float gz = 0., ghost = 0.;
  float q = length((vec2(P.z, P.y) + vec2(2.1, -.25)) / vec2(3.9, 2.15));
  if (isFace && P.x > 0. && H.w < 1.5) {
    if (isSkin) {
      float top = mix(1.3, 1.75, smoothstep(-3.6, -.8, P.z));
      gz = glass * smoothstep(1.16, .70, q) * smoothstep(.65, 1.95, P.x) * (1. - smoothstep(-.35, .45, P.y - top));
    } else {
      float red = mix(.25, .85, smoothstep(.42, .60, K.g / max(K.r, .01)));
      gz = glass * smoothstep(1.02, .94, q) * smoothstep(1.25, 1.7, P.x) * mix(1., red, smile);
    }
  }
  gz *= ${number(1 - VEIL.cheek)};
  if (isTooth) ghost = glass * smoothstep(.35, .8, P.x) * smoothstep(0., -.35, P.z);
  if (isGum && H.z < .5) ghost = glass * smoothstep(-.6, -.1, P.x);
  // What is deep steps aside for the window in a fine grain.
  float grain = fract(52.98 * fract(.0671 * gl_FragCoord.x + .00584 * gl_FragCoord.y)) * .98 + .01;
  if (isDeep && (P.y < -4.9 || (P.x > .55 && P.y > -2.3 && q < 1.10 && glass > grain))) discard;
  // Of the roof only its lower side is seen.
  if (H.x > 2.5 && H.z > .5 && dot(N * sign(dot(N, vec3(0., -1., -3.) - P)), eye - P) < 0.) discard;
  // The root of a tooth hides in the clear gum.
  bool root = isTooth && glass * smoothstep(-1.2, -.8, P.x) > H.w * 2.4 + .02;`;

export const fragment = /* glsl */ `
precision highp float;
${varyings}
uniform vec3 eye, spot, hot, nook;
uniform float glow, time, glass, ghosts, farOnly, smile;
uniform sampler2D skin;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float shine(vec3 n, vec3 v, vec3 l, float g) {
  return pow(max(dot(n, normalize(v + l)), 0.), g) * (g + 8.) / 25.;
}
const vec3 GREY = vec3(.3, .5, .2);
void main() {
  if (farOnly > .5 && (P.x > -.4 || P.y < -3.15 || P.y > 2.2 || P.z < -6.2)) discard;
${window}
  if (ghosts < .5 ? ghost > .5 || root : ghost <= .5 || (H.x < 2.5 && H.w < .2)) discard;
  vec3 n = normalize(N), v = normalize(eye - P);
  if (dot(n, v) < 0.) n = -n;
  float nv = clamp(dot(n, v), 0., 1.);
  vec3 key = normalize(vec3(-5., 6., 14.) - P), cool = normalize(vec3(12., 1., 7.) - P);
  vec3 lamp = normalize(eye + vec3(.6, 1.6, 0.) - P);
  bool inner = isSkin && H.w < 1.5 && P.x < -.6 && P.z < -.6 && dot(N, eye - P) > 0.;
  vec3 l = L;
  float lum = dot(l, GREY);
  // Flesh lets light through: its shadows are warm and never grey.
  if (!isTooth) {
    l = mix(l, l * vec3(1.16, .93, .90), .8);
    l += vec3(.065, .022, .020) * (1. - smoothstep(0., .5, lum));
  } else l = mix(l, vec3(lum), .35) * vec3(1.05, 1.03, 1.) + vec3(.03, .022, .024);
  // A touch of drawing: the light falls in soft steps.
  float e = dot(l, GREY), st = floor(e * 3.2) / 3.2 + smoothstep(.32, .68, fract(e * 3.2)) / 3.2;
  l *= mix(1., (st + .06) / (e + .06), .38);
  vec3 c = K * l * 1.12;
  if (isTongue) {
    c *= 1. - .14 * exp(-pow(P.x / .07, 2.)) * smoothstep(.6, 1., H.z) * smoothstep(.8, 2., H.w);
    vec2 t = vec2(P.x * 14., H.w * 14.);
    c *= .98 + .04 * noise(t);
    vec3 m = vec3(noise(t * 1.3) - .5, 0., noise(t.yx * 1.3 + 7.) - .5);
    n = normalize(n + m * .07 * smoothstep(.55, .9, H.z));
    c *= mix(vec3(1.), vec3(1.18, .44, .48), glass);
    c *= mix(vec3(1.), vec3(.42, .20, .26), glass * smoothstep(.45, .95, 1. - nv));
  }
  float high = smoothstep(.9, 1.9, P.y);
  if (isDeep) c *= mix(vec3(1.), mix(vec3(.30, .15, .19), vec3(.95, .55, .52), high), glass);
  if (isGum && H.z > .5) c = mix(c, K * vec3(.62, .50, .50), .75 * glass * smoothstep(.9, 1.8, P.y));
  if (isGum) c *= mix(vec3(1.), vec3(.86, .72, .72), glass);
  if (isFace) {
    // Her skin is painted, and its light follows what was worked out.
    float tex = W * smoothstep(-3.9, -2.9, P.y);
    if (isSkin && H.w < 1.5) {
      float low = .07 + .34 * smoothstep(.10, .5, (-P.y - 4.) / 13.);
      l = mix(l, vec3(low, low * .92, low * .9), smoothstep(-4.2, -5., P.y));
      lum = dot(l, GREY);
    }
    vec3 paint = pow(texture2D(skin, vec2(Q.x, clamp(Q.y, .002, .998))).rgb, vec3(2.2));
    if (!isSkin) tex *= 1. - smile * smoothstep(.9, 1.9, abs(P.x));
    float soft = dot(n, normalize(vec3(-.35, .55, .75))) * .5 + .5;
    vec3 face = K * mix(vec3(.80, .62, .56), vec3(1.05, 1.03, 1.02), smoothstep(.30, .62, soft));
    face *= mix(vec3(.60, .42, .40), vec3(1.), smoothstep(.04, .62, lum));
    paint *= mix(vec3(.64, .46, .44), vec3(1.), smoothstep(.04, .55, lum));
    c = mix(c, mix(face, paint, tex), H.z);
    c = mix(c, c * vec3(1.08, .66, .60), clamp(gz * 1.3, 0., 1.));
    if (smile > .01 && isSkin && P.x > 0.) {
      // The soft fold where a smile lifts the corner of the mouth, and the cheek over it. The nook is the corner at rest.
      float u = (P.x - nook.x) * .69 + (nook.z - P.z) * .72, h = P.y - nook.y - .62;
      float fold = .34 - .40 * (h - .05) * (h - .05);
      float much = smoothstep(-.75, -.2, h) * (1. - smoothstep(.15, .8, h));
      float line = exp(-pow((u - fold) / .06, 2.)) * much, shade = exp(-pow((u - fold + .16) / .2, 2.)) * much;
      c *= mix(vec3(1.), vec3(.55, .28, .24), clamp(line * .5 + shade * .30, 0., 1.) * smile);
      c *= 1. + .07 * smile * exp(-pow((u - fold - .55) / .5, 2.)) * exp(-pow((h - .55) / .6, 2.));
    }
    if (inner) c = vec3(.34, .085, .075) * (.55 + .45 * nv);
  }
  if (isTooth) {
    c = mix(c, c * vec3(1., .93, .84), smoothstep(.45, 0., H.w));
    c += vec3(.55, .70, 1.) * pow(1. - nv, 3.) * .10 * (.3 + lum);
  }
  // Wet: small clear lights from the same lamps.
  float g = isTooth ? 90. : 46.;
  vec3 wet = vec3(1., .95, .88) * shine(n, v, key, g) * smoothstep(.02, .35, lum);
  wet += vec3(.72, .85, 1.) * shine(n, v, cool, g) * .35 * smoothstep(.02, .3, lum);
  wet += vec3(1., .96, .92) * shine(n, v, lamp, g * .8) * (isTongue ? .03 : .10);
  wet = smoothstep(vec3(.03), vec3(1.5), wet) * .55;
  c += wet * H.y * (isFace ? 1. - .55 * H.z : 1.) * (isSkin ? .12 : isTongue ? 1. - .8 * glass : 1.);
  if (isTongue) c += vec3(.9, .45, .40) * pow(1. - nv, 3.) * .10 * (.2 + lum);
  // The place of the sound shines, and what is around it grows calm.
  float r = length(P - spot), zone = exp(-pow(r / .85, 2.)) * glow;
  c *= mix(vec3(1.), vec3(.80, .78, .92), isSkin ? 0. : glow * smoothstep(.9, 3.2, r) * .20);
  float shines = isTooth ? .5 * (1. - .8 * ghosts) : isTongue ? 1.35 - .75 * glass : isSkin ? 0. : 1.35;
  c += hot * zone * (.86 + .14 * sin(time * 3.2)) * (.30 + .45 * nv) * shines;
  c = c / (1. + max(max(c.r, max(c.g, c.b)) - .82, 0.) * .75);
  if (ghosts < .5) {
    gl_FragColor = vec4(pow(c, vec3(1. / 2.2)), 1. - gz);
    return;
  }
  // Seen through: a tooth is a little milk with a bright edge, and the gum a shade with a dark one.
  float much = clamp(ghost * 2. - 1., 0., 1.), edge = smoothstep(.22, .85, 1. - nv);
  if (isTooth) {
    c = mix(c, vec3(.94, .92, .88) * (.84 + .34 * smoothstep(0., .55, dot(c, GREY))), .78 * much);
    c = mix(c, vec3(1., .97, .93), .7 * smoothstep(.35, .8, 1. - nv));
    float through = glass * smoothstep(.55, 1.05, P.x) * smoothstep(-.1, -.6, P.z);
    float a = mix(${number(VEIL.tooth)} + ${number(0.88 - VEIL.tooth)} * edge, .24 + .56 * edge, through);
    gl_FragColor = vec4(pow(c, vec3(1. / 2.2)), mix(1., a, much) * smoothstep(.20, .52, H.w));
  } else {
    c = mix(c, vec3(.20, .09, .11), .5 * smoothstep(.55, .95, 1. - nv));
    gl_FragColor = vec4(pow(c, vec3(1. / 2.2)), mix(1., ${number(VEIL.gum)} + .2 * edge, much));
  }
}`;

/** The line around what is drawn. `colour` is for everything but the skin, whose line is always the same. */
export const ink = (colour: readonly [number, number, number]) => /* glsl */ `
precision highp float;
${varyings}
uniform vec3 eye;
uniform float glass, smile;
void main() {
${window}
  if (gz > .05 || ghost > .5 || root) discard;
  if (isFace && !isSkin && glass > .3 && P.x > 0.) discard;
  if (isSkin && P.z < -1.6) discard;
  gl_FragColor = vec4(isSkin ? vec3(.20, .09, .09) : vec3(${colour.map(number).join()}), 1.);
}`;
