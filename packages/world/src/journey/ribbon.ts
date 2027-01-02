import * as T from "three";
import { R } from "../town/globe/ball";
import type { measured } from "./lines";

/** What a way looks like: one that was travelled is golden, and each vehicle has a line of its own. */
export type Look = "gold" | "ship" | "train" | "car";
const KIND: Record<Look, number> = { gold: 0, ship: 1, train: 2, car: 3 };
/** How wide it is, in pixels of the page. */
const WIDE: Record<Look, number> = { gold: 7, ship: 8, train: 10, car: 7 };

const vertexShader = `attribute vec3 a,b;attribute vec2 along;uniform vec2 size;uniform float wide,px;varying float across,d,w;
void main(){float k=${(R * 1.004).toFixed(4)};vec4 A=modelMatrix*vec4(a*k,1.),B=modelMatrix*vec4(b*k,1.);vec3 n=normalize(mat3(modelMatrix)*a);
 if(dot(n,normalize(cameraPosition-A.xyz))<.06){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec4 p=projectionMatrix*viewMatrix*A,q=projectionMatrix*viewMatrix*B;vec2 u=p.xy/p.w*size,v=q.xy/q.w*size,t=v-u;float l=length(t);t=l>1e-4?t/l:vec2(1.,0.);
 w=wide+2.;across=position.y*w*.5;d=mix(along.x,along.y,position.x)*px;
 vec4 o=position.x<.5?p:q;o.xy+=(vec2(-t.y,t.x)*position.y*.5+t*(position.x-.5)*.35)*w*o.w*2./size;gl_Position=o;}`;
// A dark edge keeps it apart from the land and from the sea. The distances are in pixels of the screen.
const fragmentShader = `uniform float kind,part,whole,px,lit,show,one;varying float across,d,w;
float s(float e,float x){return smoothstep(.7,-.7,x-e);}
void main(){float x=abs(across)/one,g=d/one,a=0.,h=w*.5/one-1.;vec3 c=vec3(1.);vec3 ink=vec3(.06,.09,.2),sun=vec3(1.,.83,.36);
 if(d>part*whole*px)discard;
 if(kind<.5){a=s(h,x);c=mix(ink,mix(sun,vec3(1.,.97,.78),s(.7,x)),s(h-1.5,x));}
 else{vec3 on=mix(vec3(1.),sun,lit);
  if(kind<1.5){vec2 q=vec2((fract(g/8.5)-.5)*8.5,x);float r=length(q);a=s(3.5,r);c=mix(ink,on,s(2.1,r));}
  else if(kind<2.5){float t=abs((fract(g/6.5)-.5)*6.5),tie=s(.9,t)*s(4.4,x),rail=s(1.1,abs(x-2.2)),b=max(tie,rail);a=max(s(5.2,x)*.62,b);c=mix(ink,on,b);}
  else{float t=s(.8,x)*step(.45,fract(g/9.));a=s(h,x);c=mix(ink,mix(on,ink,t),s(h-1.3,x));}
  a*=mix(.86,1.,lit);}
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
      all.push(...a.toArray(), ...b.toArray(), way.far[i - 1] ?? 0, way.far[i] ?? 0);
    }
    const buffer = new T.InstancedInterleavedBuffer(new Float32Array(all), 8);
    g.setAttribute("a", new T.InterleavedBufferAttribute(buffer, 3, 0));
    g.setAttribute("b", new T.InterleavedBufferAttribute(buffer, 3, 3));
    g.setAttribute("along", new T.InterleavedBufferAttribute(buffer, 2, 6));
    g.instanceCount = all.length / 8;
    this.#u = {
      size: { value: new T.Vector2(1, 1) },
      wide: { value: 1 },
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
