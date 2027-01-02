import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Stage } from "../town/live";
import { POSTS, TIED, WHEEL } from "./place";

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
  box: Record<"wall" | "ledge" | "flood", Box>;
  /** Where the wall breaks: x and z. */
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
  /** How many seconds ago the wall broke. Less than 0: it stands. */
  broke: T.IUniform<number>;
}
export const began = (): Now => ({
  time: { value: 0 },
  high: { value: 0 },
  wet: { value: 0 },
  melt: { value: 0 },
  night: { value: 0 },
  level: { value: 0 },
  marks: { value: 6 },
  broke: { value: -1 },
  sun: { value: new T.Vector4(0.398, 0.87, 0.424, 0.938) },
});
const f = (v: number) => v.toFixed(4);

/** The same light for all of it: blue and low in the morning, warm and high later, and dark blue at night. */
export const HOUR = `uniform float high,night;
vec3 hour(vec3 c){c*=mix(vec3(.74,.79,1.02),vec3(1.),high);return mix(c,dot(c,vec3(.3,.5,.2))*vec3(.34,.44,.86)+c*.10,night*.86);}`;
/** The stones of the wall: warm where the low sun touches them, blue in between, and grained from near. `w`: where it stood. */
const STONE = `vec3 stone(vec3 c,vec3 w){float l=dot(c,vec3(.3,.5,.2)),g=vn(w.xy*9.+w.z*5.)*.5+vn(w.xy*23.-w.z*11.)*.5;c*=.84+.32*g;
vec3 low=c*vec3(.80,.78,.90)+vec3(.02,.01,.02);low=mix(low,c*vec3(1.62,1.20,.84),smoothstep(.34,.56,l+.10*(g-.5))*.85);return mix(low,c*1.04,high);}`;
const NOISE = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h2(i),h2(i+vec2(1.,0.)),q.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),q.x),q.y);}`;
/** Where a point of the valley is in the pictures. */
/** The stand of the wheel and the posts darken the stones that they stand on. */
const SHADE = `vec2 w=vP.xz-vec2(${WHEEL.x.toFixed(2)},${WHEEL.z.toFixed(2)});float d=max(0.,abs(w.y+.28)-.02)+max(0.,abs(w.x-.10)-.62);for(int i=0;i<2;i++){float x=w.x-(i==0?-.46:.58);d=min(d,length(vec2(x,max(0.,abs(w.y)-.28))));}
float dark=smoothstep(.20,.03,d)*.42;${POSTS.map((p) => `dark=max(dark,smoothstep(.24,.03,length((vP.xz-vec2(${(p.x + 0.05).toFixed(2)},${p.z.toFixed(2)}))*vec2(.8,1.)))*.42);`).join("")}c.rgb*=mix(vec3(1.),vec3(.34,.30,.48),dark);`;
const SEEN = "uniform mat4 seen;vec2 at(vec3 p){vec4 q=seen*vec4(p,1.);return q.xy/q.w*.5+.5;}";

export interface Valley {
  group: T.Group;
  /** Where the water falls through the wall. */
  gap: T.Vector3;
  /** The height of the lake for a level from 0 to 1. */
  lake(level: number): number;
  /** What flies away when the wall breaks, and its line of ink. */
  flying: readonly [stones: T.Mesh, ink: T.Mesh];
  dispose(): void;
}

/**
 * A painting with depth: every layer was painted from one place, and each of its points is drawn where it truly lies. So
 * it looks as it was painted, and yet people, water and stones go behind it and before it.
 */
export function valley({ tex, parts, data }: Pick<Stage, "tex" | "parts" | "data">, now: Now): Valley {
  const o = (data as unknown as { valley: Painted }).valley;
  const eye = new T.PerspectiveCamera(o.fov, o.aspect, 0.1, 400);
  eye.position.set(...o.eye);
  eye.lookAt(...o.to);
  eye.updateMatrixWorld(true);
  eye.updateProjectionMatrix();
  const seen = { value: eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse) };
  const group = new T.Group();
  const gap = new T.Vector3(o.gap[0], -0.5, o.gap[1]);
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
  const shape = (name: string) => {
    const p = points(name);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(p.xyz, 3));
    g.setIndex(new T.BufferAttribute(p.index, 1));
    return g;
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
      fragmentShader,
      side: T.DoubleSide,
      ...more,
    });
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const box = (name: keyof Painted["box"]) => ({ value: new T.Vector4(...o.box[name]) });
  const FLAT =
    "varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}";
  const CUT =
    "uniform sampler2D map;uniform vec4 box;vec4 cut(vec2 q){return texture2D(map,(q-box.xy)/box.zw);}";

  // The mountain, the slopes and the bed of the stream: snow that gets wet, and goes where it is thin first. The sun rises
  // behind the mountains.
  add(
    shape("far"),
    { snow: { value: tex.snow }, bare: { value: tex.bare }, melts: { value: tex.melt } },
    FLAT,
    `precision highp float;varying vec3 vP;uniform sampler2D snow,bare,melts;uniform float time,wet,melt;uniform vec4 sun;${HOUR}${SEEN}${NOISE}
