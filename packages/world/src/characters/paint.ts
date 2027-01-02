import {
  BackSide,
  BufferAttribute,
  type BufferGeometry,
  Color,
  DoubleSide,
  EqualStencilFunc,
  IncrementStencilOp,
  type MeshBasicMaterial,
  ShaderMaterial,
  SkinnedMesh,
  type Texture,
  Vector2,
  Vector3,
} from "three";
import { SUN } from "../street/sun";

/** How the characters are painted in a look. The colours of the drawing stay, and the light of the street goes over them. */
export interface Paint {
  /** Drawn with ink on paper: only shades, and no colour of the light. */
  inked: boolean;
  /** Towards the sun, when it isn't the one of the street. */
  light?: Vector3;
  /** How much brighter than its drawing it is by day. */
  bright?: number;
  /** What the sun does to a colour, and what is left of it in the shade. */
  sun: string;
  shade: string;
  /** How wide the step from light to shade is, for big and flat clothes. Without it, as sharp as it is drawn. */
  soft?: number;
  /** The bright edge on the side of the sun. */
  edge: string;
  /** How dark the shadow on the ground is, from 0 to 1. */
  shadow: number;
}
/** What changes while the character lives. */
export interface Tones {
  lamp: { value: Vector3 };
  lampPower: { value: number };
  energy: { value: Color };
  gaze: { value: Vector2 };
  lids: { value: Vector2 };
  /** Nothing over this height is painted. Only for a body that was asked to be cut. */
  cut: { value: number };
}

/** How much thicker the black line around the body gets for the street, in metres. The file has a line for close pictures. */
const LINE = { painted: 0.0045, inked: 0.011, file: 0.0025, hair: 0.45 };

/** The widest strip that counts as a thin line, in metres. */
const THIN = "0.02";

/** How far behind its part a line lies, in metres. */
const DEEP = 0.003;

const skinned = /* glsl */ `
#ifdef LIT
attribute vec3 lit;
#define FACING lit
#else
#define FACING normal
#endif
#include <common>
#include <skinning_pars_vertex>
#include <morphtarget_pars_vertex>`;
const place = /* glsl */ `
vec3 objectNormal = FACING;
vec3 transformed = position;
#include <morphtarget_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
vec4 world = modelMatrix * vec4(transformed, 1.0);`;

const vertex = /* glsl */ `${skinned}
${"attribute vec4 paint;"}
varying vec4 vPaint;
varying vec2 vMap;
varying vec3 vNormal, vWorld;
// Where some parts became one (gather.ts), each point says what its part was: flat or round, and how far behind it lies.
#ifdef PARTS
attribute vec2 part;
varying float flat_;
#define behind part.y
#else
uniform float behind, thin;
#endif
void main() {
  ${place}
  #ifdef PARTS
  flat_ = part.x;
  #endif
  vPaint = paint;
  vMap = uv;
  vNormal = mat3(modelMatrix) * objectNormal;
  vWorld = world.xyz;
  vec4 view = viewMatrix * world;
  view.z -= behind;
  // A line that is drawn on the body, such as a lock of hair, is a strip a millimetre or two wide. From further off it is thinner than a
  // dot of the screen, and only loose specks were left of it. There it goes under what it is drawn on.
  #ifdef PARTS
  float line = flat_;
  #else
  float line = thin;
  #endif
  if (line > 0.99 && paint.a < 0.999) view.z -= 0.08 * smoothstep(1.5, 0.9, paint.a * ${THIN} * projectionMatrix[1][1] / -view.z * 900.0);
  gl_Position = projectionMatrix * view;
}`;

