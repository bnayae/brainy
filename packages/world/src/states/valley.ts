import * as T from "three";
import type { Stage } from "../town/live";
import { HOUR, LIT, NOISE, STONE, SUN } from "./light";
import { POSTS, WHEEL } from "./place";

type Three = [x: number, y: number, z: number];
type Box = [u: number, v: number, wide: number, high: number];
/** What the file of the valley says of it, beside what every place has (model/states/pack.py). */
export interface Painted {
  /** Where the eyes stood that the pictures were painted for, and how they looked. */
  eye: Three;
  to: Three;
  fov: number;
  aspect: number;
  /** Which piece of that view each of the smaller pictures shows. */
  box: Record<"ledge" | "core" | "dam", Box>;
  /** The dam is a part of a circle: its middle, x and z, and how wide it is. */
  round: Three;
  /** From where to where along its crest it breaks. */
  span: [from: number, to: number];
  /** Where it breaks: x and z. */
  gap: [x: number, z: number];
  /** How high the lake is when it runs over the wall, and how deep the bed before the wall lies. */
  full: number;
  bed: number;
}
/** What everything in the valley shares. Whoever moves it writes here (states.ts). */
export interface Now {
  time: T.IUniform<number>;
  /** From 0, the sun of the early morning, to 1, high. */
  high: T.IUniform<number>;
  /** How wet the snow is, and how much of it is gone, from 0 to 1. */
  wet: T.IUniform<number>;
  melt: T.IUniform<number>;
  /** Night, when everything freezes again. */
  night: T.IUniform<number>;
  /** How high the lake behind the wall stands, from 0 to 1. */
  level: T.IUniform<number>;
  /** How many marks the wall has up to its top. */
  marks: T.IUniform<number>;
  /** Where the sun is in the picture when it is low, and when it is high. */
  sun: T.IUniform<T.Vector4>;
  /** How many seconds ago the wall broke. Less than 0: it stands, and from CRACKS on they run over it. */
  broke: T.IUniform<number>;
  /** How far the wheel was turned, and where the player stands: both throw a shadow. */
  turn: T.IUniform<number>;
  feet: T.IUniform<T.Vector3>;
}
/** So long before it breaks the cracks begin to run along the joints of the wall, in seconds. */
export const CRACKS = -0.7;
export const began = (): Now => ({
  time: { value: 0 },
  high: { value: 0 },
  wet: { value: 0 },
  melt: { value: 0 },
  night: { value: 0 },
  level: { value: 0 },
  marks: { value: 6 },
  broke: { value: -1 },
  turn: { value: 0 },
  feet: { value: new T.Vector3() },
  sun: { value: new T.Vector4(0.43, 0.885, 0.447, 0.955) },
});
const f = (v: number) => `(${v.toFixed(4)})`;

/** Where a point of the valley is in the pictures. */
const SEEN = "uniform mat4 seen;vec2 at(vec3 p){vec4 q=seen*vec4(p,1.);return q.xy/q.w*.5+.5;}";
/** The snow, or what is left when it is gone, with the middle from its larger picture. */
const LOOK = `uniform sampler2D snow,bare,snowCore,bareCore;uniform vec4 core;
vec3 pick(sampler2D all,sampler2D near,vec2 q){vec2 m=(q-core.xy)/core.zw,i=smoothstep(.0,.04,m)*smoothstep(1.,.96,m);return mix(texture2D(all,q).rgb,texture2D(near,m).rgb,i.x*i.y);}`;
const FLAT =
  "varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}";

/**
 * What stands on the ledge throws its shadow over it, away from the one sun: the wheel with its rings and spokes, its
 * stand, the posts and whoever turns it. And where a thing touches the ground it is darker.
 */
