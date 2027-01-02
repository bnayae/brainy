import * as T from "three";
import { R } from "../town/globe/ball";
import type { measured } from "./lines";

/** What a way looks like: one that was travelled is golden, and each vehicle has a line of its own. */
export type Look = "gold" | "ship" | "train" | "car";
const KIND: Record<Look, number> = { gold: 0, ship: 1, train: 2, car: 3 };
/** How wide it is, in pixels of the page. */
const WIDE: Record<Look, number> = { gold: 6.5, ship: 7, train: 6.5, car: 6.5 };
/** The railway and the road lie close to each other, so each of them keeps to its own side: so many pixels aside. */
const ASIDE: Record<Look, number> = { gold: 0, ship: 0, train: 3.8, car: -3.8 };

// Each piece knows also the point before it and the one after, so that two pieces meet in one edge, without a gap or a corner.
const vertexShader = `attribute vec3 o,a,b,c;attribute vec2 along;uniform vec2 size;uniform float wide,px,side,whole;varying float across,d,w,f;
vec4 at(vec3 v){return projectionMatrix*viewMatrix*modelMatrix*vec4(v*${(R * 1.004).toFixed(4)},1.);}
vec2 way(vec2 v){float l=length(v);return l>1e-4?v/l:vec2(0.);}
void main(){vec3 n=normalize(mat3(modelMatrix)*a);
 if(dot(n,normalize(cameraPosition-(modelMatrix*vec4(a*${(R * 1.004).toFixed(4)},1.)).xyz))<.06){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec4 O=at(o),A=at(a),B=at(b),C=at(c);vec2 s=size*.5,p=A.xy/A.w*s,q=B.xy/B.w*s,t=way(q-p),u=way(p-O.xy/O.w*s),v=way(C.xy/C.w*s-q);
 bool from=position.x<.5;t=way(from?t+u:t+v);
 w=wide+2.;across=position.y*w*.5;float l=mix(along.x,along.y,position.x);d=l*px;f=length(q-p)/max(1e-4,(along.y-along.x)*px);
 float keep=smoothstep(0.,.07,min(l,whole-l));
 vec4 g=from?A:B;g.xy+=vec2(-t.y,t.x)*(position.y*w*.5+side*keep)*g.w/s;gl_Position=g;}`;
// A dark edge keeps it apart from the land and from the sea. The distances are in pixels of the screen. `f` is how much shorter
// the way looks where the globe turns away: marks come closer there, and stay round.
const fragmentShader = `uniform float kind,part,whole,px,lit,show,one;varying float across,d,w,f;
float s(float e,float x){return smoothstep(.7,-.7,(x-e)*min(one,2.));}
float near(float g,float each){return abs(fract(g/each)-.5)*each*min(f,1.);}
void main(){float x=abs(across)/one,g=d/one,a=0.,h=w*.5/one-1.;vec3 c=vec3(1.);vec3 ink=vec3(.06,.09,.2),sun=vec3(1.,.83,.36);
 if(d>part*whole*px)discard;
 if(kind<.5){a=s(h,x);c=mix(ink,mix(sun,vec3(1.,.97,.78),s(.7,x)),s(h-1.2,x));}
 else{vec3 on=mix(vec3(1.),sun,lit);
  if(kind<1.5){float r=length(vec2(near(g,7.5),x));a=s(3.4,r);c=mix(ink,on,s(2.2,r));}
  else if(kind<2.5){float t=near(g,4.5),y=abs(x-1.3),b=max(s(.4,t)*s(2.9,x),s(.38,y)),k=max(s(1.1,t)*s(3.6,x),s(2.3,x));a=k;c=mix(ink,on,b);}
  else{a=s(h,x);c=mix(ink,on,s(h-1.2,x));}
  a*=mix(.9,1.,lit);}
 gl_FragColor=vec4(c,a*show);}`;

/** A way on the globe, as sharp as the screen is. */
export class Ribbon {
  readonly mesh: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
  readonly look: Look;
  readonly #u;
  constructor(way: ReturnType<typeof measured>, look: Look) {
    this.look = look;
    const g = new T.InstancedBufferGeometry();
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0], 3),
    );
    const all: number[] = [];
    for (let i = 1; i < way.at.length; i++) {
      const [a, b] = [way.at[i - 1], way.at[i]] as [T.Vector3, T.Vector3];
      for (const p of [way.at[i - 2] ?? a, a, b, way.at[i + 1] ?? b]) all.push(...p.toArray());
      all.push(way.far[i - 1] ?? 0, way.far[i] ?? 0);
    }
    const buffer = new T.InstancedInterleavedBuffer(new Float32Array(all), 14);
    for (const [i, name] of ["o", "a", "b", "c"].entries())
      g.setAttribute(name, new T.InterleavedBufferAttribute(buffer, 3, i * 3));
    g.setAttribute("along", new T.InterleavedBufferAttribute(buffer, 2, 12));
    g.instanceCount = all.length / 14;
    this.#u = {
      size: { value: new T.Vector2(1, 1) },
      wide: { value: 1 },
      side: { value: 0 },
      px: { value: 1 },
      one: { value: 1 },
      kind: { value: KIND[look] },
      part: { value: 1 },
      whole: { value: way.long },
      lit: { value: 0 },
      show: { value: 0 },
    };
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: this.#u,
        vertexShader,
        fragmentShader,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = look === "gold" ? 3 : 2;
  }
  /** `radian`: pixels of the page for one on the globe. */
  size([w, h, pixels]: readonly [number, number, number], radian: number) {
    const u = this.#u;
    u.size.value.set(w * pixels, h * pixels);
    u.one.value = pixels;
    u.wide.value = WIDE[this.look] * pixels;
    u.side.value = ASIDE[this.look] * pixels;
    u.px.value = radian * pixels;
  }
  set part(v: number) {
    this.#u.part.value = v;
  }
  set lit(v: number) {
    this.#u.lit.value = v;
  }
  get lit() {
    return this.#u.lit.value;
  }
  set show(v: number) {
    this.#u.show.value = v;
    this.mesh.visible = v > 0.01;
  }
  get show() {
    return this.#u.show.value;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
