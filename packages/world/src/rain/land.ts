import * as T from "three";
import { keenOf } from "../street/keen";
import type { Part } from "../town/data";
import type { Stage } from "../town/live";

/** Where the painting was looked at from, and what it shows: half of its width and height for each metre away from there. */
export const EYE = [0, 1.93, 4.9] as const;
const HALF = 1000 / 918;
const SIZE = [2000, 856.4] as const;
/** What everything that wears the painting shares. */
export interface Hour {
  time: T.IUniform<number>;
  /** How far the water has come down the river, from 0 in the mountain to 1 in the sea: first a little, then all of it. */
  stream: T.IUniform<number>;
  river: T.IUniform<number>;
  /** How wet the field is, and how green. */
  soaked: T.IUniform<number>;
  green: T.IUniform<number>;
  /** The warmth that lies on the sea. */
  warm: T.IUniform<number>;
  /** The wind in what grows. */
  gust: T.IUniform<number>;
  /** The shade of the cloud: x, z, how far it reaches, and how dark. */
  shade: T.IUniform<T.Vector4>;
}
export const hour = (): Hour => ({
  time: { value: 0 },
  stream: { value: 0 },
  river: { value: 0 },
  soaked: { value: 0 },
  green: { value: 0 },
  warm: { value: 0 },
  gust: { value: 0 },
  shade: { value: new T.Vector4(0, 0, 1, 0) },
});

const vertex =
  "varying vec2 vU;varying vec3 vP;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
/**
 * One painting at three hours: dry, in the rain, and after it. Where the river runs, and how far the water has come, is
 * worked out from where a point lies in the picture, in its own measure (2000 wide, from its upper left corner).
 */
