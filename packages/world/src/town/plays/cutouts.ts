import * as T from "three";
import { picture } from "../../yard/picture";
import type { Craft } from "./craft";
import { CUTS, type Cut } from "./cut-map";
import { chance } from "./inked";
import { Shared } from "./shared";

// Parts that were painted, as they are: cut out of a painting with their line of ink and their light (model/stall). Each
// of them always turns to whoever looks, so it is as sharp as it was painted, from near and from far.

export { CUTS, type Cut } from "./cut-map";
/** A painting that is laid on something, as it was painted. */
export async function sheet(url: string) {
  const t = await picture(url, 2048, () => {}, new AbortController().signal);
  t.colorSpace = T.NoColorSpace;
  t.minFilter = T.LinearMipmapLinearFilter;
  return t;
}
export const cutFiles = {
  things: new URL("../../../assets/town/times/things-painted.avif", import.meta.url).href,
};
export const things = new Shared<T.Texture>(
  () => sheet(cutFiles.things),
  (t) => t.dispose(),
);
export const bringCuts = () => things.bring();

const FRAGMENT = `uniform sampler2D map;varying vec2 u;varying vec3 tint;
void main(){vec4 c=texture2D(map,u,-.6);if(c.a<.04)discard;gl_FragColor=vec4(c.rgb*tint,c.a);}`;
/**
 * A head has two paintings in one: with its eyes shut, and as it looks when they are open. `k` says how far its lids are up,
 * how far its mouth is open, how much of it is seen, and whether it is a head (1), one whose
 * chin goes down (2), and one whose neck isn't seen beside it (4 more).
 */