const fragment = /* glsl */ `
#include <common>
uniform sampler2D map;
uniform float useMap, soft, inked, lampPower, lid, isEye, isLens, clear;
#ifdef PARTS
varying float flat_;
#else
uniform float flat_;
#endif
uniform vec3 sun, sunColor, shade, edge, lamp, energy, lidColor;
uniform vec2 gaze;
varying vec4 vPaint;
varying vec2 vMap;
varying vec3 vNormal, vWorld;
uniform float cut;
void main() {
  #ifdef CUT
  if (vWorld.y > cut) discard;
  #endif
  vec4 c = vec4(vPaint.rgb, vPaint.a);
  if (isEye > 0.5) {
    c = vec4(texture2D(map, clamp(vMap - gaze, 0.0, 1.0)).rgb, 1.0);
    c.rgb = mix(c.rgb, lidColor, step(1.0 - lid, vPaint.r));
  } else if (isLens > 0.5) {
    // Clear glass, so the eyes behind it are seen: a little lilac at the outer side, and two thin lines of light.
    float outer = smoothstep(0.55, 1.0, vPaint.r);
    float line = vPaint.r + vPaint.g * 0.12;
    float shine = smoothstep(0.035, 0.0, abs(line - 0.8)) + 0.7 * smoothstep(0.02, 0.0, abs(line - 0.9));
    c = vec4(mix(vec3(0.6, 0.42, 0.85), vec3(1.0), min(1.0, shine)), 0.1 + 0.34 * outer + 0.5 * min(1.0, shine));
  } else if (useMap > 0.5) c.rgb *= texture2D(map, vMap).rgb;
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
  if (!gl_FrontFacing && flat_ < 0.5) c.rgb *= 0.45;
  if (inked > 0.5) {
    // Paper where it is light, and a wash of ink where it is dark.
    float g = dot(c.rgb, vec3(0.3, 0.6, 0.1));
    float lit = flat_ > 0.5 ? 1.0 : smoothstep(-0.16, -0.06, dot(n, sun));
    float wash = smoothstep(0.006, 0.05, g) * 0.42 + smoothstep(0.05, 0.42, g) * 0.58;
    // The eyes and the lines of the face are ink, and stay dark from far away.
    if (flat_ > 0.5) wash = smoothstep(0.1, 0.5, g);
    c.rgb = isLens > 0.5 ? vec3(0.05) : vec3(mix(0.03, 1.0, wash) * mix(0.5, 1.0, lit));
  } else {
    float d = dot(n, sun);
    // Round is 0 and flat is 1. Between them: round, and its shade comes softly, where the file brings its own light.
    float w = fwidth(d) + soft + (flat_ < 0.5 ? flat_ : 0.0) * 1.3;
    c.rgb *= flat_ > 0.5 ? mix(shade, sunColor, 0.75) : mix(shade, sunColor, smoothstep(-0.1 - w, -0.1 + w, d));
    if (flat_ < 0.5) {
      vec3 to = lamp - vWorld;
      float far = dot(to, to);
      c.rgb += (c.rgb + 0.05) * energy * lampPower * (0.35 + 0.65 * max(0.0, dot(n, to * inversesqrt(far)))) / (0.12 + far * 2.0);
      float rim = 1.0 - max(0.0, dot(n, normalize(cameraPosition - vWorld)));
      if (gl_FrontFacing) c.rgb += edge * smoothstep(0.62, 0.74, rim) * smoothstep(0.0, 0.4, dot(n, sun)) * (1.0 - 2.4 * flat_) * (c.rgb * 1.2 + 0.015);
    }
  }
  // The fourth number of a part that isn't clear belongs to its line.
  gl_FragColor = vec4(c.rgb, mix(1.0, c.a, clear));
  #include <colorspace_fragment>
}`;

/** The line around the body: the file brings the body once more, a little bigger and inside out. The fourth
 * number of its paint says how much of the width each point gets: a thin line for a thin string. */
const outline = /* glsl */ `${skinned}
attribute vec4 paint;
uniform float out_;
#ifdef PARTS
attribute vec2 part;
#define wide part.x
#define deep part.y
#else
uniform float wide, deep;
#endif
varying float vHigh;
void main() {
  ${place}
  vHigh = world.y;
  vec2 n = normalize((viewMatrix * modelMatrix * vec4(objectNormal, 0.0)).xyz).xy;
  vec4 view = viewMatrix * world;
  // A copy that is inside out has its way out against the direction of its faces.
  // From far away the line of the pen stays as fine as a pen is, and doesn't vanish: at least a dot and a bit of a sharp phone.
  float fine = clamp(-view.z / projectionMatrix[1][1] * 0.0030 / max(wide, 0.0001), 1.0, 4.0);
  view.xy += n * wide * fine * out_ * pow(paint.a, 1.0 / fine);
  view.z -= deep;
  gl_Position = projectionMatrix * view;
}`;

/** Leaves out what is higher than the cut. */
const lower = /* glsl */ `
uniform float cut;
varying float vHigh;
#ifdef CUT
#define LOWER if (vHigh > cut) discard;
#else
#define LOWER
#endif`;
const inkOnly = /* glsl */ `${lower}
uniform vec3 ink;
void main() {
  LOWER
  gl_FragColor = vec4(ink, 1.0);
  #include <colorspace_fragment>
}`;

