import * as T from "three";

/** As many limbs as throw a shadow at once: eight of whoever digs, with the pick, and five of whoever rests. */
const MOST = 14;
/**
 * The shadow of a person on the rock and on the floor. From the point that is lit one looks at the lantern, and whatever
 * limb is in between keeps its light away: sharp under a foot, and soft where it falls far. So it moves as they do.
 * `casts`: two points for every limb, and how thick it is there. `reach`: where this is, and how far from there.
 */
export const CASTS = /* glsl */ `uniform vec4 casts[${MOST * 2}];uniform vec4 reach;uniform vec3 lantern;
float covered(vec3 p){
 vec3 q=p-reach.xyz;if(dot(q,q)>reach.w*reach.w)return 0.;
 vec3 d=lantern-p;float a=dot(d,d),all=0.;
 for(int i=0;i<${MOST};i++){vec4 m=casts[i*2],n=casts[i*2+1];if(m.w<=0.)break;
  vec3 e=n.xyz-m.xyz,r=p-m.xyz;float k=dot(e,e)+1e-5,f=dot(e,r),c=dot(d,r),b=dot(d,e);
  float s=clamp((b*f-c*k)/max(a*k-b*b,1e-5),0.,1.),t=clamp((b*s+f)/k,0.,1.);s=clamp((b*t-c)/a,0.,1.);
  float by=length(r+d*s-e*t),thick=mix(m.w,n.w,t),soft=.012+.11*s;
  all=max(all,1.-smoothstep(thick-soft*.6,thick+soft,by));}
 return all*smoothstep(reach.w,reach.w*.72,length(q));}
/** What is left of the light there: the deep violet that every shade of the mine has. */
vec3 cast_(vec3 p){return mix(vec3(1.),vec3(.27,.23,.38),covered(p));}`;

/** From where to where each limb goes, and how thick it is at both ends, in metres. */
const LIMBS: readonly (readonly [string, string, number, number])[] = [
  ["Hips", "Neck", 0.17, 0.13],
  ["Neck", "Head", 0.09, 0.15],
  ["LeftArm", "LeftHand", 0.065, 0.05],
  ["RightArm", "RightHand", 0.065, 0.05],
  ["LeftUpLeg", "LeftFoot", 0.1, 0.07],
  ["RightUpLeg", "RightFoot", 0.1, 0.07],
];

export class Casts {
  readonly #all = Array.from({ length: MOST * 2 }, () => new T.Vector4());
  readonly uniforms = {
    casts: { value: this.#all },
    reach: { value: new T.Vector4(0, 0, 0, 0) },
    lantern: { value: new T.Vector3() },
  };
  #n = 0;
  readonly #bones = new Map<T.Object3D, Map<string, T.Object3D>>();
  constructor(at: T.Vector3, far: number, lantern: readonly [number, number, number]) {
    this.uniforms.reach.value.set(at.x, at.y, at.z, far);
    this.uniforms.lantern.value.set(...lantern);
  }
  clear() {
    this.#n = 0;
    for (const v of this.#all) v.w = 0;
  }
  /** One thing more, from a to b. */
  limb(a: T.Vector3, b: T.Vector3, from: number, to = from) {
    if (this.#n >= MOST) return;
    this.#all[this.#n * 2]?.set(a.x, a.y, a.z, from);
    this.#all[this.#n * 2 + 1]?.set(b.x, b.y, b.z, to);
    this.#n++;
  }
  /** Somebody, as they stand now. */
  body(who: T.Object3D) {
    let bones = this.#bones.get(who);
    if (!bones) {
      bones = new Map();
      who.traverse((o) => {
        if ((o as T.Bone).isBone) bones?.set(o.name.replace(/^.*[:_]/, "").replace(/^mixamorig/, ""), o);
      });
      if (bones.size) this.#bones.set(who, bones);
    }
    for (const [from, to, thick, thin] of LIMBS) {
      const [a, b] = [bones.get(from), bones.get(to)];
      if (!a || !b) continue;
      a.getWorldPosition(v1);
      b.getWorldPosition(v2);
      // A head is over its bone, and a shoe before it.
      if (to === "Head") v2.y += 0.1;
      this.limb(v1, v2, thick, thin);
    }
  }
}
const v1 = new T.Vector3();
const v2 = new T.Vector3();

/** How many chips fly at a blow, and for how long one sees them. */
const CHIPS = 16;
const DUST = 5;
const FLY = 1.15;
/** What flies where the pick strikes: chips of stone that fall down, and dust that stays in the air a little. */
export class Chips {
  readonly mesh: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #t = { value: 9 };
  readonly #of = { value: 1 };
  readonly #high = { value: 800 };
  constructor(at: T.Vector3, side = -1) {
    const n = CHIPS + DUST;
    const g = new T.BufferGeometry();
    const seed = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) seed[i] = Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1;
    g.setAttribute("position", new T.BufferAttribute(seed, 3));
    g.setAttribute("dust", new T.Float32BufferAttribute(Array.from({ length: n }, (_, i) => (i < CHIPS ? 0 : 1)), 1)); // biome-ignore format: in a line
    this.mesh = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { t: this.#t, of: this.#of, high: this.#high, at: { value: at }, side: { value: side } },
        vertexShader: `attribute float dust;uniform float t,of,high;uniform vec3 at;uniform float side;varying float D,K;varying vec3 s;
void main(){s=fract(position+of*vec3(.37,.61,.83));D=dust;float a=(s.x-.35)*3.4,v=.5+1.5*s.y;
 vec3 go=vec3(-side*(sin(a)*.55+.55),0.,cos(a)*.5)*v*mix(1.,.28,dust);vec3 p=at+go*t*mix(1.,exp(-t),dust);
 p.y+=mix((1.+2.1*s.z)*t-4.9*t*t,.20*t+(s.z-.4)*.2,dust);float low=.05+.03*s.x;if(dust<.5&&p.y<low)p.y=low;
 K=t/${FLY.toFixed(2)};vec4 w=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*w;
 gl_PointSize=projectionMatrix[1][1]*high*.5*mix(.035+.06*s.y*s.y,.30+.60*K,dust)/-w.z;}`,
        fragmentShader: `precision mediump float;varying float D,K;varying vec3 s;
void main(){vec2 q=gl_PointCoord*2.-1.;
 if(D>.5){float r=length(q);gl_FragColor=vec4(.80,.60,.44,.38*pow(max(1.-r,0.),1.3)*(1.-K)*smoothstep(0.,.10,K));return;}
 float a=s.z*6.3+K*9.*(s.x-.5);q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;float e=max(abs(q.x)*1.1+q.y*.55,-q.y*1.25+q.x*.2);
 if(e>.80)discard;vec3 c=mix(vec3(.62,.44,.32),vec3(.93,.74,.52),step(0.,q.x+q.y*.4));
 gl_FragColor=vec4(mix(c,vec3(.115,.063,.10),step(.52,e)),1.-smoothstep(.72,1.,K));}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }
  burst() {
    this.#t.value = 0;
    this.#of.value = (this.#of.value + 1) % 97;
  }
  step(dt: number, high: number, seen: boolean) {
    this.#t.value += dt;
    this.#high.value = high;
    this.mesh.visible = seen && this.#t.value < FLY;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
