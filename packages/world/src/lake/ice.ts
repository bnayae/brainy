import * as T from "three";
import type { Stage } from "../town/live";
import { HOLE, LANTERN, SLUSH } from "./place";

type Three = [x: number, y: number, z: number];
type Box = [u: number, v: number, wide: number, high: number];
/** What the file of the lake says of it, beside what every place has. */
export interface Painted {
  /** Where the eyes stood that the picture was painted for, and how they looked. */
  eye: Three;
  to: Three;
  fov: number;
  aspect: number;
  /** Which piece of that view the larger picture shows. */
  box: Record<"core", Box>;
}
/** What everything on the lake shares. Whoever moves it writes here (lake.ts). */
export interface Now {
  time: T.IUniform<number>;
  /** How much heat is in the lantern, from 0 to 1. */
  warm: T.IUniform<number>;
  /** Where the pole knocked, and how many seconds ago. */
  knock: T.IUniform<T.Vector3>;
}
export const began = (): Now => ({
  time: { value: 0 },
  warm: { value: 0.5 },
  knock: { value: new T.Vector3(0, 0, 99) },
});
const f = (v: number) => v.toFixed(4);

export const NOISE = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h2(i),h2(i+vec2(1.,0.)),q.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),q.x),q.y);}`;
/** What the painting shows at a point of the world. */
const SEEN = `uniform mat4 seen;uniform sampler2D land,core;uniform vec4 box;
vec3 look(vec2 q){vec3 c=texture2D(land,q).rgb;vec2 m=(q-box.xy)/box.zw,i=smoothstep(.0,.04,m)*smoothstep(1.,.96,m);return mix(c,texture2D(core,m).rgb,i.x*i.y);}
vec2 at(vec3 p){vec4 q=seen*vec4(p,1.);return q.xy/q.w*.5+.5;}`;

/**
 * Where the clear ice ends and the white begins: less than 0 is white, in metres from the line between them. And where the
 * slush is, as big as 1 in its middle.
 */
const KINDS = `float clearAt(vec2 p){float w=vn(p*.55+7.3)-.5,w2=vn(p*1.7+2.1)-.5+.22*abs(vn(p*5.1)-.5);return p.x-(.42+.42*sin(p.y*.42+.9)+.10*min(0.,p.y+6.)-.33*smoothstep(-1.4,.6,p.y))+w*1.5+w2*.42;}
float slushAt(vec2 p){float w=vn(p*.8+3.7)-.5,w2=vn(p*2.3+9.)-.5;return 1.25-length((p-vec2(${f(SLUSH.x)},${f(SLUSH.z)}))*vec2(${f(1.25 / 1.14 / SLUSH.w)},${f(1.25 / 1.18 / SLUSH.l)}))+w*.8+w2*.28;}`;

/**
 * The ice itself is drawn and not painted, so that it stays sharp wherever one stands: what is frozen into it lies deep,
 * and moves as it should when one walks over it.
 */
const ICE = `precision highp float;varying vec3 vP;uniform sampler2D frozen;uniform float time,warm;uniform vec3 knock;${NOISE}${SEEN}${KINDS}
vec3 deep(vec2 p){return texture2D(frozen,p/6.).rgb;}
float line(float v,float wide,float soft){float e=fwidth(v)*.75+soft;return smoothstep(.5-wide-e,.5-wide+e,v);}
void main(){vec2 p=vP.xz;vec2 inHole=abs(p-vec2(${f(HOLE.x)},${f(HOLE.z)}))-vec2(${f(HOLE.w)},${f(HOLE.l)});if(max(inHole.x,inHole.y)<0.)discard;
vec3 see=normalize(vP-cameraPosition);float away=length(vP-cameraPosition),near=smoothstep(22.,5.,away);vec2 down=see.xz/max(.16,-see.y)*.75;
float k=clearAt(p),e=fwidth(k)+.004,s=slushAt(p),es=fwidth(s)+.01;
// The light of the morning and the shade of the trees, as the painting has them on a plain lake.
vec3 lit=look(at(vP))/vec3(.487,.560,.745);float sunny=smoothstep(.72,.98,dot(lit,vec3(.34)));
// What is reflected: the far shore and the mountains, turned over.
vec3 r=vec3(see.x,-see.y,see.z);float n1=vn(p*vec2(1.1,.35)+3.);r.x+=(n1-.5)*.05;r.y+=(vn(p*vec2(2.3,.8))-.5)*.02;float go=(-34.-vP.z)/min(-.05,r.z);vec3 hit=vP+r*go;vec2 q=at(hit);q.y=min(q.y,.985);vec3 back=look(q);
float shines=mix(.10,.72,pow(1.-clamp(-see.y,0.,1.),3.2));
// Clear ice: dark, and one looks far into it. Each crack is a wall of light that goes down.
float body=vn((p+down*.7)*.55)*.6+vn((p+down*.5)*1.4)*.4;vec3 c=mix(vec3(.022,.095,.24),vec3(.045,.245,.43),smoothstep(.25,.75,body));c=mix(c,vec3(.13,.47,.62),smoothstep(.62,.68,body)*.4);
float sheet=0.;for(int i=0;i<11;i++){float d=float(i)*.026;sheet=max(sheet,line(deep(p+down*d).r,.14,.05)*(1.-float(i)/11.5));}
c=mix(c,vec3(.27,.60,.80),sheet*.62*near);
for(int i=3;i>=1;i--){float d=float(i)*.13;vec3 t=deep((p+down*d)*1.15+float(i)*vec2(1.7,2.9));c=mix(c,mix(vec3(.24,.58,.70),vec3(.86,.97,1.),1.-float(i)/3.4),line(t.g,.10,.02)*near*(1.05-.24*float(i)));}
c=mix(c,back,shines);
vec3 top=deep(p);c=mix(c,vec3(.93,.99,1.),line(top.r,.0,.01)*(.55+.45*near));c=mix(c,vec3(.72,.90,.97),line(top.b,-.005,.01)*.55*near);c=mix(c,vec3(.42,.70,.86),smoothstep(.45,.0,k+.35*(vn(p*3.1)-.5))*.32);
float crack=line(deep(p*.37+2.3).r,-.012,.006)*smoothstep(34.,9.,away);c=mix(c,vec3(.94,.99,1.),crack*.9);
c+=vec3(1.,.80,.58)*sunny*.05;
// Powder that the wind left on it, in long tongues with an edge of their own.
float dust=vn(p*vec2(.50,1.5)+5.)*.62+vn(p*vec2(1.7,4.2))*.27+vn(p*vec2(6.,11.))*.11-.055-.12*smoothstep(-6.5,-2.5,p.y)*smoothstep(-.1,.1,k),ed=fwidth(dust)+.004;float powder=smoothstep(.560-ed,.560+ed,dust);
// White ice: full of air. Large calm shades, and the small bubbles only from near.
float m=vn(p*vec2(.55,.8)+1.7)*.55+vn(p*vec2(1.5,2.1)+4.)*.30+vn(p*5.)*.15,em=fwidth(m)+.012;
vec3 w=mix(vec3(.53,.62,.88),vec3(.68,.76,.95),smoothstep(.42-em,.42+em,m));w=mix(w,vec3(.84,.88,.99),smoothstep(.54-em,.54+em,m));
vec3 air=deep(p*2.3+1.1),air2=deep(p*3.7+2.6);w=mix(w,vec3(.52,.65,.88),line(air.g,-.02,.01)*.55*near);w=mix(w,vec3(1.),line(air2.g,-.02,.01)*.75*near);w=mix(w,vec3(.55,.68,.90),line(deep(p*.9+3.3).b,-.01,.01)*.55*near);
// Nearer to whoever looks it lies in the shade of the other shore.
float shade=smoothstep(1.2,4.2,p.y+1.6*(vn(p*vec2(.8,.6)+8.)-.5)+.35*(vn(p*2.6)-.5)-.35*p.x),esh=fwidth(shade)+.01;w*=mix(vec3(1.),vec3(.80,.80,.93),smoothstep(.30-esh,.30+esh,shade)*.55+smoothstep(.62-esh,.62+esh,shade)*.45);w=mix(w,back,shines*.16);vec3 snow=mix(vec3(.80,.87,.99),vec3(.97,.98,1.),smoothstep(.56,.66,dust));
w*=mix(vec3(.97,.96,1.02),vec3(1.10,1.0,.95),sunny);snow*=mix(vec3(1.),vec3(1.06,.99,.95),sunny);
c=mix(c,snow,powder*.94);c=mix(c,vec3(.20,.40,.58),smoothstep(.560-ed*2.-.012,.560-ed,dust)*(1.-powder)*.55*near);
// The line between the two: a rim of light on the white side, and ink on the clear one.
float white=smoothstep(e*.7,-e*.7,k);c=mix(c,w,white);c=mix(c,vec3(.97,.99,1.),smoothstep(-.050,-.035,k)*white);c=mix(c,vec3(.16,.34,.56),smoothstep(.012+e,.012,abs(k-.006))*.75*(.35+.65*near));c=mix(c,vec3(.60,.72,.92),crack*white*.8);
// Slush: needles and crumbs of ice that swim in dark water.
if(s>-.3){vec2 v=p*vec2(5.2,7.5)+.15*sin(time*.7+p.yx*3.);vec2 ci=floor(v);float f1=9.,f2=9.;vec2 id=ci,mid=v;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 g=ci+vec2(i,j),o=g+.5+(vec2(h2(g),h2(g+17.))-.5)*.8;float d=length(v-o);if(d<f1){f2=f1;f1=d;mid=o;id=g;}else if(d<f2)f2=d;}
float gap=f2-f1,eg=fwidth(gap)*.8+.02,big=.07+.20*h2(id+5.)+.5*smoothstep(.45,.0,s);vec3 wet=mix(vec3(.05,.22,.38),back,shines*.5);vec3 grain=mix(vec3(.55,.68,.88),vec3(.95,.98,1.),smoothstep(-.35,.45,(v.x-mid.x)*-.7+(mid.y-v.y)*.9+.4*h2(id)));
vec3 z=mix(wet,vec3(.05,.13,.24),smoothstep(big-.16-eg,big-.05,gap));z=mix(z,grain,smoothstep(big-eg,big+eg,gap));float in_=smoothstep(-es,es,s);c=mix(c,z,in_);c=mix(c,vec3(.96,.99,1.),smoothstep(-.10,-.07,s)*(1.-in_)*.8);}
c*=mix(vec3(1.),lit,.85);
// The warm light of the lantern on the ice around it.
vec2 l=p-vec2(${f(LANTERN.x)},${f(LANTERN.z)});float glow=exp(-dot(l,l)*1.5);c=mix(c,c*vec3(1.18,.94,.62)+vec3(.20,.09,.0),glow*warm*.9);c*=1.-.45*smoothstep(.24,.10,length(l));
// The rings of a knock.
float kr=length(p-knock.xy),t=knock.z;for(int i=0;i<3;i++){float R=.16+.20*float(i)+t*.9;c=mix(c,mix(vec3(.72,.97,1.),vec3(.16,.56,.74),white),smoothstep(.016+fwidth(kr),.010,abs(kr-R))*smoothstep(1.3,.2,t+.22*float(i)));}
// Where the hole was cut the edge is light.
float rim=length(max(inHole,0.))+min(0.,max(inHole.x,inHole.y));c=mix(c,vec3(.95,.99,1.),smoothstep(.075,.060,rim));c=mix(c,vec3(.10,.18,.34),smoothstep(.014,.006,abs(rim-.078))*.75);
gl_FragColor=vec4(c,1.);}`;

export interface Ice {
  group: T.Group;
  dispose(): void;
}
/** The painting of the shores, each of its points where it truly lies, and the ice between them. */
export function ice({ tex, parts, data }: Pick<Stage, "tex" | "parts" | "data">, now: Now): Ice {
  const o = (data as unknown as { lake: Painted }).lake;
  const eye = new T.PerspectiveCamera(o.fov, o.aspect, 0.1, 400);
  eye.position.set(...o.eye);
  eye.lookAt(...o.to);
  eye.updateMatrixWorld(true);
  eye.updateProjectionMatrix();
  // Beside its edges the picture goes on as in a mirror, for a screen that is wider than it.
  if (tex.land) [tex.land.wrapS, tex.land.wrapT] = [T.MirroredRepeatWrapping, T.MirroredRepeatWrapping];
  if (tex.frozen) [tex.frozen.wrapS, tex.frozen.wrapT] = [T.RepeatWrapping, T.RepeatWrapping];
  const uniforms = {
    ...now,
    seen: { value: eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse) },
    land: { value: tex.land },
    core: { value: tex["land-core"] },
    frozen: { value: tex.frozen },
    box: { value: new T.Vector4(...o.box.core) },
  };
  const part = parts.find((p) => p.name === "land");
  if (!part) throw new Error("the lake has no land");
  const shore = new T.BufferGeometry();
  shore.setAttribute("position", new T.BufferAttribute(part.xyz, 3));
  shore.setIndex(new T.BufferAttribute(part.index, 1));
  const plane = new T.PlaneGeometry(46, 36).rotateX(-Math.PI / 2).translate(0, 0, -9.5);
  const vertexShader =
    "varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}";
  const group = new T.Group();
  const draw = (g: T.BufferGeometry, fragmentShader: string, more: T.ShaderMaterialParameters = {}) => {
    const mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: T.DoubleSide, ...more }),
    );
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const all = [
    draw(
      shore,
      `precision highp float;varying vec3 vP;${SEEN}void main(){gl_FragColor=vec4(look(at(vP)),1.);}`,
    ),
    // A hair behind the shore, which goes a little over its edge.
    draw(plane, ICE, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }),
  ];
  return {
    group,
    dispose() {
      for (const m of all) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
