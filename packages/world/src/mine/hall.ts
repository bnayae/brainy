import * as T from "three";
import type { Part } from "../town/data";
import { CASTS, type Casts } from "./casts";
import { BRUSH, FILM, type Lights, MIST } from "./light";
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

const vertex = /* glsl */ `attribute float shade;uniform vec4 lamps[8];varying vec3 P,N,to;varying vec2 q;varying float M;
void main(){vec4 w=modelMatrix*vec4(position,1.);P=w.xyz;N=normal;q=vec2(uv.x,1.-uv.y);M=shade;to=vec3(0.,.01,0.);
 // Which way most of the lamps' light comes from.
 for(int i=0;i<8;i++){if(lamps[i].w<-.5)break;vec3 d=lamps[i].xyz-P;float f=dot(d,d)+.3;to+=d/(f*f);}
 gl_Position=projectionMatrix*viewMatrix*w;}`;
/** How much of every light reaches this point: written as c = sqrt(v / (v + 1)). */
const LIT = /* glsl */ `
uniform sampler2D la,lb,paint;uniform vec3 lights[6];uniform float open,door;
vec3 spread(vec3 c){c*=c;return c/(1.004-c);}
vec3 a_,b_;
vec3 lit(){a_=spread(texture2D(la,q).rgb);b_=spread(texture2D(lb,q).rgb);
 // What the fire behind the door sends into the hall comes through it.
 b_.r*=mix(1.,mix(.10,1.,max(open,smoothstep(-7.2,-7.9,P.z))),door);
 return a_.r*lights[0]+a_.g*lights[1]+a_.b*lights[2]+b_.r*lights[3]+b_.g*lights[4]+b_.b*lights[5];}`;

const WATER = /* glsl */ `
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float soft2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
/** How much water stands at this point of the floor. */
float water(vec2 p){float k=soft2(p*.62+4.7)*.62+soft2(p*1.7+1.3)*.28+soft2(p*5.1)*.10;return smoothstep(.575,.625,k);}
/** What the water shows: the round sky at the top of the shaft, and every lamp as a long streak. */
vec3 mirror(vec3 p,vec3 v){
 vec2 w=vec2(soft2(p.xz*7.+time*.55),soft2(p.xz*7.-time*.5+9.))-.5;
 vec3 r=reflect(-v,normalize(vec3(w.x*.045,1.,w.y*.045)));float skin=.10+.90*pow(1.-max(v.y,0.),4.);
 vec3 o=vec3(.020,.024,.045);
 vec2 up=p.xz+r.xz*((shaft.y-p.y)/max(r.y,.05))-shaft.xz;
 o+=lights[0]*(1.9*smoothstep(1.55,1.15,length(up))+.10*exp(-dot(up,up)*.05));
 for(int i=0;i<8;i++){if(lamps[i].w<-.5)break;vec3 d=lamps[i].xyz-p;float a=dot(d,r);if(a<0.)continue;
  vec3 e=d-r*a;e.y*=.34;float q=dot(e,e);o+=lights[int(lamps[i].w)]*(1.7*exp(-q*26.)+.16*exp(-q*2.2));}
 return o*skin*2.1;}`;

/**
 * Masses of rock, many times larger than the stones in them. Each is one broken side of the rock: it stands out by its own
 * measure and is turned its own way, so a lamp lights one and leaves the next one in the shade. `cut`: a small map of them.
 */
const MASSES = /* glsl */ `uniform sampler2D cut;varying vec3 to;
vec3 massive(vec2 p,bool side,vec3 n,float gl){
 vec4 m=texture2D(cut,(p+(gl-.38)*.8+(side?5.3:0.))*vec2(.045,.0625));
 vec3 turn=(side?vec3(0.,m.y-.5,m.x-.5):vec3(m.x-.5,m.y-.5,0.))*1.5,l=normalize(to);
 float on=dot(normalize(n+turn),l)-dot(n,l);
 vec3 c=mix(vec3(.62,.55,.80),vec3(1.42,1.28,1.12),.5+.5*clamp(on*1.9,-1.,1.))*(.86+.42*m.z);
 c*=1.+max(on,0.)*vec3(1.25,.90,.50);
 return c*mix(vec3(.36,.27,.42),vec3(1.),smoothstep(.03,.30,m.w));}`;
