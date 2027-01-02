import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { unmirrored } from "../reflected";
import type { Craft } from "./craft";

// Round things with a plain colour, as they are painted in the streets: light from the left above in three tones, and a
// line of ink around each. What doesn't move by itself is joined, so a whole machine is drawn in two goes.

export const SUN = new T.Vector3(-0.6, 0.9, 0.55).normalize();
const START =
  "attribute vec3 tone;attribute vec3 out3;varying vec3 n,e,t;varying vec2 u;varying vec3 q,o;uniform float thick;void main(){q=position;mat4 m=modelMatrix;\n#ifdef USE_INSTANCING\nm=modelMatrix*instanceMatrix;\n#endif\n#ifdef CUT\no=(inverse(m)*vec4(cameraPosition,1.)).xyz;\n#endif\nt=tone;\n#ifdef USE_INSTANCING_COLOR\nt*=instanceColor;\n#endif\nvec4 w=m*vec4(position,1.);u=uv;";
/** Round pieces that are gone from it. */
const ROUND = "#ifdef BITES\nuniform vec4 bites[BITES];\n#endif";
const BITTEN =
  "#ifdef BITES\nfor(int i=0;i<BITES;i++)if(distance(q,bites[i].xyz)<bites[i].w)discard;\n#endif";
const LIT = {
  vertexShader: `${START}n=mat3(m)*normal;e=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 n,e,t,q,o;varying vec2 u;uniform vec3 sun;uniform float shine,clear,upto;
#ifdef USE_MAP
uniform sampler2D map;
#endif
#ifdef CUT
uniform vec4 at;uniform vec2 mid,size;uniform float low;
#endif
${ROUND}
void main(){vec3 m=normalize(n)*(gl_FrontFacing?1.:-1.),v=normalize(e);float l=dot(m,sun)*.5+.5,a=clear;vec3 c=t;
#ifdef UPTO
if(q.y>upto)discard;
#endif
${BITTEN}
#ifdef WITHIN
// The round wall of a bite, where there is fruit around it.
if(length(q)>.494||q.y>0.)discard;
#endif
#ifdef CUT
// Around the thing the painting always looks to whoever looks: then it is there as it was painted, and its edge is that of the shape.
#ifdef TURNS
float far=length(q.xz);vec2 w=vec2(far*.54*asin(clamp(q.x/max(far,1e-4),-1.,1.)),q.y);
#else
vec2 f=normalize(o.xz+1e-5);float k=low;
#ifdef FRUIT
// From straight above or below one sees the middle of its painting, and not its edge.
k=atan(o.y,length(o.xz));k=sign(k)*max(0.,abs(k)-.5);
#endif
vec2 w=vec2(dot(q.xz,vec2(f.y,-f.x)),q.y*cos(k)-dot(q.xz,f)*sin(k));
#endif
#ifdef FRUIT
w*=.94;
#endif
#ifdef FULL
// What is narrower further down has all of it too.
w.x*=size.x*.48/max(length(q.xz),1e-4);
#endif
w=clamp(mid+vec2(w.x,-w.y)/size,.02,.98);gl_FragColor=vec4(t*texture2D(map,vec2(at.x+w.x*at.z,1.-at.y-w.y*at.w),-.6).rgb*(.86+.22*l),1.);return;
#endif
#ifdef USE_MAP
vec4 p=texture2D(map,u);c*=p.rgb;a*=p.a;if(a<.02)discard;
#endif
#ifdef MATTE
gl_FragColor=vec4(c*(.78+.3*l),a);return;
#endif
vec3 d=c*vec3(.50,.40,.52),h=mix(c,vec3(1.,.96,.86),.30);c=mix(d,c,smoothstep(.20,.56,l));c=mix(c,h,smoothstep(.72,.95,l));
c=mix(c,vec3(1.,.97,.88),shine*step(t.y,t.x+.01)*smoothstep(.962,.985,dot(m,normalize(sun+v))));
// The lamps of the stall, behind and above.
c+=c*vec3(1.,.55,.2)*.2*max(0.,m.y*.7-m.z*.6);
#ifdef GLASS
float r=1.-abs(dot(m,v)),k=smoothstep(.45,.98,r),w=smoothstep(.93,.985,abs(dot(m,normalize(sun+v))));
c=mix(t,vec3(1.),max(k*.7,w));a=max(mix(clear,.6,k),w*.8);
// Its sides end in a line, as everything that is painted here.
r=smoothstep(.86,.95,r);c=mix(c,vec3(.34,.38,.5),r);a=mix(a,.85,r);
#endif
gl_FragColor=vec4(c,a);}`,
};
/** The line is as thick from near and from far. */
const LINE = {
  vertexShader: `${START}w.xyz+=normalize(mat3(m)*out3)*thick*distance(cameraPosition,w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec3 q;uniform vec3 ink;
${ROUND}
void main(){
${BITTEN}
gl_FragColor=vec4(ink,1.);}`,
};
/** A painted part around something round, whose middle is where it is painted at `mid`. */
export interface Around {
  at: readonly [number, number, number, number];
  mid: readonly [number, number];
  /** How much of the thing is as wide and as high as the painting. */
  size: readonly [number, number];
  /** From how high one looked down when it was painted. Without it, it is a fruit, whose line of ink is left out. */
  low?: number;
  /** From its left side to its right one, however wide it is there. */
  full?: boolean;
  /** It turns with the thing, so that one sees it turn. */
  turns?: boolean;
}
export interface Paint {
  /** How much the light shows on it: 0 on wood, 1 on a fruit or on metal. What is green, a leaf, never shines. */
  shine?: number;
  /** One sees through it. */
  clear?: number;
  map?: T.Texture | { value: T.Texture | null };
  /** What of that picture is around it (solid.ts). */
  cut?: Around;
  /** How thick the line around it is, and 0 for none. And its colour. */
  line?: number;
  ink?: string;
  both?: boolean;
  /** Clear in the middle and white towards its edges, as glass is. */
  glass?: boolean;
  /** The light leaves its colours as they are painted: the wet side of a fruit would look pale. */
  matte?: boolean;
  /** Nothing of it is seen above this height of its own. */
  upto?: { value: number };
  /** Round pieces that are bitten out of it: the middle of each, and how wide it is. */
  bites?: { value: T.Vector4[] };
  /** It is the wall of such a bite in half a fruit, seen from inside. */
  within?: boolean;
}

