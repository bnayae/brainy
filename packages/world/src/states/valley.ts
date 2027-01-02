import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Stage } from "../town/live";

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
  broke: { value: -1 },
  sun: { value: new T.Vector4(0.398, 0.87, 0.424, 0.938) },
});
const f = (v: number) => v.toFixed(4);

/** The same light for all of it: blue and low in the morning, warm and high later, and dark blue at night. */
export const HOUR = `uniform float high,night;
vec3 hour(vec3 c){c*=mix(vec3(.74,.79,1.02),vec3(1.),high);return mix(c,dot(c,vec3(.3,.5,.2))*vec3(.34,.44,.86)+c*.10,night*.86);}`;
const NOISE = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h2(i),h2(i+vec2(1.,0.)),q.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),q.x),q.y);}`;
/** Where a point of the valley is in the pictures. */
const SEEN = "uniform mat4 seen;vec2 at(vec3 p){vec4 q=seen*vec4(p,1.);return q.xy/q.w*.5+.5;}";

export interface Valley {
  group: T.Group;
  /** Where the water falls through the wall. */
  gap: T.Vector3;
  /** The height of the lake for a level from 0 to 1. */
  lake(level: number): number;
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
c=mix(c,c*vec3(.66,.83,.97)+vec3(.0,.02,.04),soak*.80);float g=vn(q*vec2(420.,1100.)+vec2(0.,time*.35))*vn(q*vec2(260.,700.)-vec2(time*.2,0.));c+=soak*smoothstep(.58,.74,g)*.22;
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
    `precision highp float;varying vec3 vP;${CUT}${HOUR}${SEEN}void main(){gl_FragColor=vec4(hour(cut(at(vP)).rgb),1.);}`,
  );
  const breaks = shape("breaks");
  const flies = (grown: string) =>
    `attribute vec3 was,of;uniform vec3 gap;uniform float broke;varying vec3 vP,vW;varying float vOff;
vec3 turn(vec3 p,vec3 a,float t){float c=cos(t),s=sin(t);return p*c+cross(a,p)*s+a*dot(a,p)*(1.-c);}
void main(){vP=was;vec3 d=of-gap;float r=fract(sin(dot(of.xy,vec2(12.9,78.2)))*437.5),r2=fract(r*91.7),t=max(0.,broke-length(d*vec3(1.,.55,1.))*.11-r*.14);
vec3 v=vec3(d.x*1.5+(r-.5)*2.,2.4+2.8*r2+d.y*.35,6.5+4.*r);vec3 c=of+v*t+vec3(0.,-4.9*t*t,0.);
c.y=max(c.y,-2.6-.10*(c.z-gap.z)-.7*t);vOff=min(1.,t*3.);
vec3 a=normalize(vec3(r-.5,r2-.5,r*r2-.3)+1e-3),h=position-of;h+=sign(h)*${grown};vec3 p=c+turn(h,a,t*(4.+5.*r));p=mix(p,c,smoothstep(1.7,2.3,t));vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
  breaks.setAttribute("was", new T.BufferAttribute(points("breaks-was").xyz, 3));
  breaks.setAttribute("of", new T.BufferAttribute(points("breaks-of").xyz, 3));
  add(
    breaks,
    { ...wears, gap: { value: gap } },
    flies("0."),
    `precision highp float;varying vec3 vP,vW;varying float vOff;${CUT}${HOUR}${SEEN}void main(){vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));vec3 c=cut(at(vP)).rgb;c*=mix(1.,.80+.34*n.y+.10*n.x,vOff);gl_FragColor=vec4(hour(c),1.);}`,
  );

  // The same again behind it, a little bigger: their line of ink.
  add(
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
    `precision highp float;varying vec3 vP;${CUT}${HOUR}${SEEN}void main(){vec4 c=cut(at(vP));if(c.a<.5)discard;gl_FragColor=vec4(hour(c.rgb),1.);}`,
  );

  // The rope along its edge, from post to post, with its line of ink.
  const posts = [-3.45, -0.4, 3.2].map((z) => new T.Vector3(1.41, 0.8, z));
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
    "uniform float level,full,bed;varying vec3 vP;void main(){vP=vec3(position.x,full,position.z);gl_Position=projectionMatrix*viewMatrix*vec4(position.x,mix(bed,full,level),position.z,1.);gl_Position.z-=.0012*gl_Position.w;if(level<.004)gl_Position=vec4(2.,2.,2.,1.);}",
    `precision highp float;varying vec3 vP;uniform vec3 gap;uniform float time,broke;${CUT}${HOUR}${SEEN}${NOISE}
void main(){if(cut(at(vP)).a<.9)discard;vec3 p=vP;p.z-=3.2*(1.-smoothstep(0.,.8,broke))*smoothstep(4.,1.5,length(p.xz-gap.xz));
p.x+=.22*(vn(p.xz*1.3+time*.35)-.5);p.z+=.55*(vn(p.xz*vec2(.9,1.6)-time*.30)-.5);p.z=min(p.z,gap.z-.95);
vec4 C=cut(at(p));vec3 c=C.a>.9?C.rgb:cut(at(vP)).rgb;float g=vn(p.xz*vec2(1.2,4.)+vec2(time*.4,0.))*vn(p.xz*vec2(2.1,7.)-vec2(time*.3,0.));c+=smoothstep(.52,.66,g)*.28;gl_FragColor=vec4(hour(c),1.);}`,
  );

  // What comes through the gap: painted water that is carried down, always a little of it anew.
  add(
    shape("flood"),
    water,
    `uniform vec3 gap;uniform float broke;varying vec3 vP;varying float vOn;void main(){vP=position;float far=position.z-gap.z,front=broke*7.5-1.;vOn=front-far;
vec3 p=position;p.y-=1.9*(1.-smoothstep(0.,3.5,vOn));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    `precision highp float;varying vec3 vP;varying float vOn;uniform vec3 gap;uniform float time;${CUT}${HOUR}${SEEN}${NOISE}
void main(){float n=vn(vP.xz*vec2(2.6,1.4)+vec2(0.,-time*3.));if(vOn<n*1.6)discard;
float a=fract(time*.9),b=fract(time*.9+.5);vec3 way=vec3(.10,-.24,1.)*1.9;float keep=smoothstep(.0,1.2,vP.z-gap.z+.9);
vec4 A=cut(at(vP-way*a*keep+way*.5*keep)),B=cut(at(vP-way*b*keep+way*.5*keep));vec4 S=cut(at(vP));if(S.a<.5)discard;
vec3 c=mix(A.a>.9?A.rgb:S.rgb,B.a>.9?B.rgb:S.rgb,abs(a*2.-1.));
c=mix(vec3(.74,.86,.92),c,1.32);c=mix(c,vec3(.97,.99,1.),smoothstep(2.2,.2,vOn-n*1.6)*.8);gl_FragColor=vec4(hour(c),1.);}`,
  );

  return {
    group,
    gap,
    lake,
    dispose() {
      for (const g of shapes) g.dispose();
    },
  };
}
