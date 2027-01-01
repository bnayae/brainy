import * as T from "three";
import { Model } from "./goods";
import type { Shelf } from "./models";

export const { smoothstep: soft, lerp } = T.MathUtils;
export const DEG = Math.PI / 180;
export const QUAD =
  "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
export const INK = "vec3(.17,.1,.08)";
/** Comes, goes a little too far, and settles. */
export const springs = (k: number, from: number, to: number) => {
  const t = T.MathUtils.clamp((k - from) / (to - from), 0, 1);
  return t === 0 ? 0 : 1 - Math.cos(t * 7.5) * (1 - t) ** 2.2;
};

/** A model that stands on its foot and is so big, in metres. */
export class Thing {
  readonly mesh = new T.Group();
  readonly model = new Model();
  readonly #id: string;
  readonly #size: number;
  readonly #by: "x" | "y" | "z";

  constructor(id: string, size: number, by: "x" | "y" | "z" = "y") {
    this.#id = id;
    this.#size = size;
    this.#by = by;
    this.mesh.add(this.model.mesh);
  }
  lay({ shapes, painting }: Shelf) {
    const shape = shapes.get(this.#id);
    if (!shape) return;
    const size = this.model.lay(shape, painting);
    const k = this.#size / size[this.#by];
    this.model.mesh.scale.setScalar(k);
    this.model.mesh.position.y = (size.y * k) / 2;
  }
}
/** Where somebody stands at it, from its middle, and which way they look: 0 is to whoever plays. */
export type Stand = readonly [x: number, z: number, looks?: number];

/** Something that happens to a thing, at some moment between before and after. The same one is there at each of the times. */
export abstract class Happens {
  readonly group = new T.Group();
  /** From 0, before it, to 1, when it is over. */
  much = 0;
  /** So much of it has happened while it is happening. */
  abstract readonly runs: number;
  /** How long it takes, in seconds. */
  readonly lasts: number = 2.2;
  /** It is about to happen, and one sees it. */
  edge = false;
  /** It is happening, on and on. */
  goes = false;
  /** Something else is looked at. */
  pale = false;
  /** How many do it. */
  many = 1;
  /** Where the mouth of each of them is. */
  readonly mouths = [new T.Vector3(), new T.Vector3()] as const;
  protected t = 0;
  protected readonly gone = { value: 0 };
  readonly #things: Thing[] = [];

  constructor() {
    this.group.visible = false;
  }
  protected thing(id: string, size: number, by: "x" | "y" | "z" = "y") {
    const thing = new Thing(id, size, by);
    this.#things.push(thing);
    this.group.add(thing.mesh);
    return thing;
  }
  lay(shelf: Shelf) {
    for (const t of this.#things) t.lay(shelf);
  }
  /** Where they stand who do it. */
  abstract stands(many: number): readonly Stand[];
  /** Where a hand of one of them is now, in the street, or nowhere. */
  abstract hand(which: number, to: T.Vector3): T.Vector3 | null;
  /** From its middle, where the clock of before or after hangs, when all of them are seen. */
  clock(_back: boolean): readonly [x: number, y: number] {
    return [0, 1.95];
  }
  protected abstract moves(dt: number): void;
  step(dt: number, calm: boolean) {
    this.t += calm ? dt * 0.3 : dt;
    this.gone.value += ((this.pale ? 1 : 0) - this.gone.value) * (calm ? 1 : 1 - Math.exp(-dt * 6));
    this.moves(dt);
    this.group.updateMatrixWorld();
    for (const t of this.#things) t.model.pale.value = this.gone.value;
  }
  protected world(at: readonly [x: number, y: number, z: number], to: T.Vector3) {
    return this.group.localToWorld(to.set(...at));
  }
  dispose() {
    this.group.traverse((o) => {
      if (o instanceof T.Mesh && o.userData.own) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
}
/** A shape of one's own, which is let go of with the scene. */
export function own<M extends T.Material>(geometry: T.BufferGeometry, material: M) {
  const mesh = new T.Mesh(geometry, material);
  mesh.userData.own = true;
  return mesh;
}

/** What was spilled or rained, on the ground. It grows with `much`. */
export function pool(kind: "milk" | "water", pale: T.IUniform<number>, time: T.IUniform<number>) {
  const u = { much: { value: 0 }, pale, t: time, water: { value: kind === "water" ? 1 : 0 } };
  const mesh = own(
    new T.PlaneGeometry(1.9, 1.5).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      uniforms: u,
      vertexShader: QUAD,
      fragmentShader: `uniform float much,pale,t,water;varying vec2 q;
float drop(vec2 p,vec2 at,float r){return length(p-at)-r*smoothstep(.55,.9,much);}
void main(){vec2 p=(q-.5)*2.;float g=atan(p.y,p.x),r=much*(.72+.085*sin(g*3.+.6)+.05*sin(g*5.+2.)+.03*sin(g*8.));
 float d=length(p)-r;d=min(d,min(drop(p,vec2(.86,.34),.06),min(drop(p,vec2(-.8,-.52),.05),drop(p,vec2(.52,-.82),.045))));
 float f=fwidth(d)+.002,a=smoothstep(f,-f,d)*smoothstep(0.,.06,much);
 vec3 c=mix(vec3(.84,.87,.94),vec3(1.,.995,.965),smoothstep(-.045,-.07,d));
 c=mix(${INK}*1.6,c,smoothstep(-.012,-.03,d));
 float shine=smoothstep(.02,-.02,abs(length((p-vec2(-.1,.12))*vec2(1.,1.5))-r*.52)-.018)*step(0.,p.y-.05)*step(p.x,.1);
 c=mix(c,vec3(.9,.93,.98),shine);
 vec3 w=mix(vec3(.2,.42,.62),vec3(.42,.68,.86),smoothstep(-.5,.5,p.y+.25*sin(p.x*5.)));
 for(int i=0;i<3;i++){float n=float(i),k=fract(t*.7+n*.37);vec2 o=vec2(sin(n*2.4+1.)*.4,cos(n*4.1)*.35);w+=.28*(1.-k)*smoothstep(.025,0.,abs(length((p-o)*vec2(1.,1.25))-k*.3));}
 w=mix(vec3(.1,.2,.32),w,smoothstep(-.012,-.03,d))+shine*.3;
 c=mix(c,w,water);
 a*=(1.-.55*pale)*mix(1.,.86,water);gl_FragColor=vec4(c*a,a);}`,
    }),
  );
  mesh.position.y = 0.02;
  mesh.renderOrder = 2;
  return { mesh, much: u.much };
}