const SHADOWS = `uniform float turn;uniform vec3 feet;
float cap(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a,q=p-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
float shadows(vec3 p){const vec3 L=vec3(${SUN.map(f).join()});vec2 w=p.xz-vec2(${f(WHEEL.x)},${f(WHEEL.z)}),o=-L.xz/L.y;float d=9.;
float s=-w.y/L.z;if(s>0.){vec2 h=vec2(w.x+L.x*s,L.y*s-${f(WHEEL.y)});float r=length(h)/${f(WHEEL.r)},a=atan(h.x,h.y)-turn,k=a/.7853982,g=abs(fract(k+.5)-.5)*.7853982*r;
d=min(abs(r-1.)-.045,min(abs(r-.8)-.025,abs(r-.4)-.03));d=min(d,max(g-(r>1.03?.045:.026),max(r-1.27,.33-r)));d=min(d,r-.30);d*=${f(WHEEL.r)};}
for(int i=0;i<2;i++){float x=i==0?-.52:.52;d=min(d,cap(w,vec2(x,-.28),vec2(x*.1,-.28)+o*${f(WHEEL.y)},.05));d=min(d,cap(w,vec2(x,-.28),vec2(x,.30),.045));}d=min(d,cap(w,vec2(-.6,-.28),vec2(.6,-.28),.05));
${POSTS.map((p) => `d=min(d,cap(p.xz,vec2(${f(p.x)},${f(p.z)}),vec2(${f(p.x)},${f(p.z)})+o,.05));`).join("")}
float dark=smoothstep(.020,-.014,d)*.94;
if(feet.z>0.){vec2 q=p.xz-feet.xy;float body=cap(q,vec2(0.),o*1.12,.13+.05*smoothstep(0.,1.,dot(q,o)/dot(o,o)));dark=max(dark,smoothstep(.05,-.05,body)*.94);dark=max(dark,smoothstep(.30,.05,length(q))*.8);}
return dark;}`;

export interface Valley {
  group: T.Group;
  /** Where the water falls through the dam. */
  gap: T.Vector3;
  /** Where a point of its crest is: so far along it, and so far before it. */
  along(s: number, before: number): readonly [x: number, z: number];
  /** The height of the lake for a level from 0 to 1. */
  lake(level: number): number;
  /** The snow on the dam. */
  snowy: T.Mesh;
  /** What flies away when the dam breaks, and its line of ink. */
  flying: readonly T.Mesh[];
  /** What is there only after it broke. */
  after: readonly T.Mesh[];
  dispose(): void;
}

/**
 * A painting with depth: each of its points is drawn where it truly lies. So it looks as it was painted, and yet people,
 * water and stones go behind it and before it. What moves or has to be sharp from near is drawn by itself, in the same light.
 */