const fragment = (crop: readonly [number, number]) => `
precision highp float;
uniform sampler2D dry,wet,after,bare,grown,stand;
uniform float time,stream,river,soaked,green,warm,gust;uniform vec4 shade;
varying vec2 vU;varying vec3 vP;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
${keenOf("false", 1.5)}vec2 in_(vec2 u){return vec2(u.x,1.-clamp((1.-u.y-${crop[0]})/${crop[1] - crop[0]},.002,.998));}
void main(){
 vec2 p=vec2(vU.x*${SIZE[0]}.,(1.-vU.y)*${SIZE[1]});
 #ifdef BACK
 if(p.x<760.)discard;
 #endif
 // the wall of stones between the river and the field
 float wall=985.-(p.y-528.)*.5,bed=step(p.x,wall)*step(470.,p.y);
 // the way of the water: down from the hills, under the bridge, and out to the sea on the left
 float turned_=smoothstep(770.,700.,p.x)*step(560.,p.y),s=mix((p.y-470.)/215.*.72,.72+(760.-p.x)/240.*.28,turned_);
 vec2 way=normalize(mix(vec2(-.45,1.),vec2(-1.,-.12),turned_));
 vec2 u=vU;
 #ifdef LAND
 vec3 look=texture2D(dry,vU).rgb;
 float sea=smoothstep(.06,.16,look.b-look.r)*step(p.x,735.)*step(429.,p.y)*step(p.y,690.);
 float deep=(p.y-428.)/240.;
 u+=sea*vec2(.0009,.0016)*deep*vec2(sin(p.y*.35+time*.9),sin(p.x*.022+p.y*.12-time*1.1));
 #endif
 #ifdef LEAVES
 u.x+=(.0004+.0016*gust)*sin(time*2.1+p.x*.03+p.y*.05)*smoothstep(0.,90.,LEAVES-p.y);
 #endif
 vec3 c=keen(dry,u).rgb;
 float n=vn(p*.05)*.6+vn(p*.17)*.4;
 float in1=smoothstep(.0,.05,stream*1.1-s-n*.06),in2=smoothstep(0.,.09,river*1.15-s-n*.08);
 float wetness=mix(smoothstep(n,n+.25,soaked*1.25),in1,bed),grows=mix(smoothstep(n*.8,n*.8+.35,green*1.15),in2,bed);
 float rows=smoothstep(${crop[0] + 0.01},${crop[0] + 0.06},1.-vU.y)*step(1.-vU.y,${crop[1]});
 if(rows>0.&&(wetness>0.||grows>0.)){
  vec2 v=in_(u);
  vec3 w=keen(wet,v).rgb,a=keen(after,v).rgb;
  // what runs is drawn twice along its way, and the two take turns
  float runs=bed*smoothstep(.02,.1,max(w.b-c.b+.04*(w.b-w.r),a.b-a.r));
  if(runs>0.){
   float t=time*.55,k=fract(t),j=fract(t+.5);vec2 go=way/vec2(${SIZE[0]}.,-${SIZE[1]})*34.*mix(.45,1.,smoothstep(480.,640.,p.y));
   vec2 v1=in_(u-go*(k-.5)),v2=in_(u-go*(j-.5));float m=abs(k*2.-1.);
   w=mix(w,mix(texture2D(wet,v1).rgb,texture2D(wet,v2).rgb,m),runs*.8);
   a=mix(a,mix(texture2D(after,v1).rgb,texture2D(after,v2).rgb,m),runs);
  }
  float sways=(1.-bed)*smoothstep(.02,.1,a.g-a.r)*smoothstep(500.,640.,p.y);
  if(sways>0.)a=mix(a,texture2D(after,in_(u+vec2((.0004+.0022*gust)*sin(time*2.4+p.x*.02+p.y*.03),0.))).rgb,sways);
  c=mix(c,w,wetness*rows);c=mix(c,a,grows*rows);
 }
 #ifdef LAND
 // behind what stands there, and in the mirror, it is the bare land
 #ifdef SIDE
 float stands=1.;
 #else
 float stands=smoothstep(.2,.7,texture2D(stand,vU).r);
 #endif
 if(stands>0.){vec3 b=texture2D(bare,u).rgb,g=texture2D(grown,vec2(vU.x,1.-clamp((1.-vU.y-${crop[0]})/${1 - crop[0]},.002,.998))).rgb;c=mix(c,mix(b,g,grows*smoothstep(${crop[0]},${crop[0] + 0.05},1.-vU.y)),stands);}
 // warmth on the water, and its glitter
 float lies=sea*smoothstep(.5,0.,distance(p/vec2(460.,150.),vec2(.72,3.42)));
 float glit=pow(vn(vec2(p.x*.09-time*.6,p.y*.55+time*.9)),6.)*3.;
 c+=sea*glit*.10*deep;
 c=mix(c,c*vec3(1.35,1.12,.82)+vec3(.13,.07,0.),warm*lies*(.75+.25*sin(time*2.+p.y*.3)))+warm*lies*glit*vec3(.5,.36,.12);
 #endif
 float under_=shade.w*smoothstep(1.,.45,distance(vP.xz,shade.xy)/shade.z);
 c*=1.-vec3(.40,.34,.24)*under_;
 gl_FragColor=vec4(c,1.);
}`;

/** The stones around the terrace, lent from other places and turned to the colours of this one. */
const stones = {
  vertex:
    "attribute float lit;varying vec2 vU;varying vec3 vP;varying float vS;void main(){vU=uv;vS=lit;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
  fragment: `uniform sampler2D map;uniform vec4 tint,shade;varying vec2 vU;varying vec3 vP;varying float vS;
${keenOf("false", 1.5)}
void main(){vec3 c=keen(map,vU).rgb;c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),tint.a)*tint.rgb*vS;
 c*=1.-vec3(.40,.34,.24)*shade.w*smoothstep(1.,.45,distance(vP.xz,shade.xy)/shade.z);gl_FragColor=vec4(c,1.);}`,
  tints: { walls: [1.32, 1.24, 1.14, 0.55], caps: [1, 1.02, 1.12, 0.35] } as Record<string, number[]>,
};

