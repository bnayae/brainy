import {
  BackSide,
  Bone,
  BufferAttribute,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  FrontSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  ShaderMaterial,
  Skeleton,
  SkinnedMesh,
  Sphere,
  type Texture,
  Vector2,
  Vector3,
} from "three";
import { type Blob3D, bytes, unpack } from "../street/load";

/** What the puddles show. The line of the pen isn't there: it would be thinner than a dot. */
export const WET = 1;
/** The light that all the folk of the city stand in. The same object for everyone, so that an evening changes them together. */
export interface Evening {
  /** Where the light comes from. */
  sun: { value: Vector3 };
  /** What a colour is multiplied by where the light falls, and where it doesn't. */
  lit: { value: Color };
  shade: { value: Color };
  /** The light along an edge, and from where it comes. */
  edge: { value: Color };
  behind: { value: Vector3 };
  /** The air between: its colour, and how much of it there is at a hundred metres. */
  mist: { value: Color };
  haze: { value: number };
  /** How many real pixels the picture has, for lines of the pen that are never too thin. */
  page: { value: Vector2 };
}
export const evening = (): Evening => ({
  sun: { value: new Vector3(-0.55, 0.72, 0.42).normalize() },
  lit: { value: new Color(1.03, 1.0, 0.965) },
  shade: { value: new Color(0.74, 0.66, 0.8) },
  edge: { value: new Color(1.0, 0.74, 0.5) },
  behind: { value: new Vector3(0.25, 0.35, -0.9).normalize() },
  mist: { value: new Color(0.93, 0.62, 0.5) },
  haze: { value: 0.72 },
  page: { value: new Vector2(1080, 2340) },
});

