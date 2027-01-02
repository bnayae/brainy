import * as T from "three";
import type { Part } from "../town/data";
import { FILM, type Lights, MIST } from "./light";
import type { HallName } from "./place";

/** A part with its normals, which came as a part of their own. */
export function shaped(parts: readonly Part[], name: string) {
  const find = (n: string) => {
    const p = parts.find((q) => q.name === n);
    if (!p) throw new Error(`The mine has no ${n}`);
    return p;
  };
  const p = find(name);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(p.xyz, 3));
  g.setAttribute("normal", new T.BufferAttribute(find(`${name}-way`).xyz, 3));
  g.setAttribute("uv", new T.BufferAttribute(p.uv, 2));
  g.setAttribute("shade", new T.BufferAttribute(p.shade, 1, true));
  g.setIndex(new T.BufferAttribute(p.index, 1));
  return g;
}

const vertex = /* glsl */ `attribute float shade;varying vec3 P,N;varying vec2 q;varying float M;
void main(){vec4 w=modelMatrix*vec4(position,1.);P=w.xyz;N=normal;q=vec2(uv.x,1.-uv.y);M=shade;gl_Position=projectionMatrix*viewMatrix*w;}`;
/** How much of every light reaches this point: written as c = sqrt(v / (v + 1)). */
const LIT = /* glsl */ `
uniform sampler2D la,lb,paint;uniform vec3 lights[6];uniform float open,door;
vec3 spread(vec3 c){c*=c;return c/(1.004-c);}
vec3 a_,b_;
vec3 lit(){a_=spread(texture2D(la,q).rgb);b_=spread(texture2D(lb,q).rgb);
 // What the fire behind the door sends into the hall comes through it.
 b_.r*=mix(1.,mix(.10,1.,max(open,smoothstep(-7.2,-7.9,P.z))),door);
 return a_.r*lights[0]+a_.g*lights[1]+a_.b*lights[2]+b_.r*lights[3]+b_.g*lights[4]+b_.b*lights[5];}`;

const rock = /* glsl */ `precision highp float;varying vec3 P,N;varying vec2 q;varying float M;uniform sampler2D grain;uniform vec3 shaft;${LIT}${FILM}${MIST}
void main(){vec3 n=normalize(N),w=abs(n),dx=dFdx(P),dy=dFdy(P),V=cameraPosition-P;float far=length(V);V/=far;
 // Close to it one sees the grain of the stone, from the side that it looks to.
 vec2 s,sx,sy;vec3 u,v;
 if(w.y>w.x&&w.y>w.z){s=P.xz;sx=dx.xz;sy=dy.xz;u=vec3(1,0,0);v=vec3(0,0,1);}
 else if(w.x>w.z){s=P.zy;sx=dx.zy;sy=dy.zy;u=vec3(0,0,1);v=vec3(0,1,0);}
 else{s=P.xy;sx=dx.xy;sy=dy.xy;u=vec3(1,0,0);v=vec3(0,1,0);}
 vec3 g=textureGrad(grain,s*.62,sx*.62,sy*.62).rgb*.65+textureGrad(grain,s*2.3+.37,sx*2.3,sy*2.3).rgb*.35;
 vec2 lean=(g.gb-.5)*2.;
 vec3 c=texture2D(paint,q).rgb;c*=c;
 c*=.42+1.16*g.r;
 vec3 l=lit();
 // What is turned to the light is brighter: the light comes mostly from above and from the middle of the hall.
 n=normalize(n+(u*lean.x+v*lean.y)*.55);
 vec3 mid=normalize(vec3(0.,4.,-1.)-P);
 l*=clamp(1.+1.5*(dot(n,mid)-dot(normalize(N),mid)),.35,1.9);
 c*=l;
 // Damp stone shines a little under the shaft, and beside the lamps.
 vec3 r=reflect(-V,n);
 vec3 to=normalize(shaft-P);
 float wet=pow(max(dot(r,to),0.),18.)*.9+pow(max(dot(r,mid),0.),9.)*.10;
 c+=wet*(a_.r*lights[0]*.10+a_.g*lights[1]*.05+b_.r*lights[3]*.05+b_.g*lights[4]*.05)*(.35+1.3*g.r);
 gl_FragColor=vec4(film(misty(c,far)),1.);}`;