/** One colour for every point of the shape, and where the line goes: away from it, also at a corner. */
export function toned(shape: T.BufferGeometry, color: T.ColorRepresentation): T.BufferGeometry {
  const g = shape.index ? shape.toNonIndexed() : shape;
  const at = g.getAttribute("position");
  const normal = g.getAttribute("normal");
  const { r, g: green, b } = new T.Color(color).getRGB({ r: 0, g: 0, b: 0 }, T.SRGBColorSpace);
  const sum = new Map<string, T.Vector3>();
  const key = (i: number) => [at.getX(i), at.getY(i), at.getZ(i)].map((v) => Math.round(v * 2e3)).join();
  for (let i = 0; i < at.count; i++) {
    const k = key(i);
    const v = sum.get(k) ?? new T.Vector3();
    sum.set(k, v.add(new T.Vector3().fromBufferAttribute(normal, i)));
  }
  const tone = new Float32Array(at.count * 3);
  const out = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    tone.set([r, green, b], i * 3);
    (sum.get(key(i)) as T.Vector3)
      .clone()
      .normalize()
      .toArray(out, i * 3);
  }
  g.setAttribute("tone", new T.BufferAttribute(tone, 3));
  g.setAttribute("out3", new T.BufferAttribute(out, 3));
  if (!g.getAttribute("uv")) g.setAttribute("uv", new T.BufferAttribute(new Float32Array(at.count * 2), 2));
  return g;
}
/** Parts that stay together, as one shape. */
export const joined = (parts: readonly T.BufferGeometry[]) => mergeGeometries([...parts]) as T.BufferGeometry;