const SIDE = 256;
const CELLS = 8;
let cut: T.DataTexture | undefined;
/** Red and green: which way a mass is turned. Blue: how far it stands out. The last: how far the crack beside it is. */
export function masses() {
  if (cut) return cut;
  let seed = 7;
  const any = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const cells = Array.from({ length: CELLS * CELLS }, () => [any(), any(), any(), any(), any()] as const);
  const data = new Uint8Array(SIDE * SIDE * 4);
  for (let i = 0; i < SIDE * SIDE; i++) {
    const [x, y] = [((i % SIDE) * CELLS) / SIDE, (Math.floor(i / SIDE) * CELLS) / SIDE];
    let [near, next, is] = [9, 9, cells[0]];
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        const [cx, cy] = [Math.floor(x) + a, Math.floor(y) + b];
        const c = cells[((cy + CELLS) % CELLS) * CELLS + ((cx + CELLS) % CELLS)];
        if (!c) continue;
        const d = Math.hypot(cx + 0.12 + 0.76 * c[0] - x, cy + 0.12 + 0.76 * c[1] - y);
        if (d < near) [next, near, is] = [near, d, c];
        else if (d < next) next = d;
      }
    data.set(
      [is?.[2] ?? 0, is?.[3] ?? 0, is?.[4] ?? 0, Math.min(1, (next - near) * 1.5)].map((v) => v * 255),
      i * 4,
    );
  }
  cut = new T.DataTexture(data, SIDE, SIDE);
  cut.wrapS = cut.wrapT = T.RepeatWrapping;
  cut.minFilter = cut.magFilter = T.LinearFilter;
  cut.needsUpdate = true;
  return cut;
}

const rock = /* glsl */ `precision highp float;varying vec3 P,N;varying vec2 q;varying float M;uniform sampler2D stone,ground;uniform vec3 shaft;uniform vec4 lamps[8];uniform float time;${LIT}${FILM}${MIST}${BRUSH}${WATER}${MASSES}${CASTS}
void main(){vec3 n=normalize(N),w=abs(n),dx=dFdx(P),dy=dFdy(P),V=cameraPosition-P;float far=length(V);V/=far;
 // The stone is painted, as all of the world is: every side of it has the painting that looks at it.
 float flat_=smoothstep(.62,.80,w.y);bool side=w.x>w.z;vec2 e=vec2(side?P.z:P.x,-P.y)*vec2(.16,.18),t=P.xz*(P.y<1.?.22:.16);
 vec3 wallc=textureGrad(stone,e,vec2(side?dx.z:dx.x,-dx.y)*vec2(.16,.18),vec2(side?dy.z:dy.x,-dy.y)*vec2(.16,.18)).rgb;
 vec3 over=P.y<1.?textureGrad(ground,t,dx.xz*.22,dy.xz*.22).rgb*1.18:textureGrad(stone,t,dx.xz*.16,dy.xz*.16).rgb;
 vec3 g=mix(wallc,over,flat_);
 // Further off it is quieter, so that one looks at what matters.
 g=mix(g,mix(vec3(.385,.335,.35),vec3(.40,.37,.33),flat_),.14+.40*smoothstep(4.,12.,far));
 float gl=dot(g,vec3(.3,.59,.11));
 // The layers of the earth give it their colours, without their own edges.
 vec3 c=texture2D(paint,q,1.5).rgb;c*=c;float cl=dot(c,vec3(.3,.59,.11));
 c=g*g*mix(vec3(1.),c/max(cl,.02),.55)*mix(1.,cl/.16,.45)*2.75;
 vec3 l=brush(lit(),(gl-.38)*1.5);
 // The wall is made of great masses: the cracks between them are deep and violet, and a lamp lights the side that is turned
 // to it. Towards the roof it gets dark.
 float wall=1.-flat_*step(P.y,1.5);
 if(wall>.01)c*=mix(vec3(1.),massive(vec2(side?P.z:P.x,-P.y),side,n,gl)*mix(1.,.55,smoothstep(3.6,7.4,P.y)),wall);
 c*=l*cast_(P);
 vec3 mid=normalize(vec3(0.,4.,-1.)-P),r=reflect(-V,n),to=normalize(shaft-P);
 c+=pow(max(dot(r,to),0.),18.)*a_.r*lights[0]*.05*gl;
 // Here and there water stands between the stones, and in it one sees the shaft and the lamps once more.
 float pool=P.y<.16&&N.y>.8?water(P.xz):0.;
 if(pool>.001){vec3 m=mirror(P,V);c=mix(c,c*.42+m,pool);}
 gl_FragColor=vec4(film(misty(c,far)),1.);}`;

const things = /* glsl */ `precision highp float;varying vec3 P,N;varying vec2 q;varying float M;uniform vec3 shaft;${LIT}${FILM}${MIST}${BRUSH}${CASTS}
void main(){vec3 n=normalize(N),V=cameraPosition-P;float far=length(V);V/=far;
 vec3 c=texture2D(paint,q).rgb;c*=c;vec3 l=brush(lit(),dot(c,vec3(.6)))*cast_(P);
 vec3 d=c*l;
 if(M>.1){
  // Iron and bronze: a dark body, and the lamps of the hall on it as soft streaks.
  vec3 r=reflect(-V,n);
  float up=r.y*.5+.5;
  float band=smoothstep(.52,.60,up)*smoothstep(.80,.66,up)+.35*smoothstep(.1,.0,abs(up-.38));
  float cold=pow(max(dot(r,normalize(shaft-P)),0.),10.);
  vec3 around=l*(.25+2.6*band*band)+a_.r*lights[0]*cold*2.2;
  d=mix(d,c*around*1.35+pow(1.-max(dot(n,V),0.),4.)*l*.16,M);
  // The wheels keep the top of the rails bright, and along it lies the light of what is further on.
  float worn=step(.95,M)*step(P.y,.215)*step(.15,P.y),on=smoothstep(.5,.9,abs(n.y));
  float run=P.x+P.z,wear=.62+.20*sin(run*5.3+sin(run*1.7)*2.)+.18*sin(run*13.+sin(run*4.1)*1.5),near=length(P.xz-vec2(3.9,-12.8));
  vec3 steel=vec3(.30,.27,.29)*(l*.85+vec3(.060,.045,.050))*(.55+.8*wear)+vec3(1.,.66,.36)*wear*wear*(.030+.42*exp(-near*near*.16))*pow(1.-abs(dot(n,V)),1.5);
  d=mix(d,mix(vec3(.11,.070,.060)*(l+.10),steel,on),worn);
 }else{float e=pow(1.-max(dot(n,V),0.),3.);d+=l*c*e*.25;}
 gl_FragColor=vec4(film(misty(d,far)),1.);}`;