export function valley({ tex, parts, data }: Pick<Stage, "tex" | "parts" | "data">, now: Now): Valley {
  const o = (data as unknown as { valley: Painted }).valley;
  const eye = new T.PerspectiveCamera(o.fov, o.aspect, 0.1, 400);
  eye.position.set(...o.eye);
  eye.lookAt(...o.to);
  eye.updateMatrixWorld(true);
  eye.updateProjectionMatrix();
  const group = new T.Group();
  const gap = new T.Vector3(o.gap[0], -0.5, o.gap[1]);
  const [cx, cz, wide] = o.round;
  const along = (s: number, before: number) =>
    [cx + (wide - before) * Math.sin(s / wide), cz - (wide - before) * Math.cos(s / wide)] as const;
  const lake = (level: number) => o.bed + (o.full - o.bed) * level;
  // Beside its edges the picture goes on as in a mirror, for a screen that is wider than it.
  for (const t of [tex.snow, tex.bare, tex.melt])
    if (t) [t.wrapS, t.wrapT] = [T.MirroredRepeatWrapping, T.MirroredRepeatWrapping];
  const shapes: T.BufferGeometry[] = [];
  const points = (name: string) => {
    const p = parts.find((q) => q.name === name);
    if (!p) throw new Error(`the valley has no ${name}`);
    return p;
  };
  const shape = (name: string, ...more: string[]) => {
    const p = points(name);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(p.xyz, 3));
    for (const m of more) g.setAttribute(m, new T.BufferAttribute(points(`${name}-${m}`).xyz, 3));
    g.setIndex(new T.BufferAttribute(p.index, 1));
    return g;
  };
  const box = (name: keyof Painted["box"]) => ({ value: new T.Vector4(...o.box[name]) });
  const seen = { value: eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse) };
  const pictures = {
    snow: { value: tex.snow },
    bare: { value: tex.bare },
    snowCore: { value: tex["snow-core"] },
    bareCore: { value: tex["bare-core"] },
    core: box("core"),
  };
  const places = {
    round: { value: new T.Vector3(...o.round) },
    gap: { value: gap },
    full: { value: o.full },
  };
  const add = (
    g: T.BufferGeometry,
    uniforms: Record<string, T.IUniform>,
    vertexShader: string,
    fragmentShader: string,
    more: T.ShaderMaterialParameters = {},
  ) => {
    shapes.push(g);
    const m = new T.ShaderMaterial({
      uniforms: { ...now, seen, ...uniforms },
      vertexShader,
      fragmentShader: `precision highp float;${fragmentShader}`,
      side: T.DoubleSide,
      ...more,
    });
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };

  // The mountains, the slopes, the stream and the dam: snow that gets wet, and goes where it is thin first.
  const MELTS = `varying vec3 vP;uniform sampler2D melts,dam,backSnow,backBare;uniform vec4 stands,sun;uniform float time,wet,melt,broke;${HOUR}${SEEN}${NOISE}${LOOK}
// Red: the dam. Green: what breaks out of it. Blue: the snow on it.
vec3 marks(vec2 q){vec2 h=(q-stands.xy)/stands.zw,i=step(abs(h-.5),vec2(.488));return texture2D(dam,clamp(h,0.,1.)).rgb*i.x*i.y;}
// A little further in: at its ends the land goes on behind it, and nothing is seen between them.
float inner(vec2 q){vec2 h=(q-stands.xy)/stands.zw,i=smoothstep(.476,.468,abs(h-.5));return i.x*i.y;}
vec2 back(vec2 q){return clamp((q-stands.xy)/stands.zw,0.,1.);}
// How much of the snow is gone here: less than 0, it still lies.
float when(vec3 k,float n){return melt*1.12-k.r-(n-.5)*.12;}
vec3 thaws(vec3 a,vec3 k,float n,float w){float soak=wet*k.g*smoothstep(-.30,.45,wet*1.5-k.r+.1-n*.35);a=mix(a,a*vec3(.86,.94,1.)+vec3(.0,.01,.02),soak*.6);return mix(a,a*vec3(.62,.72,.92),smoothstep(-.05,.0,w)*k.g*.55);}
float grit(vec2 q){return vn(q*vec2(70.,52.))*.72+vn(q*vec2(230.,170.))*.28;}`;
  const melting = {
    ...pictures,
    melts: { value: tex.melt },
    dam: { value: tex.dam },
    backSnow: { value: tex["back-snow"] },
    backBare: { value: tex["back-bare"] },
    stands: box("dam"),
  };
  add(
    shape("far"),
    melting,
    FLAT,
    `${MELTS}
vec3 seesBare(vec2 q,float behind){return mix(pick(bare,bareCore,q),texture2D(backBare,back(q)).rgb,behind);}
void main(){vec2 q=at(vP);float behind=smoothstep(.30,.85,marks(q).r)*inner(q);vec3 k=texture2D(melts,q).rgb;float n=grit(q),sky=smoothstep(.72,.95,k.b),w=sky>.3?-1.:when(k,n),away=smoothstep(-.012,.012,w);k.g*=1.-sky;
// The stream that thawed runs: its painting is carried down in two turns, always a little of it anew.
float z=vP.z,in_=smoothstep(2.1,1.5,abs(vP.x-(1.3+1.7*sin((z+16.)*.085)*smoothstep(-17.,-26.,z))))*smoothstep(-20.,-23.,z)*smoothstep(-61.5,-60.,z)*away;vec2 flow=vec2(.0,.016)*in_;float f1=fract(time*.8+n*.3),f2=fract(f1+.5);
vec3 b=in_>.01?mix(seesBare(q+flow*(f1-.5),behind),seesBare(q+flow*(f2-.5),behind),abs(f1*2.-1.)):seesBare(q,behind);
if(in_>.01){float g=q.y*34.+time*2.,s=vn(vec2(q.x*210.,g))*.6+vn(vec2(q.x*480.,g*2.1))*.4;b=mix(b,vec3(.30,.60,.74),smoothstep(.42,.34,s)*.60*in_);b=mix(b,vec3(.95,.99,1.),smoothstep(.54,.62,s)*.80*in_);}
vec2 down=vec2(0.,.006*smoothstep(-.10,.0,w)*k.g);vec3 a=pick(snow,snowCore,q+down);a=mix(a,texture2D(backSnow,back(q)).rgb,behind);vec3 c=mix(thaws(a,k,n,w),b,away);
c*=mix(vec3(1.),vec3(1.07,1.05,1.),high);
float line=-2.42-.045*(vP.z+15.)-vP.y,soaked=step(-15.3,vP.z)*smoothstep(-.55,-.12,line+.25*(n-.5))*smoothstep(1.2,2.6,broke);c=mix(c,c*vec3(.52,.58,.72),soaked*.8);
// The sun stands over the left shoulder of the mountains, and lights the haze before them.
vec2 d=(q-mix(sun.xy,sun.zw,high))*vec2(${f(o.aspect)},1.);float r=length(d),day=1.-night;vec3 warm=mix(vec3(1.,.74,.48),vec3(1.,.94,.78),high);
c=mix(c,c*vec3(.74,.88,.97),sky*high*.55);c+=warm*(exp(-r*16.)*.26+exp(-r*4.)*.07)*(.30+.70*sky)*day;c=mix(c,mix(vec3(1.,.93,.76),vec3(1.,.995,.92),high),smoothstep(.0235,.021,r)*sky*day);
c=mix(c,dot(c,vec3(.3,.5,.2))*vec3(.30,.40,.80)+c*.08,night*.88);gl_FragColor=vec4(c,1.);}`,
  );
  // Before it breaks, cracks run along the joints from the middle outwards, and water shines in them. The stones that fly
  // out begin with the same cracks on them.
  const CRACKED = `vec3 cracked(vec3 c,float g){if(broke>${f(CRACKS)}){float run=(broke-${f(CRACKS)})/${f(-CRACKS)},far=length((vP-vec3(${f(o.gap[0] + 0.2)},-.5,vP.z))*vec3(.36,.26,0.))+.5*(vn(vP.xy*2.1)-.5),on=smoothstep(far-.05,far+.12,run*1.35);float line=smoothstep(.90,.76,g)*step(.5,g)*on;c=mix(c,vec3(.055,.045,.10),line*.95);c=mix(c,vec3(.55,.88,.98),smoothstep(.76,.70,g)*step(.5,g)*smoothstep(far+.25,far+.6,run*1.35)*.9);}return c;}`;
  // The dam, built as it was painted, and the snow on it. That melts before the lake is full, and the water is seen where it lay.
  const before = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 };
  add(
    shape("dam"),
    melting,
    FLAT,
    `${MELTS}${CRACKED}void main(){vec2 q=at(vP);vec3 m=marks(q);if(m.r<.2||broke>=0.&&m.g>.5)discard;vec3 k=texture2D(melts,q).rgb;float n=grit(q),w=when(k,n);
vec3 c=mix(thaws(pick(snow,snowCore,q),k,n,w),pick(bare,bareCore,q),smoothstep(-.012,.012,w));if(m.b>.5)c=mix(vec3(.72,.73,.93),pick(bare,bareCore,q),smoothstep(-.02,.02,when(vec3(.42,1.,0.),n)));c*=mix(vec3(1.),vec3(1.07,1.05,1.),high);
c=cracked(c,m.g);gl_FragColor=vec4(mix(c,hour(c),night),1.);}`,
    before,
  );
  const snowy = add(
    shape("cap"),
    melting,
    FLAT,
    `${MELTS}void main(){vec2 q=at(vP);vec3 m=marks(q),k=vec3(.42,1.,0.);float n=grit(q),w=when(k,n);if(m.b<.3||w>0.||broke>=0.&&m.g>.5)discard;vec3 c=thaws(pick(snow,snowCore,q),k,n,w);c*=mix(vec3(1.),vec3(1.07,1.05,1.),high);gl_FragColor=vec4(mix(c,hour(c),night),1.);}`,
    { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 },
  );

  // The ledge that one stands on. Its stones are cream where the sun lies on them, and lilac where it doesn't.
  add(
    shape("ledge"),
    { map: { value: tex.ledge }, box: box("ledge") },
    FLAT,
    `varying vec3 vP;uniform sampler2D map;uniform vec4 box;${HOUR}${SEEN}${NOISE}${SHADOWS}void main(){vec4 t=texture2D(map,(at(vP)-box.xy)/box.zw);if(t.a<.5)discard;
float l=dot(t.rgb,vec3(.3,.5,.2)),spot=fb(vP.xz*.55+4.);vec3 c=mix(vec3(l),t.rgb,.45)*mix(vec3(.80,.80,1.04),vec3(1.20,1.13,1.0),smoothstep(.36,.66,l+.22*(spot-.5)));c=c*(.74+.32*spot);
c=mix(c,l*vec3(.50,.50,.80),shadows(vP));gl_FragColor=vec4(hour(c),1.);}`,
  );

  // The stones beside the gap stay, and show how thick the dam is. Those of the gap fly out with the water.
  const INK = "gl_FragColor=vec4(.13,.11,.20,1.);";
  const stays = add(
    shape("stays", "of"),
    {},
    "attribute vec3 of;varying vec3 vP,vO;void main(){vP=position;vO=of;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);gl_Position.z+=.0006*gl_Position.w;}",
    `varying vec3 vP,vO;${HOUR}${NOISE}${LIT}${STONE}void main(){vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));if(!gl_FrontFacing)n=-n;vec3 c=lit(stone(vP,h2(vO.xy*7.)),n,.55);c*=mix(.62,1.,smoothstep(-3.4,.6,vP.y));gl_FragColor=vec4(hour(c),1.);}`,
  );
  const breaks = shape("breaks", "of");
  const flies = (grown: string) =>
    `attribute vec3 of;uniform vec3 gap;uniform float broke;varying vec3 vP,vW,vO;varying float vT;
vec3 turned(vec3 p,vec3 a,float t){float c=cos(t),s=sin(t);return p*c+cross(a,p)*s+a*dot(a,p)*(1.-c);}
void main(){vec3 d=of-gap;float r=fract(sin(dot(of,vec3(12.9,78.2,37.7)))*437.5),r2=fract(r*91.7),r3=fract(r*413.),t=max(0.,broke-length(d*vec3(1.,.55,.4))*.07-r*.12);
vT=t;vec3 v=vec3(d.x*1.1+(r-.5)*2.4,1.6+3.4*r2+d.y*.5,2.4+5.6*r3),c=of+v*t+vec3(0.,-4.9*t*t,0.);float lands=-2.55-.04*(c.z-gap.z);c.y=max(c.y,lands-.5*t);
vec3 a=normalize(vec3(r-.5,r2-.5,r3-.5)+1e-3),h=position-of;if(length(h)<.20)h*=smoothstep(.02,.28,t);h+=normalize(h+1e-5)*${grown};vec3 p=c+turned(h,a,t*(2.2+5.*r));p=mix(p,c,smoothstep(1.9,2.6,t));vP=position;vO=of;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
  const stones = add(
    breaks,
    { gap: { value: gap }, ...pictures, dam: { value: tex.dam }, stands: box("dam") },
    flies("0."),
    `varying vec3 vP,vW,vO;varying float vT;${HOUR}${SEEN}${NOISE}${LIT}${STONE}${LOOK}uniform sampler2D dam;uniform vec4 stands;uniform float broke;${CRACKED}void main(){vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));if(!gl_FrontFacing)n=-n;float own=h2(vO.xy*7.+vO.z);vec3 c=mix(lit(stone(vP,own),n,1.)*vec3(.93,.98,1.16),stone(vP,own)*vec3(.90,.84,.98),.12);c*=mix(vec3(1.),vec3(1.28,1.25,1.20),smoothstep(.55,.90,n.y));