const paints = (
  craft: Craft,
  {
    shine = 0,
    clear = 1,
    map,
    cut,
    line = 0.0015,
    ink = "#331c21",
    both,
    glass,
    upto,
    bites,
    within,
    matte,
  }: Paint,
) => {
  const uniforms = {
    sun: { value: SUN },
    shine: { value: shine },
    clear: { value: clear },
    upto: upto ?? { value: 0 },
    map: map && "value" in map ? map : { value: map },
    ...(cut && {
      at: { value: new T.Vector4(...cut.at) },
      mid: { value: new T.Vector2(...cut.mid) },
      size: { value: new T.Vector2(...cut.size) },
      low: { value: cut.low ?? 0 },
    }),
    bites: bites ?? { value: [] },
  };
  const gone = bites && { BITES: bites.value.length };
  const lit = craft.own(
    new T.ShaderMaterial({
      ...LIT,
      uniforms,
      defines: {
        ...(map && { USE_MAP: "" }),
        ...(cut && { CUT: "" }),
        ...(cut && cut.low === undefined && { FRUIT: "" }),
        ...(cut?.turns && { TURNS: "" }),
        ...(cut?.full && { FULL: "" }),
        ...(glass && { GLASS: "" }),
        ...(upto && { UPTO: "" }),
        ...(within && { WITHIN: "" }),
        ...(matte && { MATTE: "" }),
        ...gone,
      },
      transparent: clear < 1,
      depthWrite: clear === 1,
      side: both ? T.DoubleSide : within ? T.BackSide : T.FrontSide,
    }),
  );
  const tone = new T.Color(ink).getRGB({ r: 0, g: 0, b: 0 }, T.SRGBColorSpace);
  const edge = craft.own(
    new T.ShaderMaterial({
      ...LINE,
      uniforms: {
        thick: { value: line },
        bites: uniforms.bites,
        ink: { value: new T.Vector3(tone.r, tone.g, tone.b) },
      },
      defines: { ...gone },
      side: T.BackSide,
    }),
  );
  return line ? [lit, edge] : [lit];
};
/** Something between 0 and 1 that is always the same for the same number. */
export const chance = (n: number) => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};
const LONG = new T.Vector3(0, 1, 0);
const way = new T.Vector3();
const turn = new T.Quaternion();
const size3 = new T.Vector3();
/** A drop in the air, which is the longer the faster it flies. */
export const flying = (m: T.Matrix4, at: T.Vector3, v: T.Vector3, size: number) => {
  const fast = v.length();
  turn.setFromUnitVectors(LONG, way.copy(v).divideScalar(fast || 1));
  const thin = size / (1 + fast * 0.06);
  return m.compose(at, turn, size3.set(thin, size * (1 + fast * 0.16), thin));
};
/** A thing that stands or moves by itself. */
export function thing(craft: Craft, shape: T.BufferGeometry, paint: Paint = {}): T.Group {
  const all = new T.Group();
  craft.own(shape);
  paints(craft, paint).forEach(
    (p, i) => void all.add(i ? unmirrored(new T.Mesh(shape, p)) : new T.Mesh(shape, p)),
  );
  return all;
}
/** Many that are alike, each in its own place, and in two goes together with the line around them. */
export class Crowd {
  readonly group = new T.Group();
  readonly #all: T.InstancedMesh[];
  constructor(craft: Craft, shape: T.BufferGeometry, most: number, paint: Paint = {}) {
    craft.own(shape);
    this.#all = paints(craft, paint).map((p) => {
      const m = craft.own(new T.InstancedMesh(shape, p, most));
      m.frustumCulled = false;
      m.count = 0;
      this.group.add(m);
      return m;
    });
    const [first, second] = this.#all;
    if (first && second) unmirrored(second).instanceMatrix = first.instanceMatrix;
  }
  /** `_kind`: which of its paintings, where there are several (cutouts.ts). Here all are alike. */
  set(i: number, place: T.Matrix4, _kind?: number) {
    this.#all[0]?.setMatrixAt(i, place);
  }
  /** What its colour is multiplied with. */
  tint(i: number, by: T.Color) {
    const [first, second] = this.#all;
    first?.setColorAt(i, by);
    if (first && second) second.instanceColor = first.instanceColor;
  }
  done(count: number) {
    for (const m of this.#all) {
      m.count = count;
      m.visible = count > 0;
    }
    const first = this.#all[0];
    if (!first) return;
    first.instanceMatrix.needsUpdate = true;
    if (first.instanceColor) first.instanceColor.needsUpdate = true;
  }
}
