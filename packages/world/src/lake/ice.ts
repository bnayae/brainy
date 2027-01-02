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
  /** Where the player stands, and whether it is there. */
  feet: T.IUniform<T.Vector3>;
  /** Where it didn't carry: the place, how many seconds ago, and how: 1 it cracked, 2 it opened, and 0 nothing. */
  hurt: T.IUniform<T.Vector4[]>;
  /** How many of the twelve squares of water in the hole are frozen, and whether they are counted now. */
  frozen: T.IUniform<number>;
  counts: T.IUniform<number>;
}
export const began = (): Now => ({
  time: { value: 0 },
  warm: { value: 0.5 },
  knock: { value: new T.Vector3(0, 0, 99) },
  feet: { value: new T.Vector3() },
  hurt: { value: [new T.Vector4(), new T.Vector4()] },
  frozen: { value: 0 },
  counts: { value: 0 },
});
const f = (v: number) => `(${v.toFixed(4)})`;

export const NOISE = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h2(i),h2(i+vec2(1.,0.)),q.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),q.x),q.y);}`;
/** The light of the lantern on whatever stands near it, and the evening that lies over everything else. */
export const EVENING = `uniform float warm;
float lantern(vec3 p,vec3 n){vec3 l=vec3(${f(LANTERN.x)},.24,${f(LANTERN.z)})-p;float d=length(l);return warm*(.25+.75*max(0.,dot(n,l/d)))*exp(-d*d*1.1)*smoothstep(.02,.20,d);}
vec3 evening(vec3 c){float l=dot(c,vec3(.3,.5,.2));c=mix(vec3(l),c,.90);return pow(max(c,0.),vec3(1.14,1.13,1.10))*vec3(.915,.91,.94);}`;
/** What the painting shows at a point of the world. */
const SEEN = `uniform mat4 seen;uniform sampler2D land,core;uniform vec4 box;
vec3 look(vec2 q){vec3 c=texture2D(land,q).rgb;vec2 m=(q-box.xy)/box.zw,i=smoothstep(.0,.04,m)*smoothstep(1.,.96,m);return mix(c,texture2D(core,m).rgb,i.x*i.y);}
vec2 at(vec3 p){vec4 q=seen*vec4(p,1.);return q.xy/q.w*.5+.5;}`;

/**
 * Where the clear ice ends and the white begins: less than 0 is white, in metres from the middle of the change. And where
 * the slush is, as big as 1 in its middle.
 */
const KINDS = `float clearAt(vec2 p){float w=vn(p*.55+7.3)-.5,w2=vn(p*1.7+2.1)-.5,w3=vn(p*5.1)-.5;return p.x-(.30+.42*sin(p.y*.42+.9)+.10*min(0.,p.y+6.)-.42*smoothstep(-1.2,.5,p.y)+.30*smoothstep(.6,1.3,p.y)-.50*smoothstep(1.7,3.,p.y))+w*1.5+w2*.42+w3*.16;}
float slushAt(vec2 p){float w=vn(p*.8+3.7)-.5,w2=vn(p*2.3+9.)-.5,w3=vn(p*6.)-.5;return 1.25-length((p-vec2(${f(SLUSH.x)},${f(SLUSH.z)}))*vec2(${f(1.1 / SLUSH.w)},${f(1.06 / SLUSH.l)}))+w*.8+w2*.3+w3*.2;}`;

/**
 * The ice itself is drawn and not painted, so that it stays sharp wherever one stands: what is frozen into it lies deep,
 * and moves as it should when one walks over it.
 */
const ICE = `precision highp float;varying vec3 vP;uniform sampler2D inside;uniform float time,counts;uniform vec3 knock,feet;uniform vec4 hurt[2];${NOISE}${EVENING}${SEEN}${KINDS}
vec3 deep(vec2 p){return texture2D(inside,p/6.).rgb;}
float line(float v,float wide,float soft){float e=fwidth(v)*.75+soft;return smoothstep(.5-wide-e,.5-wide+e,v);}
// What stands on the other shore, turned over: the trees are near, and the mountains far.
vec3 turned(vec3 r){float a=(-22.-vP.z)/min(-.04,r.z);float y=r.y*a;a=mix(a,(-88.-vP.z)/min(-.04,r.z),smoothstep(4.,9.,y));vec2 q=at(vP+r*a);q.y=min(q.y,.985);return look(q);}
void main(){vec2 p=vP.xz;vec2 inHole=abs(p-vec2(${f(HOLE.x)},${f(HOLE.z)}))-vec2(${f(HOLE.w)},${f(HOLE.l)});if(max(inHole.x,inHole.y)<0.)discard;
vec3 see=normalize(vP-cameraPosition);float away=length(vP-cameraPosition),near=smoothstep(24.,6.,away);vec2 down=see.xz/max(.16,-see.y)*.75;
float k=clearAt(p),s=slushAt(p);
// The light of the evening and the shade of the trees, as the painting has them on a plain lake.
vec3 lit=look(at(vP))/vec3(.487,.560,.745);float sunny=smoothstep(.72,.98,dot(lit,vec3(.34)));
float shines=mix(.06,.86,pow(1.-clamp(-see.y,0.,1.),2.6));
// Clear ice: dark as glass, and one looks far into it. Large calm clouds of blue, and cracks that go down as thin walls.
float body=vn((p+down*.8)*.42+2.)*.58+vn((p+down*.55)*1.05)*.30+vn((p+down*.35)*2.6)*.12-.15*smoothstep(1.5,3.2,p.y);
vec3 c=mix(vec3(.012,.055,.185),vec3(.035,.21,.41),smoothstep(.30,.52,body));c=mix(c,vec3(.13,.45,.60),smoothstep(.48,.72,body)*.85);
float sheet=0.;for(int i=0;i<10;i++){float d=float(i)*.016;sheet=max(sheet,line(deep((p+down*d)*.62+2.3).r,.05,.09)*(1.-float(i)/10.5));}c=mix(c,vec3(.24,.58,.76),sheet*.34*near);
// Bubbles that froze on their way up stand over one another, and grow fainter below.
float some=smoothstep(.40,.62,vn(p*1.3+4.4))*smoothstep(11.,5.5,away);if(some>0.)for(int i=2;i>=0;i--){vec3 t=deep((p+down*float(i)*.026)*1.45);c=mix(c,mix(vec3(.38,.66,.84),vec3(.95,.98,1.),1.-float(i)/2.6),line(t.g,-.10+.20*vn(p*1.9+8.),.015)*some*(1.-.24*float(i)));}
vec3 r=vec3(see.x,-see.y,see.z);r.x+=(vn(p*vec2(1.3,.22)+3.)-.5)*.018;vec3 back=(turned(r)*2.+turned(r+vec3(.004,.022,0.))+turned(r+vec3(-.004,-.018,0.)))*.25;
back=mix(back,back*vec3(.90,1.02,1.20)+vec3(.02,.05,.09),.85);c=mix(c,back,shines);
// The two lamps at the far gate lie on it as long strips of light.
float la=(-21.2-vP.z)/min(-.04,r.z);vec3 lp=vP+r*la;for(int i=0;i<2;i++){float lx=i==0?-1.3:1.5;c+=vec3(1.,.66,.30)*exp(-pow((lp.x-lx)/.13,2.))*exp(-pow((lp.y-2.25)/1.15,2.))*.85*step(vP.z,20.);}
// Fine cracks in the glass itself, and now and then a plane that mirrors the sky.
vec3 thin=deep(p*.74+vec2(3.3,.7));float glass=smoothstep(.2,.9,k)*smoothstep(14.,5.,away);c=mix(c,vec3(.62,.84,.95),line(thin.r,.012,.006)*.75*glass);c=mix(c,vec3(.72,.90,.98),line(thin.b,.01,.008)*.6*glass);
// A few cracks go right through, over all kinds of ice.
float crack=line(deep(p*.46+vec2(6.00,0.89)).r,.006,.006)*smoothstep(26.,7.,away);c=mix(c,vec3(.82,.92,.99),crack*.85);
// White ice: full of air, soft as snow, with calm shades of blue and violet.
float m=vn(p*vec2(.50,.85)+1.7)*.56+vn(p*vec2(1.3,2.3)+4.)*.30+vn(p*5.)*.14,grain=vn(p*vec2(9.,15.))-.5;
vec3 w=mix(vec3(.66,.68,.89),vec3(.80,.80,.93),smoothstep(.34,.52,m+grain*.05));w=mix(w,vec3(.91,.885,.96),smoothstep(.48,.70,m+grain*.06));
w=mix(w,vec3(.57,.63,.90),smoothstep(.56,.62,vn(p*vec2(.62,1.25)+11.)*.7+vn(p*vec2(2.1,3.3)+6.)*.3)*.42);w*=1.+grain*.035*near;
vec3 air=deep(p*2.1+1.1);w=mix(w,vec3(.66,.72,.90),line(air.g,-.01,.02)*.45*near);
vec2 by=p-vec2(${f(LANTERN.x)},${f(LANTERN.z)});w=mix(w,vec3(.845,.825,.935),exp(-dot(by,by)*.55)*.88);w*=mix(vec3(.96,.95,1.02),vec3(1.06,.99,.96),sunny);w=mix(w,vec3(.54,.66,.90),crack*.8);w=mix(w,back,shines*.10);
// From the white into the clear it thins out: milk first, then glass.
float brush=(vn(p*vec2(2.2,4.2)+5.)-.5)*.30+(vn(p*vec2(6.,11.))-.5)*.14,t_=k+brush;
c=mix(c,vec3(.34,.60,.76),smoothstep(.85,.10,t_)*.72);c=mix(c,w,smoothstep(.20,-.16,t_));
// Here and there the wind left a little snow on it.
float dust=vn(p*vec2(.62,1.05)+5.)*.60+vn(p*vec2(1.9,2.9))*.28+vn(p*vec2(6.,9.))*.12;c=mix(c,vec3(.84,.86,.97),smoothstep(.74,.78,dust)*.8*step(0.,k)*smoothstep(13.,8.,away));
// Slush: crumbs of ice that swim in cold water. It is grey and wet, and nothing in it shines.
if(s>-.3){vec2 v=p*vec2(3.5,5.)+.07*sin(time*.8+p.yx*2.3);v+=(vec2(vn(p*7.),vn(p*7.+9.))-.5)*.55;vec2 ci=floor(v);float f1=9.,f2=9.;vec2 id=ci,mid=v;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 g=ci+vec2(i,j),o=g+.5+(vec2(h2(g),h2(g+17.))-.5)*.75;float d=length(v-o)*(.80+.55*h2(g+3.));if(d<f1){f2=f1;f1=d;mid=o;id=g;}else if(d<f2)f2=d;}
// Lumps that swim: wet and dark between them, pale and half clear on top, and the sky shines in the water.
float lump=min(f2-f1-.10-.16*h2(id+5.),(.56-f1)*1.1)-.30*smoothstep(.42,.0,s),el=fwidth(lump)*.9+.015,wave=vn(p*vec2(5.,15.)+vec2(time*.4,-time*.25));vec3 wet=mix(vec3(.035,.115,.26),vec3(.10,.27,.45),wave);wet=mix(wet,back*1.1,shines*.55+.12);
wet=mix(wet,vec3(.80,.90,1.),smoothstep(.70,.78,wave)*.75);wet=mix(wet,vec3(.42,.63,.80),smoothstep(-.16,.0,lump)*.55);vec2 up=v-mid;float top=clamp(.55-up.x*.55-up.y*.75+(vn(p*19.)-.5)*.35,0.,1.);
vec3 z=mix(vec3(.43,.55,.76),vec3(.86,.88,.96),top);z=mix(z,vec3(.58,.78,.90),smoothstep(.13,.02,lump)*.75);z=mix(wet,z,smoothstep(-el,el,lump)*(.80+.20*h2(id)));c=mix(c,z,smoothstep(-.14,.16,s+grain*.2));}
// Where it didn't carry: white ice cracks like a star, and slush opens and shows the dark water under it.
for(int i=0;i<2;i++){vec2 o=p-hurt[i].xy;float R=length(o),ago=hurt[i].z,how=hurt[i].w;if(how<.5||R>3.4)continue;float grows=1.-exp(-ago*4.5);
if(how<1.5){float w1=vn(o*1.9+hurt[i].xy)-.5,w2=vn(o*6.3)-.5,a=(atan(o.y,o.x)+w1*.85+w2*.22)/6.2831853*11.,id=mod(floor(a),11.),far=2.5*grows*(.42+.58*h2(vec2(id,3.7))),u=abs(fract(a)-.5)*.571*R,wide=.030*max(0.,1.-R/far),e=fwidth(u)+.002;
float ray=smoothstep(wide+e,wide*.35,u)*step(R,far),lip=smoothstep(wide*2.6+e*2.,wide,u)*step(R,far);float ring=0.;for(int j=0;j<3;j++){float q=(.30+.42*float(j))*(1.+w1*.55)+.07*w2;ring=max(ring,smoothstep(.013+e,.004,abs(R-q))*step(q,2.1*grows)*step(.34,h2(vec2(id,float(j)))));}
c=mix(c,vec3(.95,.97,1.),lip*.75);c=mix(c,vec3(.045,.17,.33),max(ray,ring*.85));c=mix(c,c*vec3(.80,.87,.98),smoothstep(1.1*grows,.1,R)*.5);}
else{float open=(.86+.20*(vn(o*3.1+4.)-.5)+.10*(vn(o*9.)-.5))*grows-R,wave=vn(o*vec2(5.,9.)+vec2(time*.5,-time*.3));vec3 dark=mix(vec3(.018,.085,.20),vec3(.07,.24,.42),wave);dark=mix(dark,back*1.1,shines*.5+.10);dark=mix(dark,vec3(.72,.86,.97),smoothstep(.055,.0,abs(fract(R*3.2-time*.55)-.5)-.10)*.30*smoothstep(.0,.25,open));
c=mix(c,vec3(.90,.94,.99),smoothstep(-.10,-.02,open)*.8);c=mix(c,dark,smoothstep(-.015,.03,open));}}
c*=mix(vec3(1.),lit,.85);
// Whoever stands here throws a shade away from the low sun, and another away from the lantern.
vec2 o=p-feet.xy;vec2 sw=normalize(vec2(.86,-.36));float al=dot(o,sw),ac=dot(o,vec2(-sw.y,sw.x));float shadow=smoothstep(.20+.05*al,.10,abs(ac))*smoothstep(-.08,.10,al)*smoothstep(2.1,1.3,al);c=mix(c,c*vec3(.60,.64,.86),shadow*.62*feet.z);
c=evening(c);
// The warm light of the lantern on the ice around it.
vec2 l=p-vec2(${f(LANTERN.x)},${f(LANTERN.z)});float ld=length(l),glow=warm*(exp(-ld*ld*2.6)*.75+exp(-ld*ld*.62)*.42);vec2 fl=feet.xy-vec2(${f(LANTERN.x)},${f(LANTERN.z)});float fd=length(fl);vec2 fn=fl/fd;float behind=smoothstep(.17+.10*(dot(l,fn)-fd),.07,abs(dot(l,vec2(-fn.y,fn.x))))*smoothstep(fd-.05,fd+.15,dot(l,fn));glow*=1.-.6*behind*feet.z;
c=c*(1.+glow*vec3(.44,.13,-.24))+vec3(.20,.10,.02)*glow*(.35+.65*smoothstep(.2,-.2,t_));c*=1.-.40*smoothstep(.26,.10,ld);
// Twelve marks lie around the lantern, and as many of them are lit as there is heat in it.
if(counts>.0&&ld<.8){float a=fract(atan(l.x,-l.y)/6.2831853+1./24.)*12.,i=floor(a),u=(fract(a)-.5)*.5235988*ld,d=length(vec2(u,max(0.,abs(ld-.40)-.055))),e=fwidth(ld),on=smoothstep(i,i+.35,warm*12.);c=mix(c,vec3(.10,.10,.20),smoothstep(.040+e,.034,d)*counts*.9);c=mix(c,mix(vec3(.42,.47,.64),mix(vec3(1.,.66,.20),vec3(1.,.94,.66),smoothstep(.026,.0,abs(u))),on),smoothstep(.024+e,.020,d)*counts);c+=vec3(1.,.58,.16)*exp(-d*d*260.)*on*.30*counts;}
// The rings of a knock go out from the very end of the pole.
float kr=length(p-knock.xy),t=knock.z;if(t<2.){for(int i=0;i<3;i++){float R=.05+.62*max(0.,t-.16*float(i)),on=step(.16*float(i),t)*smoothstep(1.55,.35,t+.10*float(i));float hw=.009+.006*t;c=mix(c,mix(vec3(.66,.94,1.),vec3(.26,.60,.80),smoothstep(.2,-.2,t_)),smoothstep(hw+fwidth(kr),hw*.5,abs(kr-R))*on*.9);}c=mix(c,vec3(.92,1.,1.),exp(-kr*kr*420.)*smoothstep(.5,.0,t));}
// Where the hole was cut the ice is white with small cracks, and a little wet.
float rim=length(max(inHole,0.))+min(0.,max(inHole.x,inHole.y));rim+=(vn(p*17.)-.5)*.020;vec3 edge=mix(vec3(.80,.86,.96),vec3(.95,.95,.99),smoothstep(.055,.02,rim));edge=edge*(1.+glow*vec3(.35,.12,-.25));c=mix(c,evening(edge),smoothstep(.066,.050,rim)*.92);c=mix(c,c*vec3(.66,.72,.88),smoothstep(.16,.05,rim)*smoothstep(.045,.07,rim)*.55);
// It is darker close to whoever looks, as at the edge of a picture.
c*=mix(vec3(1.),vec3(.80,.80,.88),smoothstep(1.7,4.2,p.y));gl_FragColor=vec4(c,1.);}`;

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
    inside: { value: tex.frozen },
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
      `precision highp float;varying vec3 vP;${EVENING}${SEEN}void main(){gl_FragColor=vec4(evening(look(at(vP))),1.);}`,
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