float wetly=smoothstep(.45,.70,fb(vP.xy*2.3+own*9.));c=mix(c,c*vec3(.62,.66,.78),wetly*.7);vec2 q=at(vP);vec3 was=pick(bare,bareCore,q);was=mix(cracked(was,texture2D(dam,clamp((q-stands.xy)/stands.zw,0.,1.)).g),was,smoothstep(.06,.22,vT));c=mix(was,c,smoothstep(.02,.40,vT));vec3 e=normalize(cameraPosition-vW);c+=vec3(1.,.95,.88)*pow(max(0.,dot(reflect(-e,n),SUN)),12.)*.30*wetly;gl_FragColor=vec4(hour(c),1.);}`,
  );
  const line = add(
    breaks,
    { gap: { value: gap } },
    flies("(.022*smoothstep(.0,.22,t))"),
    `varying vec3 vP,vW,vO;void main(){${INK}}`,
    {
      side: T.BackSide,
    },
  );

  // Inside the gap it is dark and wet.
  const inside = new T.CylinderGeometry(wide + 0.4, wide + 0.4, 5, 24, 1, true, Math.PI - 0.24, 0.48);
  const dark = add(
    inside.translate(cx, o.full - 2.49, cz),
    {},
    FLAT,
    `varying vec3 vP;uniform float time;${HOUR}${NOISE}void main(){float s=vn(vec2(vP.x*5.,vP.y*1.1+time*2.4));gl_FragColor=vec4(hour(mix(vec3(.05,.10,.20),vec3(.11,.33,.46),smoothstep(-2.6,.9,vP.y)*(.55+.6*s))),1.);}`,
  );

  // The lake behind the dam lies as high as it stands now, and mirrors the shore. Once the dam broke it goes over the edge.
  add(
    new T.PlaneGeometry(46, 18, 1, 1).rotateX(-Math.PI / 2).translate(cx, 0, cz - wide - 7.2),
    { ...places, ...pictures, bed: { value: o.bed } },
    "uniform float level,full,bed;varying vec3 vP;void main(){vP=vec3(position.x,mix(bed,full,level),position.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);if(level<.004)gl_Position=vec4(2.,2.,2.,1.);}",
    `varying vec3 vP;uniform vec3 round,gap;uniform float time,broke,melt;${HOUR}${SEEN}${NOISE}${LOOK}