/** One hall: the stone, and what stands in it. Its light was worked out before, one lamp after the other. */
export class Hall {
  readonly group = new T.Group();
  /** The cage of the lift stays while the hall goes up past it. */
  readonly lift = new T.Group();
  readonly #materials: T.ShaderMaterial[];
  readonly #pieces: T.Mesh<T.BufferGeometry>[] = [];

  constructor(
    name: HallName,
    parts: readonly Part[],
    tex: Record<string, T.Texture>,
    lights: Lights,
    lift: { x: number; z: number },
    casts: Casts,
  ) {
    const { stone: painted, floor } = tex;
    for (const t of [painted, floor]) if (t) t.wrapS = t.wrapT = T.RepeatWrapping;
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
          stone: { value: painted },
          cut: { value: masses() },
          ground: { value: floor },
          lights: lights.of(name),
          open: lights.open,
          door: { value: name === "air" ? 1 : 0 },
          shaft: { value: shaft },
          time: lights.time,
          lamps: { value: lights.mirrored(name) },
          ...casts.uniforms,
        },
      });
    const [stone, wood] = [wears("rock"), wears("things")];
    this.#materials = [stone, wood];
    // In pieces, from the deep to the front and from side to side, and only those that are in the picture are drawn.
    const piece = (x: number, z: number) =>
      (z < -8.3 ? 0 : z < -4.6 ? 1 : z < 0.5 ? 2 : 3) * 3 + (x < -1.4 ? 0 : x < 2.2 ? 1 : 2);
    const LIFT = 12;
    const isLift = (x: number, y: number, z: number) =>
      Math.abs(z - lift.z) < 1.35 && Math.abs(x) > (y < 0.25 ? 6.3 : 5.72) && y > -1;
    const stands = apart(shaped(parts, `${name}-things`), LIFT + 1, (x, y, z) =>
      isLift(x, y, z) ? LIFT : piece(x, z),
    );
    const inside = stands.pop();
    for (const [all, m] of [
      [stands, wood],
      [apart(shaped(parts, `${name}-rock`), LIFT, (x, _, z) => piece(x, z)), stone],
    ] as const)
      for (const one of all) {
        if (!one) continue;
        const mesh = new T.Mesh(one, m);
        mesh.frustumCulled = false;
        this.#pieces.push(mesh);
      }
    this.group.add(...this.#pieces);
    if (inside) this.lift.add(new T.Mesh(inside, wood));
  }
  /** Only what is in the picture is drawn. */
  seen(camera: T.PerspectiveCamera) {
    sight.setFromProjectionMatrix(space.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const p of this.#pieces) {
      const box = p.geometry.boundingBox;
      p.visible = !box || sight.intersectsBox(where.copy(box).translate(this.group.getWorldPosition(at)));
    }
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
const where = new T.Box3();
const sight = new T.Frustum();
const space = new T.Matrix4();
/** The same points, and the triangles in `many` pieces: `which` says to which of them the middle of a triangle belongs. */
function apart(g: T.BufferGeometry, many: number, which: (x: number, y: number, z: number) => number) {
  const index = (g.getIndex() as T.BufferAttribute).array;
  const p = g.getAttribute("position").array;
  const lists = Array.from({ length: many }, (): number[] => []);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] as number, index[i + 1] as number, index[i + 2] as number];
    const mid = (k: number) =>
      ((p[a * 3 + k] as number) + (p[b * 3 + k] as number) + (p[c * 3 + k] as number)) / 3;
    lists[which(mid(0), mid(1), mid(2))]?.push(a, b, c);
  }
  return lists.map((ix) => {
    if (!ix.length) return null;
    const one = new T.BufferGeometry();
    for (const [k, a] of Object.entries(g.attributes)) one.setAttribute(k, a);
    one.setIndex(ix);
    // Its points are those of the whole, so how far it reaches is asked only of its own.
    const box = new T.Box3();
    for (const i of ix) box.expandByPoint(at.fromArray(p, i * 3));
    one.boundingBox = box;
    one.boundingSphere = box.getBoundingSphere(new T.Sphere());
    return one;
  });
}