/** The same body laid flat on the ground, away from the sun. The stencil keeps it one even shade. */
const fallen = /* glsl */ `${skinned}
uniform vec3 sun;
varying float vHigh;
void main() {
  ${place}
  vHigh = world.y;
  float ground = world.z < -1.6 ? 0.135 : 0.018;
  world.xyz -= sun * (max(0.0, world.y - ground) / sun.y);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

/** Puts the paint of a look on a body, and adds its line and its shadow. */
export function dress(
  found: SkinnedMesh[],
  paint: Paint,
  glow: string,
  cut = false,
): { meshes: SkinnedMesh[]; tones: Tones } {
  const tones: Tones = {
    lamp: { value: new Vector3(0, -9, 0) },
    lampPower: { value: 0 },
    energy: { value: new Color(glow) },
    gaze: { value: new Vector2() },
    lids: { value: new Vector2() },
    cut: { value: 99 },
  };
  const defines = cut ? { CUT: 1 } : {};
  const shared = {
    ...tones,
    sun: { value: (paint.light ?? SUN).clone().normalize() },
    sunColor: { value: new Color(paint.sun).multiplyScalar(paint.bright ?? 1) },
    shade: { value: new Color(paint.shade).multiplyScalar(paint.bright ?? 1) },
    edge: { value: new Color(paint.edge) },
    soft: { value: paint.soft ?? 0.03 },
    inked: { value: paint.inked ? 1 : 0 },
  };
  const ink = new Color(paint.inked ? "#111111" : "#1d1420");
  const names = new Set(found.map((m) => m.name));
  const meshes: SkinnedMesh[] = [];
  for (const m of found) {
    const old = m.material as MeshBasicMaterial;
    const [, kind = "", order = "0"] = m.name.match(/^([a-z]+)(\d*)/) ?? [];
    const g = m.geometry;
    m.frustumCulled = false;
    // A file may say how a part is lit when that isn't how it is shaped: a drawn face and drawn hair are lit like a ball.
    const lit = g.getAttribute("normal");
    if (lit) g.setAttribute("lit", lit).deleteAttribute("normal");
    smooth(g);
    meshes.push(m);
    if (m.name.endsWith("-line")) {
      g.setAttribute("paint", g.getAttribute("color"));
      m.material = new ShaderMaterial({
        uniforms: {
          wide: { value: paint.inked ? LINE.inked : LINE.painted },
          out_: { value: -1 },
          deep: { value: DEEP },
          ink: { value: ink },
          cut: tones.cut,
        },
        defines,
        vertexShader: outline,
        fragmentShader: inkOnly,
      });
      continue;
    }
    const eye = kind === "eye";
    const lens = kind === "lens";
    const flat = eye || kind === "ink" || lens;
    const clear = old.transparent || lens;
    const n = eye ? 1 : Number(order);
    g.setAttribute(
      "paint",
      eye ? lidLine(g) : lens ? across(g) : kind === "ink" && !clear ? strips(m) : g.getAttribute("color"),
    );
    const map = old.map as Texture | null;
    m.material = new ShaderMaterial({
      uniforms: {
        ...shared,
        map: { value: map },
        useMap: { value: map ? 1 : 0 },
        flat_: { value: flat ? 1 : lit ? 0.25 : 0 },
        // The lining of a jacket lies so close to it that in a light file it could show through.
        behind: { value: kind === "plain" ? 0.015 : 0 },
        thin: { value: kind === "ink" && !clear ? 1 : 0 },
        clear: { value: clear ? 1 : 0 },
        isEye: { value: eye ? 1 : 0 },
        isLens: { value: lens ? 1 : 0 },
        lid: { value: 0 },
        lidColor: { value: new Color("#a06a4e") },
      },
      defines: lit ? { ...defines, LIT: 1 } : defines,
      vertexShader: vertex,
      fragmentShader: fragment,
      side: DoubleSide,
      transparent: clear,
      depthWrite: !clear,
      polygonOffset: n > 0,
      polygonOffsetFactor: -n,
      polygonOffsetUnits: -n * 2,
    });
    if (eye) {
      // Each eye closes by itself.
      const { uniforms } = m.material as ShaderMaterial;
      m.onBeforeRender = () => {
        (uniforms.lid as { value: number }).value = order === "0" ? tones.lids.value.x : tones.lids.value.y;
        (m.material as ShaderMaterial).uniformsNeedUpdate = true;
      };
    }
    m.renderOrder = n;
    // A file without a black copy of this part: the part itself draws its line, from its own back.
    const copy = names.has(kind === "hair" ? "hull-line" : `${m.name}-line`);
    if (/^(cloth|toon|skin|metal|hair)$/.test(kind) && !old.transparent && !copy) {
      const line = new SkinnedMesh(
        g,
        new ShaderMaterial({
          uniforms: {
            wide: {
              // Thin locks lie over the face, and a thick line around each of them would hide it.
              value:
                ((paint.inked ? LINE.inked : LINE.painted) + LINE.file) * (kind === "hair" ? LINE.hair : 1),
            },
            out_: { value: 1 },
            deep: { value: DEEP },
            ink: { value: ink },
            cut: tones.cut,
          },
          defines,
          vertexShader: outline,
          fragmentShader: inkOnly,
          side: BackSide,
        }),
      );
      line.name = `${m.name}-line`;
      line.bind(m.skeleton, m.bindMatrix);
      line.morphTargetDictionary = m.morphTargetDictionary;
      line.morphTargetInfluences = m.morphTargetInfluences;
      line.frustumCulled = false;
      m.parent?.add(line);
      meshes.push(line);
    }
    if (kind === "cloth" || kind === "toon" || kind === "hair" || kind === "skin") {
      const shadow = new SkinnedMesh(
        g,
        new ShaderMaterial({
          uniforms: { sun: { value: paint.light ?? SUN }, dark: { value: paint.shadow }, cut: tones.cut },
          defines,
          vertexShader: fallen,
          fragmentShader: `${lower}\nuniform float dark;\nvoid main() {\n  LOWER\n  gl_FragColor = vec4(0.04, 0.05, 0.1, dark);\n}`,
          transparent: true,
          depthWrite: false,
          stencilWrite: true,
          stencilFunc: EqualStencilFunc,
          stencilRef: 0,
          stencilZPass: IncrementStencilOp,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      );
      shadow.bind(m.skeleton, m.bindMatrix);
      shadow.frustumCulled = false;
      shadow.renderOrder = 2;
      m.parent?.add(shadow);
      meshes.push(shadow);
    }
  }
  return { meshes, tones };
}

/** How high each point of an eye is, from 0 to 1, so that the lid can come down over it. */
function lidLine(g: BufferGeometry) {
  const p = g.getAttribute("position");
  g.computeBoundingBox();
  const { min, max } = g.boundingBox as NonNullable<typeof g.boundingBox>;
  const paint = g.getAttribute("color").clone();
  for (let i = 0; i < p.count; i++) paint.setX(i, (p.getY(i) - min.y) / (max.y - min.y || 1));
  return paint;
}

/** How wide the strip is that each point of a drawn line belongs to, beside its colour: 1 is as wide as `THIN`. */
function strips({ geometry: g, skeleton }: SkinnedMesh) {
  const [p, colour] = [g.getAttribute("position"), g.getAttribute("color")];
  const paint = new Float32Array(p.count * 4);
  const metres = (skeleton.boneInverses[0]?.getMaxScaleOnAxis() ?? 1) / Number(THIN);
  const at = [new Vector3(), new Vector3(), new Vector3()] as const;
  const [side, other] = [new Vector3(), new Vector3()];
  const index = g.getIndex();
  for (let i = 0; i < (index?.count ?? p.count); i += 3) {
    const which = [0, 1, 2].map((k) => index?.getX(i + k) ?? i + k);
    for (const k of [0, 1, 2] as const) at[k].fromBufferAttribute(p, which[k] as number);
    const [a, b, c] = at;
    const long = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
    const wide = side.subVectors(b, a).cross(other.subVectors(c, a)).length() / (long || 1);
    for (const k of which)
      paint[k * 4 + 3] = Math.max(paint[k * 4 + 3] as number, Math.min(1, wide * metres));
  }
  for (let i = 0; i < p.count; i++) paint.set([colour.getX(i), colour.getY(i), colour.getZ(i)], i * 4);
  return new BufferAttribute(paint, 4);
}

/** How far out each point of a pair of lenses is, and how high, from 0 to 1. */
function across(g: BufferGeometry) {
  const p = g.getAttribute("position");
  g.computeBoundingBox();
  const { min, max } = g.boundingBox as NonNullable<typeof g.boundingBox>;
  const paint = new Float32Array(p.count * 4).fill(1);
  for (let i = 0; i < p.count; i++) {
    paint[i * 4] = Math.abs(p.getX(i)) / (max.x || 1);
    paint[i * 4 + 1] = (p.getY(i) - min.y) / (max.y - min.y || 1);
  }
  return new BufferAttribute(paint, 4);
}

/** Which way each point faces, measured from the shape itself. Points in the same place share one answer, so no seam shows. */
function smooth(g: BufferGeometry) {
  g.computeVertexNormals();
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  const place = new Map<number, number>();
  const sums = new Float32Array(p.count * 3);
  const first = new Uint32Array(p.count);
  const near = (v: number) => Math.round((v + 4) * 8000);
  for (let i = 0; i < p.count; i++) {
    const key = (near(p.getX(i)) * 65536 + near(p.getY(i))) * 65536 + near(p.getZ(i));
    const k = place.get(key) ?? i;
    if (k === i) place.set(key, i);
    first[i] = k;
    sums[k * 3] = (sums[k * 3] as number) + n.getX(i);
    sums[k * 3 + 1] = (sums[k * 3 + 1] as number) + n.getY(i);
    sums[k * 3 + 2] = (sums[k * 3 + 2] as number) + n.getZ(i);
  }
  const v = new Vector3();
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++)
    v.fromArray(sums, (first[i] as number) * 3)
      .normalize()
      .toArray(out, i * 3);
  g.setAttribute("normal", new BufferAttribute(out, 3));
}