void main(){vec2 o=vP.xz-round.xy;float back=length(o)-round.z;if(back<.42)discard;float s=atan(o.x,-o.y)*round.z,pull=broke<0.?0.:exp(-dot(vec2(s,back)*vec2(.34,.42),vec2(s,back)*vec2(.34,.42)))*smoothstep(0.,1.,broke);
vec3 see=normalize(vP-cameraPosition),r=vec3(see.x,-see.y,see.z);vec2 w=vP.xz*vec2(.62,1.25)+vec2(0.,time*.9*pull*3.);float a=fb(w+vec2(time*.16,-time*.08)),b=vn(w*2.9-time*.25);r.xy+=(vec2(a,b)-.5)*vec2(.05,.12);
float far=(-27.-vP.z)/min(-.05,r.z);vec2 q=at(vP+r*far);q.y=min(q.y,.97);vec3 sky=mix(pick(snow,snowCore,q),pick(bare,bareCore,q),step(.5,melt));
vec3 c=mix(vec3(.05,.24,.36),vec3(.16,.50,.60),smoothstep(.3,.7,a));c=mix(c,sky*vec3(.84,.97,1.04),.50);c=mix(c,vec3(.86,.97,1.),smoothstep(.66,.72,a*.6+b*.4)*.6);
float rush=smoothstep(.42,.62,vn(vec2(s*3.1,back*1.3+time*3.4))*.6+vn(vec2(s*7.,back*2.6+time*5.))*.4);c=mix(c,mix(vec3(.50,.80,.88),vec3(.97,1.,1.),rush),pull*.85);c=mix(c,vec3(.94,.99,1.),smoothstep(.62,.46,back+.10*(b-.5))*.55);gl_FragColor=vec4(hour(c),1.);}`,
  );

  // Foam is drawn as on the sheet: a few clear tones with clean edges, and a thin line of deep blue around them.
  const FOAM = `float cells(vec2 p){vec2 c=floor(p);float a=9.,b=9.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 g=c+vec2(i,j);float d=length(p-g-.5-(vec2(h2(g),h2(g+17.))-.5)*.85);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
vec3 water(float s,float deep,float l){float e=fwidth(s)*.8+.006;vec3 low=mix(vec3(.045,.22,.37),vec3(.11,.42,.57),smoothstep(.20,.36,s)),c=mix(low,vec3(.26,.62,.74),smoothstep(.37-e,.37+e,s));
c=mix(c,vec3(.10,.33,.50),smoothstep(.018+e,.0,abs(s-.475))*.8);c=mix(c,vec3(.68,.85,.94),smoothstep(.48-e,.48+e,s));c=mix(c,vec3(.97,.99,1.),smoothstep(.565-e,.565+e,s));return c*mix(vec3(.66,.73,.97),vec3(1.07,1.02,.95),clamp(l,0.,1.));}`;
  // One sheet of water from the lake through the gap and down. It runs faster the further it fell, and breaks into foam.
  const fall = add(
    new T.PlaneGeometry(1, 1, 24, 30),
    { ...places, bed: { value: o.bed } },
    `${NOISE}uniform vec3 gap;uniform float full,time;varying vec2 q;varying vec3 vP;void main(){q=vec2((uv.x-.5)*2.,1.-uv.y);float t=q.y,x=q.x;
vec3 p=vec3(gap.x+.18+x*mix(2.75,2.0+1.0*t,smoothstep(.1,.4,t)),full+.03-.20*smoothstep(.17,.36,t)-3.05*pow(max(0.,t-.23)/.77,1.7),gap.z-1.9+4.9*t-.55*x*x*t);
float b=vn(vec2(x*3.1,t*3.-time*2.4))-.5,b2=vn(vec2(x*7.,t*5.-time*3.6))-.5;p.z+=(b*.65+b2*.35)*t;p.y+=(b*.24+b2*.12)*smoothstep(.1,.5,t);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    `varying vec2 q;varying vec3 vP;uniform float time,broke;${HOUR}${NOISE}${FOAM}
void main(){if(broke<0.)discard;float t=q.y,x=q.x,down=pow(t,.66)*3.4-time*2.1;if(t>(broke-.05)*1.7-.28*vn(vec2(x*6.,1.))||t<.05+.10*vn(vec2(x*5.,time*1.3))+.05*vn(vec2(x*15.,time*2.)))discard;
float side=abs(x)+.17*(vn(vec2(down*1.5,x>0.?9.:2.))-.5)+.08*(vn(vec2(down*4.6,x>0.?4.:7.))-.5);if(side>.90)discard;
float bend=x+.16*(vn(vec2(x*2.2,down*1.1))-.5)+.05*(vn(vec2(x*7.,down*2.6))-.5),s=vn(vec2(bend*6.,down*1.5))*.50+vn(vec2(bend*13.,down*2.9+3.))*.32+vn(vec2(bend*29.,down*6.))*.18;
float o=vn(vec2((bend-.03)*6.,down*1.5))*.50+vn(vec2((bend-.03)*13.,down*2.9+3.))*.32+vn(vec2((bend-.03)*29.,down*6.))*.18,white=s+.19*smoothstep(.10,.60,t)-.075+.10*smoothstep(.74,.90,side);
vec3 c=water(white,0.,.62-.38*x+(s-o)*3.2);c=mix(c,vec3(.10,.30,.47),smoothstep(.030,.008,.90-side)*.55);
c=mix(c,vec3(.97,.99,1.),smoothstep(.78,1.,t)*.5);gl_FragColor=vec4(hour(c),1.);}`,
  );

  // The flood in the valley before the dam: it runs where the land is low, in long streaks, and foams where it meets the
  // shore and the rocks. Its edge is thin, and the land beside it is wet.
  const flood = add(
    shape("flood", "of"),
    places,
    `${NOISE}attribute vec3 of;uniform vec3 gap;uniform float broke,time;varying vec3 vP;varying float vOn,vDeep,vH,vLand;void main(){vec3 p=position;float far=length((p.xz-gap.xz)*vec2(.8,1.));vOn=broke*6.5-3.2-far;
float b=vn(p.xz*vec2(1.1,.55)-vec2(0.,time*1.7))-.5,b2=vn(p.xz*vec2(2.3,1.2)-vec2(.3*time,time*2.6))-.5,near=smoothstep(9.,2.,far);vH=b*.42+b2*.22;p.y+=vH*(.50+.9*near)+.30*near-1.5*(1.-smoothstep(-1.,2.6,vOn));vDeep=p.y-of.y;vLand=of.y-position.y;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    `varying vec3 vP;varying float vOn,vDeep,vH,vLand;uniform vec3 gap;uniform float time;${HOUR}${NOISE}${FOAM}
// Across the stream, and along it.
vec2 course(vec2 p){float side=.9*sin(p.y*.33+.6)+.16*(p.x-1.3);return vec2(p.x-side,p.y);}
float body(vec2 c){c.x+=.55*(vn(c*vec2(.8,.5))-.5);return vn(c*vec2(3.1,.30))*.40+vn(c*vec2(7.6,.66)+3.)*.34+vn(c*vec2(17.,1.5)+7.)*.26;}
void main(){float n=vn(vP.xz*vec2(2.2,1.3));if(vOn<n*1.2)discard;vec2 c0=course(vP.xz);float far=length(vP.xz-gap.xz),t=time*.55,a=fract(t),b=fract(t+.5),k=abs(a*2.-1.),fast=3.4;
// What swims on it is carried along, in two turns that follow each other.
vec2 pa=c0-vec2(0.,(a-.5)*fast)+floor(t)*vec2(3.7,1.3),pb=c0-vec2(0.,(b-.5)*fast)+floor(t+.5)*vec2(3.7,1.3)+9.;float s=mix(body(pa),body(pb),k),s2=mix(body(pa+vec2(.07,0.)),body(pb+vec2(.07,0.)),k);
float rub=mix(vn(pa*vec2(3.,1.6)),vn(pb*vec2(3.,1.6)),k),shore=smoothstep(.70,.10,vDeep+.55*(rub-.5)),white=s+.26*smoothstep(7.,2.2,far)+.20*shore+vH*.20-.065;
vec3 c=water(white,0.,.50+vH*1.1+(s-s2)*3.0);float shallow=smoothstep(.65,.10,vDeep);c=mix(c,mix(vec3(.34,.50,.52),vec3(.90,.96,.97),smoothstep(.50,.62,white)),shallow*.6);
c=mix(c,vec3(.97,.99,1.),smoothstep(3.4,1.6,far)*.6);c=mix(c,vec3(.97,.99,1.),smoothstep(1.6,.1,vOn-n*1.2)*.7);gl_FragColor=vec4(hour(c),smoothstep(.05,.19,vDeep+.22*(rub-.5)));}`,
    { transparent: true },
  );
  flood.renderOrder = 1;

  return {
    group,
    gap,
    along,
    lake,
    snowy,
    flying: [stones, line],
    after: [stays, dark, fall, flood],
    dispose() {
      for (const g of shapes) g.dispose();
    },
  };
}