const PARTS = `uniform sampler2D map;uniform vec2 cell;uniform vec4 looks;varying vec2 u,w,q0;varying vec3 tint;varying vec4 k;
float flat2(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
void main(){vec4 c;vec2 q=q0;if(k.w<.5)c=texture2D(map,u,-.6);else{
// To look somewhere its face goes a little to there on its head, and its eyes go further.
vec2 f=(q-vec2(.34,.6))/vec2(.3,.36),e=(q-vec2(q.x<.34+looks.z?.237:.443,.54)-looks.zw)/vec2(.075,.075);
q-=looks.zw*(1.-flat2(.1,1.,dot(f,f)))+looks.xy*(1.-flat2(.15,1.,dot(e,e)));
c=texture2D(map,u+(q-q0)*cell,-.6);bool neck=k.w<3.5;float chins=neck?k.w:k.w-4.;
// What is open lies between the edges of its lids, which go up from below. A mouth opens from its upper lip down.
float s=chins>1.5?mix(.69,1.,k.y):1.,chin=.77+.16*s,y=q.y<.77?q.y:q.y<chin?.77+(q.y-.77)/s:mix(.93,1.,(q.y-chin)/(1.-chin));
vec4 d=texture2D(map,w+(vec2(q.x,y)-q0)*cell,-.6);
float edge=mix(.615,.468,k.x),eyes=flat2(edge-.006,edge+.006,q.y),brow=flat2(.5,1.,k.x);
c=mix(c,d,mix(mix(brow,eyes,flat2(.455,.475,q.y)),flat2(0.,.4,k.y),flat2(.61,.64,q.y)));
vec2 p=(q-vec2(q.x<.34?.237:.443,.54))/vec2(.066,.064);
c.rgb*=1.-.8*(1.-flat2(.75,1.,dot(p,p)))*(1.-flat2(.005,.014,abs(q.y-edge)))*min(1.,8.*k.x*(1.-k.x));
if(!neck&&q0.y>.4&&q0.x>.46){vec2 n=(q-vec2(.46,.52))/vec2(.345,.5);c.a*=1.-max(flat2(.97,1.03,length(n))*flat2(.49,.51,q.y),flat2(.905,.915,q.x));}}
c.a*=k.z;if(c.a<.04)discard;gl_FragColor=vec4(c.rgb*tint,c.a);}`;
/** A part that hangs between two points: its painting goes from one of them to the other. */
const LIMB = `attribute vec3 from,to,tone;attribute vec4 lies,does;attribute vec2 also,own;varying vec2 u,w,q0;varying vec3 tint;varying vec4 k;
void main(){u=uv;w=also;q0=own;k=does;tint=tone;vec3 v=normalize(cameraPosition-from),d=to-from;float whole=length(d);d-=v*dot(d,v);float seen=length(d);
vec3 y=seen>1e-4?d/seen:vec3(0.,1.,0.),x=cross(y,v);
// Seen from its end a part is never as short as it would be: it would look broken.
float far=max(seen,whole*lies.z);
vec3 p=from+y*lies.y*far+x*lies.x+v*lies.w;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;

/** Where one painted part is, as the world sees it. */
export interface Limb {
  cut: Cut;
  from: T.Vector3;
  to: T.Vector3;
  /** What of the painting lies at `from` and at `to`, in shares of it, from its upper left corner. */
  a: readonly [number, number];
  b: readonly [number, number];
  /** How wide a point of the painting is. Along the part it is as long as from one point to the other. */
  scale: number;
  flips?: boolean;
  /** Seen from its end it is at least so long, next to how long it is. What is too much of it goes on past `to`. */
  least?: number;
  /** So much nearer to whoever looks than where it is. */
  near?: number;
  /** At `to` it is nearer by so much more, and on past it. */
  comes?: number;
  tone?: number;
  /** How much of it is seen, from 0 to 1. */
  seen?: number;
  /** A head: what lies over it where its lids and its mouth are open. */
  wakes?: { cut: Cut; lids: number; mouth: number; chin: boolean; neck?: boolean };
  /** It bends: cut into so many, across and along, and each point of its painting (in its own points) goes somewhere else. */
  bends?: { into: readonly [number, number]; to(x: number, y: number): readonly [number, number] };
}
const WHITE = new T.Vector3(1, 1, 1);

/** Painted parts that move, all of them drawn in one go, one over the other in the order in which they are given. */
export class Limbs {
  readonly mesh: T.Mesh;
  /** Where its eyes look (to the right and down), and how far its face is turned to there, in shares of a head. */
  readonly looks = new T.Vector4();
  readonly #g = new T.BufferGeometry();
  readonly #a: Record<"from" | "to" | "tone" | "lies" | "does" | "also" | "own" | "uv", T.BufferAttribute>;
  readonly #index: T.BufferAttribute;
  readonly #gives: () => void;
  readonly #paint: T.ShaderMaterial;
  #p = 0;
  #i = 0;
  constructor(craft: Craft, most: number, order: number) {
    const many = (n: number) => new T.BufferAttribute(new Float32Array(most * 4 * n), n);
    this.#a = {
      ...{ from: many(3), to: many(3), tone: many(3), uv: many(2) },
      ...{ lies: many(4), does: many(4), also: many(2), own: many(2) },
    };
    for (const [name, a] of Object.entries(this.#a)) this.#g.setAttribute(name, a);
    this.#g.setAttribute("position", this.#a.from);
    this.#index = new T.BufferAttribute(new Uint16Array(most * 6), 1);
    this.#g.setIndex(this.#index);
    this.#paint = new T.ShaderMaterial({
      vertexShader: LIMB,
      fragmentShader: PARTS,
      uniforms: {
        map: { value: null },
        cell: { value: new T.Vector2(CUTS.smile.at[2], -CUTS.smile.at[3]) },
        looks: { value: this.looks },
      },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    });
    this.mesh = new T.Mesh(this.#g, this.#paint);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
    craft.group.add(this.mesh);
    craft.own(this);
    this.#gives = things.use((t) => {
      this.#paint.uniforms.map = { value: t };
      this.mesh.visible = true;
    });
  }
  begin() {
    this.#p = this.#i = 0;
  }
  #point(
    l: Pick<Limb, "from" | "to" | "near" | "tone" | "seen" | "wakes">,
    across: number,
    along: number,
    short: number,
    u: number,
    v: number,
    own: readonly [number, number] = [0, 0],
  ) {
    const i = this.#p++;
    const { from, to, tone, lies, uv, does, also } = this.#a;
    const { wakes: w } = l;
    does.setXYZW(
      i,
      w?.lids ?? 0,
      w?.mouth ?? 0,
      l.seen ?? 1,
      w ? (w.chin ? 2 : 1) + (w.neck === false ? 4 : 0) : 0,
    );
    if (w) {
      const { at } = CUTS[w.cut];
      also.setXY(i, at[0] + own[0] * at[2], 1 - at[1] - own[1] * at[3]);
      this.#a.own.setXY(i, own[0], own[1]);
    }
    from.setXYZ(i, l.from.x, l.from.y, l.from.z);
    to.setXYZ(i, l.to.x, l.to.y, l.to.z);
    const k = l.tone ?? 1;
    tone.setXYZ(i, WHITE.x * k, WHITE.y * k, WHITE.z * k);
    lies.setXYZW(i, across, along, short, l.near ?? 0);
    uv.setXY(i, u, 1 - v);
    return i;
  }
  #quad(a: number, b: number, c: number, d: number) {
    for (const i of [a, b, c, c, b, d]) this.#index.setX(this.#i++, i);
  }
  put(l: Limb) {
    const { at, size } = CUTS[l.cut];
    const [w, h] = size;
    // The way from one joint to the other in the painting, and across it.
    const [ax, ay] = [l.a[0] * w, l.a[1] * h];
    const [dx, dy] = [l.b[0] * w - ax, l.b[1] * h - ay];
    const long = Math.hypot(dx, dy);
    const [yx, yy] = [dx / long, dy / long];
    const e = l.flips ? -1 : 1;
    const [nx, ny] = l.bends?.into ?? [1, 1];
    const point = (u: number, v: number) => {
      const [x, y] = l.bends?.to(u * w, v * h) ?? [u * w, v * h];
      const [px, py] = [x - ax, y - ay];
      // In the painting down is y. Turned so that the way goes up, what was to its right lies to the left.
      const along = px * yx + py * yy;
      const across = px * -yy + py * yx;
      const near = (l.near ?? 0) + ((l.comes ?? 0) * Math.max(0, along)) / long;
      return this.#point(
        { ...l, near },
        across * l.scale * e,
        along / long,
        l.least ?? 0.62,
        at[0] + u * at[2],
        at[1] + v * at[3],
        [u, v],
      );
    };
    const first = this.#p;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) point(i / nx, j / ny);
    const id = (i: number, j: number) => first + i * (ny + 1) + j;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) this.#quad(id(i, j), id(i, j + 1), id(i + 1, j), id(i + 1, j + 1));
  }
  /** One that bends: `path` is its middle in the painting, and `points` where that is now. `straight`: painted from above down. */
  bends(
    cut: Cut,
    path: readonly (readonly [number, number, number])[],
    points: readonly T.Vector3[],
    scale: number,
    {
      near = 0,
      flips = false,
      straight = false,
    }: { near?: number; flips?: boolean; straight?: boolean } = {},
  ) {
    const { at, size } = CUTS[cut];
    let was: [number, number] | null = null;
    points.forEach((p, i) => {
      const q = path[i] as readonly [number, number, number];
      const before = path[Math.max(0, i - 1)] as readonly [number, number, number];
      const after = path[Math.min(path.length - 1, i + 1)] as readonly [number, number, number];
      const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
      const long = Math.hypot(dx, dy) || 1;
      const way = (points[Math.min(points.length - 1, i + 1)] as T.Vector3)
        .clone()
        .sub(points[Math.max(0, i - 1)] as T.Vector3);
      const to = p.clone().add(way);
      const two = [-1, 1].map((e) => {
        // Not past the edge of its own painting, or a piece of the one beside it would be seen.
        const edge = Math.min(size[0] - 1, Math.max(1, q[0] - (dy / long) * q[2] * e));
        const wide = straight ? ((q[0] - edge) * long) / dy : q[2] * e;
        const [x, y] = [q[0] - (dy / long) * wide, q[1] + (dx / long) * wide];
        return this.#point(
          { from: p, to, near },
          wide * scale * (flips ? -1 : 1),
          0,
          0,
          at[0] + (x / size[0]) * at[2],
          at[1] + (Math.min(size[1] - 1, Math.max(1, y)) / size[1]) * at[3],
        );
      }) as [number, number];
      if (was) this.#quad(was[0], two[0], was[1], two[1]);
      was = two;
    });
  }
  done() {
    this.#g.setDrawRange(0, this.#i);
    for (const a of [...Object.values(this.#a), this.#index]) a.needsUpdate = true;
  }
  dispose() {
    this.#gives();
    this.#g.dispose();
    this.#paint.dispose();
  }
}

const MANY = `attribute float kind;varying vec2 u;varying vec3 tint;uniform vec4 cuts[7];uniform vec2 mid,size;uniform float flat3,near;
void main(){tint=vec3(1.);
#ifdef USE_INSTANCING_COLOR
tint=instanceColor;
#endif
vec4 k=cuts[int(kind+.5)];u=vec2(k.x+uv.x*k.z,1.-(k.y+(1.-uv.y)*k.w));mat4 m=modelMatrix*instanceMatrix;
vec3 c=m[3].xyz,v=normalize(cameraPosition-c),up=m[1].xyz;c+=v*near;float s=length(up);vec2 q=(vec2(uv.x,uv.y)-vec2(mid.x,1.-mid.y))*size*s;
if(flat3>.5){vec4 w=m*vec4((vec2(uv.x,uv.y)-vec2(mid.x,1.-mid.y))*size,0.,1.);gl_Position=projectionMatrix*viewMatrix*w;return;}
// Its stem goes where the stem of the fruit goes, as one sees it.
vec3 d=up-v*dot(up,v);vec3 y=normalize(d+vec3(0.,1e-3*s,0.)),x=cross(y,v);
gl_Position=projectionMatrix*viewMatrix*vec4(c+x*q.x+y*q.y,1.);}`;
/** Many of them, each in its own place: what is in the matrix is its middle, how wide it is, and where it is up. */
export class Painted {
  readonly group = new T.Group();
  /** So much nearer to whoever looks they are than where they are: before a face that is painted too. */
  readonly near = { value: 0 };
  readonly #mesh: T.InstancedMesh;
  readonly #kind: T.InstancedBufferAttribute;
  readonly #kinds: number;
  /** `wide`: how wide one that is as large as 1 is painted, in points of its painting. `only`: a question to whoever looks. */
  constructor(
    craft: Craft,
    cuts: readonly Cut[],
    most: number,
    {
      wide,
      mid = [0.5, 0.5],
      lies = false,
      only = "",
      order = lies ? 2.5 : 3,
    }: { wide: number; mid?: readonly [number, number]; lies?: boolean; only?: string; order?: number },
  ) {
    const shape = craft.own(new T.PlaneGeometry(1, 1));
    this.#kinds = cuts.length;
    this.#kind = new T.InstancedBufferAttribute(new Float32Array(most), 1);
    shape.setAttribute("kind", this.#kind);
    const first = CUTS[cuts[0] as Cut];
    const all = Array.from({ length: 7 }, (_, i) => CUTS[cuts[i % cuts.length] as Cut].at);
    const paint = craft.own(
      new T.ShaderMaterial({
        vertexShader: only
          ? MANY.replace(
              "void main(){",
              `${only}void main(){if(!only()){gl_Position=vec4(2.,2.,2.,1.);return;}`,
            )
          : MANY,
        fragmentShader: FRAGMENT,
        uniforms: {
          map: { value: null },
          cuts: { value: all.map((a) => new T.Vector4(...a)) },
          mid: { value: new T.Vector2(...mid) },
          size: { value: new T.Vector2(first.size[0] / wide, first.size[1] / wide) },
          flat3: { value: lies ? 1 : 0 },
          near: this.near,
        },
        transparent: true,
        depthWrite: !lies,
        side: T.DoubleSide,
      }),
    );
    this.#mesh = craft.own(new T.InstancedMesh(shape, paint, most));
    this.#mesh.frustumCulled = false;
    this.#mesh.count = 0;
    this.#mesh.visible = false;
    this.#mesh.renderOrder = order;
    this.group.add(this.#mesh);
    craft.own({
      dispose: things.use((t) => {
        paint.uniforms.map = { value: t };
      }),
    });
  }
  set(i: number, place: T.Matrix4, kind = Math.floor(chance(i + 3) * 97)) {
    this.#mesh.setMatrixAt(i, place);
    this.#kind.setX(i, kind % this.#kinds);
  }
  tint(i: number, by: T.Color) {
    this.#mesh.setColorAt(i, by);
  }
  done(count: number) {
    this.#mesh.count = count;
    this.#mesh.visible = count > 0;
    this.#mesh.instanceMatrix.needsUpdate = true;
    this.#kind.needsUpdate = true;
    if (this.#mesh.instanceColor) this.#mesh.instanceColor.needsUpdate = true;
  }
}
/** The fruit as it was painted: no two alike beside each other. `wide`: how many points of the painting are as wide as 1. */
const FRUITS = {
  apple: { cuts: ["apple0", "apple1", "apple2", "apple3", "apple4", "apple5", "apple6"], wide: 240 },
  berry: { cuts: ["berry0", "berry1", "berry2", "berry3", "berry4", "berry5"], wide: 240 },
  orange: { cuts: ["orange0", "orange1", "orange2", "orange3"], wide: 240 },
  melon: { cuts: ["melon0", "melon1"], wide: 240 },
} as const;
/** `only`: when they are seen (stall.ts). */
export function fruitOf(craft: Craft, kind: keyof typeof FRUITS, most: number, only = "") {
  const { cuts, wide } = FRUITS[kind];
  return new Painted(craft, cuts, most, { wide, mid: CUTS[cuts[0]].mid, only });
}
