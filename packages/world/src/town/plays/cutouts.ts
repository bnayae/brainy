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
/** A part that hangs between two points: its painting goes from one of them to the other. */
const LIMB = `attribute vec3 from,to,tone;attribute vec4 lies;varying vec2 u;varying vec3 tint;
void main(){u=uv;tint=tone;vec3 v=normalize(cameraPosition-from),d=to-from;float whole=length(d);d-=v*dot(d,v);float seen=length(d);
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
}
const WHITE = new T.Vector3(1, 1, 1);

/** Painted parts that move, all of them drawn in one go, one over the other in the order in which they are given. */
export class Limbs {
  readonly mesh: T.Mesh;
  readonly #g = new T.BufferGeometry();
  readonly #a: Record<"from" | "to" | "tone" | "lies" | "uv", T.BufferAttribute>;
  readonly #index: T.BufferAttribute;
  readonly #gives: () => void;
  readonly #paint: T.ShaderMaterial;
  #p = 0;
  #i = 0;
  constructor(craft: Craft, most: number, order: number) {
    const many = (n: number) => new T.BufferAttribute(new Float32Array(most * 4 * n), n);
    this.#a = { from: many(3), to: many(3), tone: many(3), lies: many(4), uv: many(2) };
    for (const [name, a] of Object.entries(this.#a)) this.#g.setAttribute(name, a);
    this.#g.setAttribute("position", this.#a.from);
    this.#index = new T.BufferAttribute(new Uint16Array(most * 6), 1);
    this.#g.setIndex(this.#index);
    this.#paint = new T.ShaderMaterial({
      vertexShader: LIMB,
      fragmentShader: FRAGMENT,
      uniforms: { map: { value: null } },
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
    l: Pick<Limb, "from" | "to" | "near" | "tone">,
    across: number,
    along: number,
    short: number,
    u: number,
    v: number,
  ) {
    const i = this.#p++;
    const { from, to, tone, lies, uv } = this.#a;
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
    const ids = (
      [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 1],
      ] as const
    ).map(([u, v]) => {
      const [px, py] = [u * w - ax, v * h - ay];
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
      );
    });
    this.#quad(...(ids as [number, number, number, number]));
  }
  /** One that bends: `path` is its middle in the painting, and `points` where that is now. */
  bends(
    cut: Cut,
    path: readonly (readonly [number, number, number])[],
    points: readonly T.Vector3[],
    scale: number,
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
        const [x, y] = [q[0] - (dy / long) * q[2] * e, q[1] + (dx / long) * q[2] * e];
        return this.#point(
          { from: p, to },
          q[2] * e * scale,
          0,
          0,
          at[0] + (x / size[0]) * at[2],
          at[1] + (y / size[1]) * at[3],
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