/**
 * The land: everything that the painting shows beyond the terrace, each thing at its own distance. Its rim is on both
 * sides, so beyond it the same land is seen in a mirror that stands there: one bay, that closes around.
 */
export class Land {
  readonly group = new T.Group();
  readonly #gone: { dispose(): void }[] = [];

  constructor({ parts, tex, data }: Stage, now: Hour) {
    const crop = (data as unknown as { crop: [number, number] }).crop;
    const pictures = Object.fromEntries(
      ["dry", "wet", "after", "bare", "grown"].map((k) => [k, { value: tex[k] }]),
    );
    pictures.stand = { value: tex.stands };
    const paint = (defines: Record<string, unknown>) => {
      const m = new T.ShaderMaterial({
        uniforms: { ...pictures, ...now },
        defines,
        vertexShader: vertex,
        fragmentShader: fragment(crop).replaceAll("turned_", "bends"),
        side: T.DoubleSide,
      });
      this.#gone.push(m);
      return m;
    };
    const [land, side, plain] = [paint({ LAND: 1 }), paint({ LAND: 1, SIDE: 1 }), paint({})];
    const leaves: Record<string, string> = { pine: "440.", hill: "560." };
    for (const p of parts) {
      if (!p.live) continue;
      const g = shape(p);
      this.#gone.push(g);
      const tint = stones.tints[p.name];
      if (tint) {
        g.setAttribute("lit", new T.BufferAttribute(p.shade, 1, true));
        const stone = new T.ShaderMaterial({
          uniforms: { map: { value: tex[p.sheet] }, tint: { value: tint }, shade: now.shade },
          vertexShader: stones.vertex,
          fragmentShader: stones.fragment,
          side: T.DoubleSide,
        });
        this.#gone.push(stone);
        this.group.add(new T.Mesh(g, stone));
        continue;
      }
      const m = p.name === "land" ? land : leaves[p.name] ? paint({ LEAVES: leaves[p.name] }) : plain;
      this.group.add(new T.Mesh(g, m));
      // What the right rim of the painting cuts through goes on there as well.
      const sides = p.name === "land" ? [-1, 1] : ["pine", "hill"].includes(p.name) ? [1] : [];
      for (const at of sides) {
        const other = new T.Mesh(g, p.name === "land" ? side : m);
        other.matrixAutoUpdate = false;
        other.matrix.copy(mirror(at));
        this.group.add(other);
      }
      if (p.name !== "land") continue;
      // Behind, over the high wall, the mountains go on from the left to where the sea of the right begins.
      const back = new T.Mesh(g, paint({ LAND: 1, SIDE: 1, BACK: 1 }));
      back.matrixAutoUpdate = false;
      back.matrix.copy(mirror(-1)).multiply(mirror(1));
      this.group.add(back);
    }
  }
  dispose() {
    for (const g of this.#gone) g.dispose();
  }
}
function shape(p: Part) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(p.xyz, 3));
  g.setAttribute("uv", new T.BufferAttribute(p.uv, 2));
  g.setIndex(new T.BufferAttribute(p.index, 1));
  return g;
}
/** Seen in a mirror that stands on one rim of the painting, upright, through the eye. */
function mirror(side: number) {
  const a = Math.atan(HALF) * side;
  // The line of sight along the rim, and what stands across it.
  const n = new T.Vector3(Math.cos(a), 0, Math.sin(a));
  const e = new T.Vector3(...EYE);
  const d = 2 * n.dot(e);
  const m = new T.Matrix4().set(
    1 - 2 * n.x * n.x, 0, -2 * n.x * n.z, d * n.x,
    0, 1, 0, 0,
    -2 * n.z * n.x, 0, 1 - 2 * n.z * n.z, d * n.z,
    0, 0, 0, 1,
  ); // biome-ignore format: four rows of four
  return m;
}