void main(){vec2 q=at(vP);vec3 a=texture2D(snow,q).rgb,b=texture2D(bare,q).rgb,k=texture2D(melts,q).rgb;
float n=vn(q*vec2(300.,620.))*.5+vn(q*vec2(900.,1500.))*.5,stays=k.g*smoothstep(.52,.70,min(b.r,min(b.g,b.b)));
float gone=mix(smoothstep(-.025,.025,melt*1.06-k.r-(n-.5)*.10)*step(k.r,.97),smoothstep(.05,.95,melt),stays);
float soak=wet*k.g*smoothstep(-.30,.45,wet*1.5-k.r+.1-n*.35)*(1.-.55*gone);
vec3 dry=a*mix(vec3(1.),vec3(1.10,1.07,1.0),high),c=mix(dry,b*mix(vec3(.82,.86,1.),vec3(1.),high),gone);
c=mix(c,c*vec3(.84,.95,1.)+vec3(.0,.01,.02),soak*.70);float g=vn(q*vec2(420.,1100.)+vec2(0.,time*.35))*vn(q*vec2(260.,700.)-vec2(time*.2,0.));c+=soak*smoothstep(.62,.68,g)*.13;
float far=smoothstep(64.,84.,length(vP.xz)),land=1.-k.b,lit=dot(c,vec3(.3,.5,.2));
c=mix(c,clamp(mix(vec3(.60,.64,.78),c,1.32),0.,1.),land*(1.-far)*smoothstep(.30,.62,lit));c=mix(c,mix(vec3(lit),c,.62)*vec3(1.03,1.0,.99),land*(1.-far)*high*smoothstep(.35,.6,lit));c=mix(c,pow(c,vec3(1.75))*vec3(.87,.85,1.06),land*far);
float edge=gone*(1.-gone)*4.*(1.-stays);c=mix(c,vec3(.42,.66,.82),edge*.45*k.g);
vec2 s=mix(sun.xy,sun.zw,high);vec2 d=(q-s)*vec2(${f(o.aspect)},1.);float r=length(d);
vec3 warm=mix(vec3(1.,.66,.40),vec3(1.,.95,.78),high);float day=1.-night;
c=mix(c,c*mix(vec3(1.04,.84,.72),vec3(.72,.90,1.06),high),k.b*.75*day);c+=warm*exp(-r*mix(8.,13.,high))*(.16+.26*k.b)*day;
c=mix(c,c*.72,k.b*smoothstep(.0395,.036,r)*day);c=mix(c,mix(vec3(1.,.90,.68),vec3(1.,.995,.90),high),k.b*smoothstep(.0365,.034,r)*day);
c=mix(c,dot(c,vec3(.3,.5,.2))*vec3(.30,.40,.80)+c*.08,night*.88);
gl_FragColor=vec4(c,1.);}`,
  );

  // The wall: each stone wears the picture as it was before the wall broke, and those of the gap fly out with the water.
  const wall = shape("stays");
  wall.setAttribute("was", new T.BufferAttribute(points("stays-was").xyz, 3));
  const wears = { map: { value: tex.wall }, box: box("wall") };
  add(
    wall,
    wears,
    "attribute vec3 was;varying vec3 vP;void main(){vP=was;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
    `precision highp float;varying vec3 vP;uniform float wet,melt;${CUT}${HOUR}${SEEN}${NOISE}${STONE}void main(){vec3 c=stone(cut(at(vP)).rgb,vP);
float k=fract((vP.y+3.6)/.44),n=vn(vP.xy*vec2(2.3,3.))*.6+vn(vP.xy*vec2(7.,9.))*.4;
float moss=smoothstep(.60,.74,n+.16*smoothstep(.25,.0,min(k,1.-k))+.10*smoothstep(-1.5,-3.4,vP.y)-.03);c=mix(c,mix(vec3(.19,.24,.18),vec3(.43,.49,.28),vn(vP.xy*17.))*mix(vec3(.86,.84,.96),vec3(1.05),high),moss*.66);
float top=smoothstep(.0,.22,vP.y-1.02+.30*vn(vP.xy*vec2(2.6,1.))+.07*vn(vP.xy*vec2(9.,2.))-.09);
float snow=top*(1.-smoothstep(.15,.75,wet*.35+melt+.3*n-.15)),line=smoothstep(.02,.25,snow)*(1.-smoothstep(.45,.8,snow));
c=mix(c,mix(vec3(.66,.72,.95),vec3(1.,.95,.92),smoothstep(.2,.9,vn(vP.xy*5.)+.25)),smoothstep(.35,.6,snow));c*=1.-.45*line;gl_FragColor=vec4(mix(c,hour(c),night),1.);}`,
  );
  // Dark behind its joints, so that no light comes through the wall. Where it broke one sees into the water of the lake.
  add(
    new T.PlaneGeometry(13, 4.4).translate(gap.x, -1.45, o.gap[1] - 0.5),
    { gap: { value: gap } },
    "uniform float broke;varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position.xy,position.z-.8*step(0.,broke),1.);}",
    `varying vec3 vP;uniform vec3 gap;uniform float broke;${HOUR}void main(){gl_FragColor=vec4(broke>=0.&&abs(vP.x-gap.x)<2.7?hour(mix(vec3(.10,.30,.44),vec3(.30,.62,.74),smoothstep(-2.,.8,vP.y))):vec3(.10,.085,.17),1.);}`,
  );
  const breaks = shape("breaks");
  const flies = (grown: string) =>
    `attribute vec3 was,of;uniform vec3 gap;uniform float broke;varying vec3 vP,vW;varying float vOff;