const things = /* glsl */ `precision highp float;varying vec3 P,N;varying vec2 q;varying float M;uniform vec3 shaft;${LIT}${FILM}${MIST}
void main(){vec3 n=normalize(N),V=cameraPosition-P;float far=length(V);V/=far;
 vec3 c=texture2D(paint,q).rgb;c*=c;vec3 l=lit();
 vec3 d=c*l;
 if(M>.1){
  // Iron and bronze: a dark body, and the lamps of the hall on it as soft streaks.
  vec3 r=reflect(-V,n);
  float up=r.y*.5+.5;
  float band=smoothstep(.52,.60,up)*smoothstep(.80,.66,up)+.35*smoothstep(.1,.0,abs(up-.38));
  float cold=pow(max(dot(r,normalize(shaft-P)),0.),10.);
  vec3 around=l*(.25+2.6*band*band)+a_.r*lights[0]*cold*2.2;
  d=mix(d,c*around*1.35+pow(1.-max(dot(n,V),0.),4.)*l*.16,M);
 }else{float e=pow(1.-max(dot(n,V),0.),3.);d+=l*c*e*.25;}
 gl_FragColor=vec4(film(misty(d,far)),1.);}`;

/** One hall: the stone, and what stands in it. Its light was worked out before, one lamp after the other. */
export class Hall {
  readonly group = new T.Group();
  /** The cage of the lift stays while the hall goes up past it. */
  readonly lift = new T.Group();
  readonly #materials: T.ShaderMaterial[];

  constructor(
    name: HallName,
    parts: readonly Part[],
    tex: Record<string, T.Texture>,
    lights: Lights,
    lift: { x: number; z: number },
  ) {
    const { grain } = tex;
    if (grain) grain.wrapS = grain.wrapT = T.RepeatWrapping;
    const shaft = new T.Vector3(lift.x, 9, lift.z);
    if (name === "air") shaft.set(-3, 9, -3.4);
    const wears = (kind: "rock" | "things") =>
      new T.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: kind === "rock" ? rock : things,
        side: kind === "rock" ? T.FrontSide : T.DoubleSide,
        uniforms: {
          la: { value: tex[`${name}-${kind}-a`] },
          lb: { value: tex[`${name}-${kind}-b`] },
          paint: { value: tex[`${name}-${kind}`] },
          grain: { value: grain },
          lights: lights.of(name),
          open: lights.open,
          door: { value: name === "air" ? 1 : 0 },
          shaft: { value: shaft },
        },
      });
    const [stone, wood] = [wears("rock"), wears("things")];
    this.#materials = [stone, wood];
    const all = shaped(parts, `${name}-things`);
    const [inside, rest] = split(
      all,
      ([x, y, z]) => Math.abs(z - lift.z) < 1.35 && Math.abs(x) > (y < 0.25 ? 6.02 : 5.72) && y > -1,
    );
    // What is behind the arches is drawn only by whoever looks there.
    const [deep, front] = split(rest, ([, , z]) => z < -8.3);
    this.group.add(
      ...[deep, front].map((g) => new T.Mesh(g, wood)),
      new T.Mesh(shaped(parts, `${name}-rock`), stone),
    );
    this.lift.add(new T.Mesh(inside, wood));
  }
  get visible() {
    return this.group.visible;
  }
  set visible(on: boolean) {
    this.group.visible = on;
    this.lift.visible = on;
  }
  dispose() {
    for (const m of this.#materials) m.dispose();
    for (const g of [this.group, this.lift]) g.traverse((o) => o instanceof T.Mesh && o.geometry.dispose());
  }
}
const at = new T.Vector3();
/** The same points, and the triangles in two halves. */
function split(g: T.BufferGeometry, is: (middle: [number, number, number]) => boolean) {
  const index = g.getIndex() as T.BufferAttribute;
  const p = g.getAttribute("position");
  const halves: [number[], number[]] = [[], []];
  for (let i = 0; i < index.count; i += 3) {
    const three = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const middle = [0, 1, 2].map((k) => three.reduce((s, v) => s + p.getComponent(v, k) / 3, 0));
    halves[is(middle as [number, number, number]) ? 0 : 1].push(...three);
  }
  return halves.map((ix) => {
    const half = new T.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) half.setAttribute(k, a);
    half.setIndex(ix);
    // Its points are those of the whole, so how far it reaches is asked only of its own.
    const box = new T.Box3();
    for (const i of ix) box.expandByPoint(at.fromBufferAttribute(p, i));
    half.boundingSphere = box.getBoundingSphere(new T.Sphere());
    return half;
  }) as [T.BufferGeometry, T.BufferGeometry];
}