const SKIN = `#include <common>
#include <skinning_pars_vertex>
`;
/** Where many of the same stand, each has a place and a tint of its own. */
const MANY = `
#ifdef USE_INSTANCING
objectNormal=mat3(instanceMatrix)*objectNormal;transformed=(instanceMatrix*vec4(transformed,1.)).xyz;
#endif
`;
const BODY_V = `${SKIN}attribute float near;
#ifdef LIT
attribute float lamp;
#endif
varying vec3 vR,vN,vW,vT;varying vec2 vU;varying float vA,vG;
void main(){vU=uv;vR=position;vA=near;vG=0.;vT=vec3(1.);
#ifdef LIT
vG=lamp;
#endif
#ifdef USE_INSTANCING_COLOR
vT=instanceColor;
#endif
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
${MANY}vN=normalize(mat3(modelMatrix)*objectNormal);vec4 w=modelMatrix*vec4(transformed,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const NOISE = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/** How much of the air lies over what is so far away: nothing near, and then more and more. */
export const AIR = (far: string) => `1.-exp(-pow(${far}*.01*haze,2.))`;
/** Two flat tones where a brush ends them, a light along the edge, and the air. What is painted on the body already holds its ink. */
const BODY_F = `precision highp float;varying vec3 vR,vN,vW,vT;varying vec2 vU;varying float vA,vG;uniform sampler2D map;uniform vec3 sun,lit,shade,edge,behind,mist;uniform float haze,grain,rim,gloss;${NOISE}
void main(){float glow=vG;vec3 c=texture2D(map,vU).rgb*mix(vT,vec3(1.),glow),n=normalize(vN),v=normalize(cameraPosition-vW);if(dot(n,v)<0.)n=normalize(n-v*dot(n,v)*1.02);
float b=vn3(vR*grain*vec3(1.,2.3,1.))*.6+vn3(vR*grain*3.1)*.4,l=dot(n,sun)+(b-.5)*.16-(1.-vA)*.45,t=smoothstep(-.10,.10,l)*.55+smoothstep(-.03,.03,l)*.45;
c*=mix(shade,lit,mix(t,1.,glow));
float f=1.-max(0.,dot(n,v)),e=f*smoothstep(-.1,.5,dot(n,behind));c+=edge*rim*smoothstep(.56,.62,e+(b-.5)*.10)*(.35+c)*(1.-glow);
// A hard spot of light, as a wet or a polished thing has it. What is painted dark has none.
float g=dot(n,normalize(sun+v*.9))+(b-.5)*.012,o=fwidth(g)+.002;c=mix(c,vec3(1.,.97,.90),gloss*(1.-glow)*t*smoothstep(.45,.8,max(c.r,c.b))*max(smoothstep(.975-o,.975+o,g),.35*smoothstep(.93-o,.93+o,g)));
c=mix(c,mist,${AIR("length(cameraPosition-vW)")});gl_FragColor=vec4(c,1.);}`;
/** The line of the pen around a figure: the same figure, a little thicker, seen from inside. */
const LINE_V = `${SKIN}attribute vec3 out3;attribute float pen;uniform vec2 page;uniform float thick;varying vec3 vW;
void main(){vec3 objectNormal=out3;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
${MANY}vec3 n=normalize(mat3(modelMatrix)*objectNormal);vec4 w=modelMatrix*vec4(transformed,1.);vW=w.xyz;vec4 p=projectionMatrix*viewMatrix*w;
float px=2.*p.w/(projectionMatrix[1][1]*page.y),far=max(thick,px*1.25);far=min(far,px*6.);w.xyz+=n*far*pen;p=projectionMatrix*viewMatrix*w;p.z+=.00002*p.w;gl_Position=p;}`;
const LINE_F = `precision highp float;varying vec3 vW;uniform vec3 mist,ink;uniform float haze;void main(){gl_FragColor=vec4(mix(ink,mist,${AIR("length(cameraPosition-vW)")}),1.);}`;

/** A face is a thin sheet that lies on the head, with five looks beside each other. */
const FACE_V = `varying vec2 vU;varying vec3 vN,vW;uniform float frame;void main(){vU=vec2((uv.x+frame)/5.,uv.y);vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FACE_F = `precision highp float;varying vec2 vU;varying vec3 vN,vW;uniform sampler2D map;uniform vec3 sun,lit,shade,mist;uniform float haze;
void main(){vec4 c=texture2D(map,vU);if(c.a<.02)discard;float l=dot(normalize(vN),sun);c.rgb*=mix(mix(shade,lit,.45),lit,smoothstep(-.05,.1,l));c.rgb=mix(c.rgb,mist,${AIR("length(cameraPosition-vW)")});gl_FragColor=c;}`;

type Three = [number, number, number];
/** Which of the five looks: ahead, to its left, to its right, half closed, closed. */
export type Glance = 0 | 1 | 2 | 3 | 4;
export interface Face {
  map: Texture;
  /** The bone that carries it, and the ball that it lies on. */
  bone: string;
  at: Three;
  size: Three;
  /** How much of the ball the sheet covers, from its middle to its edge, in radians. */
  wide: number;
}
export interface Brush {
  /** How coarse the strokes of the brush are on it. */
  grain?: number;
  /** How strong the light along its edge is, and its own colour when it isn't that of the evening. */
  rim?: number;
  /** How much it shines, from 0 to 1. */
  gloss?: number;
  edge?: Color;
  /** How thick the line around it is, in metres. */
  line?: number;
  /** Some of it gives light of its own. */
  lamps?: boolean;
}
export interface Look extends Brush {
  /** How tall the figure is, in metres. It was made one high. */
  tall: number;
}
/** The shape of a file: each point with where the brush painted it. */
function shape(blob: Blob3D) {
  const [lo, step] = blob.at as [Three, Three];
  const real = (k: string) => blob[k] as Uint16Array;
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new BufferAttribute(
      Float32Array.from(real("P"), (v, i) => (lo[i % 3] ?? 0) + v * (step[i % 3] ?? 0)),
      3,
    ),
  );
  g.setAttribute("normal", new BufferAttribute(blob.N as Int8Array, 3, true));
  g.setAttribute("out3", new BufferAttribute(blob.O as Int8Array, 3, true));
  g.setAttribute("uv", new BufferAttribute(real("U"), 2, true));
  g.setAttribute("skinIndex", new BufferAttribute(blob.J as Uint8Array, 4));
  g.setAttribute("skinWeight", new BufferAttribute(blob.W as Uint8Array, 4, true));
  g.setAttribute(
    "pen",
    new BufferAttribute(
      Float32Array.from(blob.L as Uint8Array, (v) => v / 200),
      1,
    ),
  );
  g.setAttribute("near", new BufferAttribute(blob.A as Uint8Array, 1, true));
  g.setIndex(new BufferAttribute(real("I"), 1));
  if (blob.G) g.setAttribute("lamp", new BufferAttribute(blob.G as Uint8Array, 1, true));
  return g;
}
/** What everything in the city is painted with: the body, and the line of the pen around it. */
export function paints(
  map: Texture,
  air: Evening,
  { grain = 17, rim = 0.55, gloss = 0, line = 0.011, edge, lamps = false }: Brush,
) {
  const body = new ShaderMaterial({
    uniforms: {
      ...air,
      edge: edge ? { value: edge } : air.edge,
      map: { value: map },
      grain: { value: grain },
      rim: { value: rim },
      gloss: { value: gloss },
    },
    defines: lamps ? { LIT: "" } : {},
    vertexShader: BODY_V,
    fragmentShader: BODY_F,
    side: FrontSide,
  });
  const pen = new ShaderMaterial({
    uniforms: { ...air, thick: { value: line }, ink: { value: new Color(0.055, 0.045, 0.085) } },
    vertexShader: LINE_V,
    fragmentShader: LINE_F,
    side: BackSide,
  });
  return [body, pen] as const;
}
/** One figure on its skeleton: who moves it turns the bones, which all look straight on when it stands. */
export class Folk {
  readonly group = new Group();
  readonly bones = new Map<string, Bone>();
  readonly rest = new Map<string, Vector3>();
  readonly tall: number;
  readonly #made: { dispose(): void }[] = [];
  readonly skeleton: Skeleton;
  constructor(blob: Blob3D, map: Texture, air: Evening, look: Look) {
    const { tall } = look;
    this.tall = tall;
    const g = shape(blob);
    const all = blob.bones as [string, number, Three][];
    const list = all.map(([name, on, at]) => {
      const b = new Bone();
      b.name = name;
      const p = all[on]?.[2] ?? [0, 0, 0];
      b.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2]);
      this.bones.set(name, b);
      this.rest.set(name, b.position.clone());
      return b;
    });
    list.forEach((b, i) => {
      const on = list[all[i]?.[1] ?? -1];
      (on ?? this.group).add(b);
    });
    this.skeleton = new Skeleton(
      list,
      all.map(([, , [x, y, z]]) => new Matrix4().makeTranslation(-x, -y, -z)),
    );
    const [body, pen] = paints(map, air, { ...look, lamps: !!blob.G });
    // The line around it may be made of fewer triangles: one only sees its edge.
    const less = g.clone();
    if (blob.F) less.setIndex(new BufferAttribute(blob.F as Uint16Array, 1));
    this.#made.push(less);
    for (const [m, shape] of [
      [body, g],
      [pen, less],
    ] as const) {
      const mesh = new SkinnedMesh(shape, m);
      if (m === body) mesh.layers.enable(WET);
      mesh.bind(this.skeleton, new Matrix4());
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.#made.push(m);
    }
    this.group.scale.setScalar(tall);
    this.#made.push(g, this.skeleton);
  }
  #face: ShaderMaterial | null = null;
  /** Puts a face on the head. */
  wear(face: Face, air: Evening) {
    const n = 18;
    const P: number[] = [];
    const N: number[] = [];
    const U: number[] = [];
    const I: number[] = [];
    const on = this.skeleton.bones.findIndex((b) => b.name === face.bone);
    const home = new Vector3().setFromMatrixPosition(this.skeleton.boneInverses[on] ?? new Matrix4());
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const [u, v] = [i / n, j / n];
        const [a, b] = [(u * 2 - 1) * face.wide, (v * 2 - 1) * face.wide];
        const d = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
        const q = d.map((x, k) => x / (face.size[k] ?? 1));
        const long = Math.hypot(...q);
        // It lies a hair above the head.
        d.forEach((x, k) => {
          P.push((face.at[k] ?? 0) + home.getComponent(k) + x * ((face.size[k] ?? 1) + 0.0016));
          N.push((q[k] ?? 0) / long);
        });
        U.push(u, v);
        if (i < n && j < n) {
          const o = j * (n + 1) + i;
          I.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1);
        }
      }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(P, 3));
    g.setAttribute("normal", new Float32BufferAttribute(N, 3));
    g.setAttribute("uv", new Float32BufferAttribute(U, 2));
    g.setIndex(I);
    const m = new ShaderMaterial({
      uniforms: { ...air, map: { value: face.map }, frame: { value: 0 } },
      vertexShader: FACE_V,
      fragmentShader: FACE_F,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    const mesh = new Mesh(g, m);
    mesh.layers.enable(WET);
    mesh.frustumCulled = false;
    this.bones.get(face.bone)?.add(mesh);
    this.#face = m;
    this.#made.push(g, m);
    return this;
  }
  glance(look: Glance) {
    if (this.#face?.uniforms.frame) this.#face.uniforms.frame.value = look;
  }
  /** Everyone back to how they were made, before the next pose. */
  straight() {
    for (const [name, b] of this.bones) {
      b.rotation.set(0, 0, 0);
      const at = this.rest.get(name);
      if (at) b.position.copy(at);
    }
  }
  /** Turns a bone, in radians: forward and back, around, and to the side. */
  bend(name: string, x: number, y = 0, z = 0) {
    const b = this.bones.get(name);
    if (b) b.rotation.set(b.rotation.x + x, b.rotation.y + y, b.rotation.z + z, "YXZ");
  }
  dispose() {
    for (const m of this.#made) m.dispose();
  }
}
type Place = { at: Three; turn?: Three; size?: number | Three; tint?: Color };
/** What a street is built of: one file with many things in it, and each of them stands in as many places as one likes. */
export class Things {
  readonly group = new Group();
  readonly #g: BufferGeometry;
  readonly #names: Record<string, [number, number]>;
  readonly #far: { index: BufferAttribute; names: Record<string, [number, number]> } | null;
  readonly #paint: readonly ShaderMaterial[];
  readonly #made: { dispose(): void }[] = [];
  constructor(blob: Blob3D, map: Texture, air: Evening, brush: Brush) {
    this.#g = shape(blob);
    this.#names = blob.things as Record<string, [number, number]>;
    this.#far = blob.F
      ? {
          index: new BufferAttribute(blob.F as Uint16Array, 1),
          names: blob.far as Record<string, [number, number]>,
        }
      : null;
    this.#paint = paints(map, air, { ...brush, lamps: !!blob.G });
    this.#made.push(this.#g, ...this.#paint);
  }
  /**
   * Puts a thing in all of these places, in two draws: its body and its line. `far`: one never comes close to it, and `mid`:
   * one sees it from across the street.
   */
  put(
    name: string,
    places: readonly Place[],
    { on = this.group, far = false }: { on?: Object3D; far?: boolean | "mid" } = {},
  ) {
    const at = new Vector3();
    const shapeOf = (few: boolean | "mid") => {
      const key = few === "mid" ? `mid ${name}` : name;
      const less = few && this.#far?.names[key] ? this.#far : null;
      const [from, count] = (less?.names ?? this.#names)[less ? key : name] ?? [0, 0];
      const g = new BufferGeometry();
      for (const [k, a] of Object.entries(this.#g.attributes)) g.setAttribute(k, a);
      g.setIndex(less?.index ?? this.#g.index);
      g.setDrawRange(from, count);
      // Its points are in a file with all the others, so only those that it uses say how far it reaches.
      const [P, I] = [g.getAttribute("position"), g.index];
      let wide = 0;
      for (let i = from; I && i < from + count; i++)
        wide = Math.max(wide, at.fromBufferAttribute(P, I.getX(i)).length());
      g.boundingSphere = new Sphere(new Vector3(), wide + 0.05);
      this.#made.push(g);
      return g;
    };
    const g = shapeOf(far);
    const [o, e] = [new Object3D(), new Color(1, 1, 1)];
    o.rotation.order = "YXZ";
    const both = this.#paint.map((m) => new InstancedMesh(g, m, places.length));
    places.forEach(({ at: spot, turn = [0, 0, 0], size = 1, tint }, i) => {
      o.position.set(...spot);
      o.rotation.set(...turn);
      if (typeof size === "number") o.scale.setScalar(size);
      else o.scale.set(...size);
      o.updateMatrix();
      for (const m of both) m.setMatrixAt(i, o.matrix);
      both[0]?.setColorAt(i, tint ?? e);
    });
    both[0]?.layers.enable(WET);
    for (const m of both) {
      m.computeBoundingSphere();
      on.add(m);
      this.#made.push(m);
    }
    return both;
  }
  dispose() {
    for (const m of this.#made) m.dispose();
  }
}
/** Brings the shape of someone. The painting comes with the other pictures of the place. */
export const figure = async (url: string, count?: (n: number) => void, signal?: AbortSignal) =>
  unpack(await bytes(url, count, signal));