vec3 turn(vec3 p,vec3 a,float t){float c=cos(t),s=sin(t);return p*c+cross(a,p)*s+a*dot(a,p)*(1.-c);}
void main(){vP=was;vec3 d=of-gap;float r=fract(sin(dot(of,vec3(12.9,78.2,37.7)))*437.5),r2=fract(r*91.7),r3=fract(r*413.),t=max(0.,broke-length(d*vec3(1.,.55,.4))*.10-r*.16);
vec3 v=vec3(d.x*1.25+(r-.5)*2.6,1.2+3.6*r2+d.y*.35,2.2+5.4*r3);vec3 c=of+v*t+vec3(0.,-4.9*t*t,0.);
c.y=max(c.y,-2.5-.10*(c.z-gap.z)-.7*t);vOff=min(1.,t*4.);
vec3 a=normalize(vec3(r-.5,r2-.5,r3-.5)+1e-3),h=position-of;h+=sign(h)*${grown};vec3 p=c+turn(h,a,t*(3.+7.*r));p=mix(p,c,smoothstep(1.5,2.1,t));vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
  breaks.setAttribute("was", new T.BufferAttribute(points("breaks-was").xyz, 3));
  breaks.setAttribute("of", new T.BufferAttribute(points("breaks-of").xyz, 3));
  const stones = add(
    breaks,
    { ...wears, gap: { value: gap } },
    flies("0."),
    `precision highp float;varying vec3 vP,vW;varying float vOff;${CUT}${HOUR}${SEEN}${NOISE}${STONE}void main(){vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));if(!gl_FrontFacing)n=-n;vec3 c=stone(cut(at(vP)).rgb,vP);float l=dot(c,vec3(.3,.5,.2));c=mix(c,(c*.45+vec3(.50,.46,.52)*.5*(.7+l))*(.70+.45*clamp(n.y*.8+n.x*.3+.2,0.,1.)+.35*(vn(vP.xy*31.)-.5)),vOff);gl_FragColor=vec4(mix(c,hour(c),night),1.);}`,
  );

  // The same again behind it, a little bigger: their line of ink.
  const ink = add(
    breaks,
    { gap: { value: gap } },
    flies(".017"),
    "varying vec3 vP,vW;varying float vOff;void main(){if(vOff<.05)discard;gl_FragColor=vec4(.10,.08,.15,1.);}",
    { side: T.BackSide },
  );

  // The ledge that one stands on.
  add(
    shape("ledge"),
    { map: { value: tex.ledge }, box: box("ledge") },
    FLAT,
    `precision highp float;varying vec3 vP;${CUT}${HOUR}${SEEN}void main(){vec4 c=cut(at(vP));if(c.a<.5)discard;${SHADE}gl_FragColor=vec4(hour(c.rgb),1.);}`,
  );

  // The rope along its edge, from post to post, with its line of ink.
  const posts = POSTS.map((p) => new T.Vector3(p.x, p.y + TIED, p.z));
  const rope = (thick: number) =>
    mergeGeometries(
      posts.slice(1).map((to, i) => {
        const from = posts[i] as T.Vector3;
        const middle = from.clone().lerp(to, 0.5).setY(0.6);
        return new T.TubeGeometry(new T.QuadraticBezierCurve3(from, middle, to), 14, thick, 6);
      }),
    );
  const skin = "varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}"; // biome-ignore format: in a line
  add(
    rope(0.026),
    {},
    skin,
    `varying vec3 vP,vN;${HOUR}void main(){float twist=sin(vP.z*95.+vP.y*60.+vN.y*3.);gl_FragColor=vec4(hour(mix(vec3(.42,.30,.20),vec3(.90,.75,.52),clamp(.5+.45*vN.y+.18*twist,0.,1.))),1.);}`,
  );
  add(rope(0.038), {}, skin, "void main(){gl_FragColor=vec4(.09,.065,.11,1.);}", { side: T.BackSide });

  // The lake behind the wall. It is painted as it is when it is full, and lies as high as it stands now.
  const water = { map: { value: tex.flood }, box: box("flood"), gap: { value: gap } };
  const plane = new T.PlaneGeometry(58, 34, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, o.gap[1] - 17.4);
  add(
    plane,
    { ...water, full: { value: o.full }, bed: { value: o.bed } },
    "uniform float level,full,bed,broke;varying vec3 vP;void main(){vP=vec3(position.x,full,position.z);gl_Position=projectionMatrix*viewMatrix*vec4(position.x,mix(bed,full,level),position.z,1.);gl_Position.z-=.0012*gl_Position.w*step(0.,broke);if(level<.004)gl_Position=vec4(2.,2.,2.,1.);}",
    `precision highp float;varying vec3 vP;uniform vec3 gap;uniform float time,broke;${CUT}${HOUR}${SEEN}${NOISE}
void main(){if(cut(at(vP)).a<.9||broke<0.&&vP.z>gap.z-1.1||vP.z>gap.z-1.3&&abs(vP.x-gap.x)>2.1)discard;vec3 p=vP;p.z-=3.2*(1.-smoothstep(0.,.8,broke))*smoothstep(4.,1.5,length(p.xz-gap.xz));
p.x+=.22*(vn(p.xz*1.3+time*.35)-.5);p.z+=.55*(vn(p.xz*vec2(.9,1.6)-time*.30)-.5);p.z=min(p.z,gap.z-.95);
vec4 C=cut(at(p));vec3 c=C.a>.9?C.rgb:cut(at(vP)).rgb;vec2 w=p.xz*vec2(1.5,.62);w+=.9*vec2(vn(w*1.1+time*.12),vn(w*1.3-time*.15));float near=smoothstep(26.,4.,gap.z-vP.z);
float a=vn(w*vec2(1.,1.)+vec2(time*.22,0.)),b=vn(w*vec2(2.3,3.1)-vec2(time*.28,time*.1)),g=a*.62+b*.38,e=fwidth(g)*1.2+.006;
c=mix(vec3(dot(c,vec3(.3,.5,.2)))*vec3(.80,1.04,1.10),c,.35);
c=mix(c,vec3(.20,.56,.68),smoothstep(.47-e,.47-e-.07,g)*.42);c=mix(c,vec3(.13,.44,.60),smoothstep(.35,.35-e,g)*.35);c=mix(c,vec3(.95,1.,1.),smoothstep(.66-e,.66+e,g)*.8);c=mix(c,vec3(.95,1.,1.),smoothstep(.016+e,.016,abs(g-.52))*.45*near);gl_FragColor=vec4(hour(c),1.);}`,
  );

  // What comes through the gap: painted water that is carried down, always a little of it anew.
  add(
    shape("flood"),
    water,
    `uniform vec3 gap;uniform float broke,time;varying vec3 vP;varying float vOn,vH;void main(){vP=position;float far=position.z-gap.z,front=broke*7.5-1.;vOn=front-far;
vec3 p=position;p.y-=1.9*(1.-smoothstep(0.,3.5,vOn));float w=p.z*1.5-time*7.;p.y+=(.16*sin(w+p.x*1.9)+.11*sin(w*1.9-p.x*3.1+1.)+.07*sin(w*3.3+p.x*5.))*smoothstep(0.,1.5,far+.6);vH=p.y-position.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    `precision highp float;varying vec3 vP;varying float vOn,vH;uniform vec3 gap;uniform float time;${CUT}${HOUR}${SEEN}${NOISE}
void main(){float n=vn(vP.xz*vec2(2.6,1.4)+vec2(0.,-time*3.));if(vOn<n*1.6)discard;
float a=fract(time*.9),b=fract(time*.9+.5);vec3 way=vec3(.10,-.24,1.)*1.9;float keep=smoothstep(.0,1.2,vP.z-gap.z+.9);
vec4 A=cut(at(vP-way*a*keep+way*.5*keep)),B=cut(at(vP-way*b*keep+way*.5*keep));vec4 S=cut(at(vP));if(S.a<.5||vP.z<gap.z-.35)discard;
vec3 c=mix(A.a>.9?A.rgb:S.rgb,B.a>.9?B.rgb:S.rgb,abs(a*2.-1.));
float l=dot(c,vec3(.3,.5,.2));c=mix(c,mix(vec3(.50,.76,.88),vec3(.98,1.,1.),smoothstep(.56,.93,l)),.84);c*=1.+vH*.75;float sp=vn(vP.xz*vec2(9.,5.)+vec2(0.,-time*9.))*vn(vP.xz*vec2(17.,9.)+vec2(3.,-time*12.));c=mix(c,vec3(1.),smoothstep(.34,.46,sp)*.8);c=mix(c,vec3(.36,.66,.78),smoothstep(.10,.02,sp)*.35);c=mix(c,vec3(.97,.99,1.),smoothstep(2.2,.2,vOn-n*1.6)*.8);float s1=vn(vec2((vP.x+.22*vP.z)*3.4+.7*vn(vP.xz*1.7-vec2(0.,time*2.)),vP.z*1.1+vP.y*.9-time*4.2)),e=fwidth(s1)*1.2+.012;c=mix(c,vec3(.60,.80,.90),smoothstep(.36+e,.36-e,s1)*.55);c=mix(c,vec3(.34,.64,.78),smoothstep(.22+e,.22-e,s1)*.45);c=mix(c,vec3(1.),smoothstep(.70-e,.70+e,s1)*.8);c=mix(c,max(c,vec3(.72,.86,.92)),smoothstep(1.3,.2,vP.z-gap.z));gl_FragColor=vec4(hour(c),1.);}`,
  );

  // Where the lake bends over the edge: one sheet from its rim into the fall, in streaks that run down.
  add(
    new T.PlaneGeometry(1, 1, 1, 12),
    { gap: { value: gap }, full: { value: o.full } },
    `uniform vec3 gap;uniform float full;varying vec2 q;void main(){q=vec2((uv.x-.5)*2.,1.-uv.y);float t=q.y;vec3 p=vec3(gap.x+.03+q.x*(1.80+.42*t),full+.015-3.1*pow(t,2.1),gap.z-1.06+2.1*t);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);gl_Position.z-=.0016*gl_Position.w*smoothstep(.0,.25,t);}`,
    `precision highp float;varying vec2 q;uniform float time,broke;${HOUR}${NOISE}
void main(){if(broke<0.)discard;float x=q.x*3.,t=q.y,run=time*1.7,bend=.35*(vn(vec2(x*1.1,t*2.-run))-.5);x+=bend;
float n=vn(vec2(x*2.6,t*2.2-run))*.6+vn(vec2(x*6.5,t*4.6-run*1.5))*.4,e=fwidth(n)*1.2+.008;
if(t>(broke-.32)*1.9-.25*n||abs(q.x)>1.02-.20*n-.05*t||t>.68+.70*(n-.42))discard;float end=.68+.70*(n-.42)-t;
vec3 c=mix(vec3(.30,.64,.76),vec3(.70,.87,.93),smoothstep(.0,.55,t+.5*(n-.5)));
c=mix(c,vec3(.17,.48,.63),smoothstep(.40,.40-e-.03,n)*.5*(1.-.6*t));c=mix(c,vec3(.95,1.,1.),smoothstep(.56-.16*t-e,.56-.16*t+e,n)*.9);c=mix(c,vec3(.94,.98,1.),max(smoothstep(.42,.72,t),smoothstep(.20,.03,end))*.95);
c=mix(c,vec3(.96,1.,1.),smoothstep(.90,.97,abs(q.x)+.20*n+.05*t)*.8);gl_FragColor=vec4(hour(c),1.);}`,
  );

  return {
    group,
    gap,
    lake,
    flying: [stones, ink],
    dispose() {
      for (const g of shapes) g.dispose();
    },
  };
}
