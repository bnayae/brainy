import * as T from "three";
import { type Air, clamp, first, INK, LIGHT, mix, NOISE, PEN, shape, soft } from "./paint";

/** What one of her heads does. All from 0 to 1. */
export interface Mind {
  /** From 0, up by her cave, to 1, down at the boat. */
  down: number;
  /** She has eaten: the eyes are soft, and she licks her lips. */
  fed: number;
  /** One will throw to this one. */
  marked: number;
  /** She catches something now. */
  snap: number;
}
export const HEADS = 6;
type Point = readonly [number, number, number];
interface Lair {
  /** Where the head hangs while it waits, how big it is, and how it leans, in degrees. */
  at: Point;
  size: number;
  lean: number;
  /** How the neck comes out of the cave. */
  out: Point;
}
/** Out of this hole in the rock come all the necks. */
export const CAVE = new T.Vector3(-6.2, 6.5, -9.9);
/** From the lowest head to the highest: whoever looks can say which is which. */
const lairs: readonly Lair[] = [
  { at: [-3.7, 2.9, -4.7], size: 1.1, lean: 8, out: [-6.0, 4.9, -7.2] },
  { at: [-1.5, 4.7, -6.4], size: 1.4, lean: -8, out: [-3.5, 7.1, -8.3] },
  { at: [1.2, 5.4, -9.4], size: 1.15, lean: 12, out: [-2.5, 6.9, -11] },
  { at: [-3.6, 6.5, -5.5], size: 1.15, lean: -12, out: [-5.2, 8.4, -8.2] },
  { at: [-0.4, 7.9, -8], size: 1.25, lean: 10, out: [-3.3, 9.1, -9.6] },
  { at: [-3.5, 9.4, -7.9], size: 1.1, lean: 6, out: [-5.6, 9.9, -9.2] },
];
const DEG = Math.PI / 180;
const BACK = ["#1c2c44", "#2b5068", "#3f8290", "#86ada0", "#e6d2a8"].map((c) => {
  const k = new T.Color().setStyle(c, T.LinearSRGBColorSpace);
  return `vec3(${k.r.toFixed(3)},${k.g.toFixed(3)},${k.b.toFixed(3)})`;
});
const RAMP = `vec3 back(float t){t=clamp(t,0.,1.)*4.;vec3 c=mix(${BACK[0]},${BACK[1]},clamp(t,0.,1.));c=mix(c,${BACK[2]},clamp(t-1.,0.,1.));c=mix(c,${BACK[3]},clamp(t-2.,0.,1.));return mix(c,${BACK[4]},clamp(t-3.,0.,1.));}`;

interface Packed {
  headPos: Int16Array;
  headNormal: Int8Array;
  headUv: Uint16Array;
  headColor: Uint8Array;
  headPart: Uint8Array;
  headIndex: Uint16Array;
  headInked: number;
  headScale: number;
  headMove: [number, number, number];
}
const many = (g: T.BufferGeometry) => {
  const it = new T.InstancedBufferGeometry();
  it.index = g.index;
  for (const [k, a] of Object.entries(g.attributes)) it.setAttribute(k, a);
  it.setDrawRange(g.drawRange.start, g.drawRange.count);
  it.instanceCount = HEADS;
  it.setAttribute(
    "who",
    new T.InstancedBufferAttribute(
      new Float32Array(HEADS).map((_, i) => i),
      1,
    ),
  );
  return it;
};

/**
 * Scylla: six heads on long necks out of one cave. Each moves by itself, and yet all necks are drawn in one go and all
 * heads in another.
 */
export class Beast {
  readonly group = new T.Group();
  readonly minds: Mind[] = lairs.map(() => ({ down: 0, fed: 0, marked: 0, snap: 0 }));
  /** Where the heads are now, and the tips of their noses. */
  readonly heads = lairs.map(() => new T.Vector3());
  readonly noses = lairs.map(() => new T.Vector3());
  /** One of them holds on to something here, such as the top of the mast. */
  holds: { head: number; at: T.Vector3; much: number } | null = null;
  /** How far all of them have gone back into the cave. */
  away = 0;
  readonly #down = lairs.map(() => 0);
  readonly #u;
  readonly #materials: T.Material[] = [];

  constructor(d: Packed, tex: { beast: T.Texture; scales: T.Texture }, air: Air) {
    const mats = () => lairs.map(() => new T.Matrix4());
    const vecs = () => lairs.map(() => new T.Vector4());
    this.#u = {
      ...air,
      skin: { value: tex.beast },
      scales: { value: tex.scales },
      H: { value: mats() },
      J: { value: mats() },
      A: { value: vecs() },
      B: { value: vecs() },
      C: { value: vecs() },
      D: { value: vecs() },
      M: { value: vecs() },
      size: { value: new T.Vector4(...d.headMove, d.headScale) },
    };
    const g = shape({
      pos: d.headPos,
      normal: d.headNormal,
      uv: d.headUv,
      color: d.headColor,
      part: d.headPart,
      index: d.headIndex,
    });
    const head = `attribute float who;attribute vec4 paint,part;uniform mat4 H[${HEADS}],J[${HEADS}];uniform vec4 size;`;
    const put =
      "int w=int(who+.5);mat4 M4=part.x<.5?H[w]:J[w];vec4 q=M4*vec4(position*size.w+size.xyz,1.);vec3 n=mat3(M4)*normal;";
    const heads = new T.Mesh(
      many(g),
      this.#own({
        side: T.DoubleSide,
        vertexShader: `${head}uniform vec4 M[${HEADS}];varying vec3 vN,vP;varying vec2 vU;varying vec4 vC;varying vec3 vM;void main(){${put}vN=n;vP=q.xyz;vU=uv;vC=vec4(paint.rgb,part.y);vM=M[w].xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
        fragmentShader: `uniform sampler2D skin;uniform float low;varying vec3 vN,vP;varying vec2 vU;varying vec4 vC;varying vec3 vM;${NOISE}${LIGHT}
void main(){if(vP.y<low)discard;vec3 n=gl_FrontFacing?vN:-vN,c=vC.rgb;int k=int(vC.a+.5);if(k==0||k==3)c=texture2D(skin,vU).rgb;
 if(k==3){c=mix(c*1.25,c*vec3(.55,.80,.78)+vec3(.05,.14,.12),vM.x);gl_FragColor=vec4(c,1.);return;}
 if(k==0)c*=1.06;c=lit(c,n,vP,k==2?.9:k==0?.5:.25,0.);float e=1.-max(0.,dot(normalize(n),normalize(cameraPosition-vP)));c+=vec3(1.,.93,.74)*pow(e,2.2)*vM.y*.85;gl_FragColor=vec4(mist(c,vP),1.);}`,
      }),
    );
    const headInk = new T.Mesh(
      many(first(g, d.headInked)),
      this.#own({
        side: T.BackSide,
        vertexShader: `${head}${PEN}void main(){${put}gl_Position=projectionMatrix*pen(viewMatrix*q,mat3(viewMatrix)*n,position*size.w,.0017);}`,
        fragmentShader: `void main(){gl_FragColor=${INK};}`,
      }),
    );
    const tube = neck();
    const curve = `attribute float who;attribute vec2 fin;uniform vec4 A[${HEADS}],B[${HEADS}],C[${HEADS}],D[${HEADS}];
void neck(out vec3 p,out vec3 n,out vec3 f,out vec2 at){int w=int(who+.5);vec3 a=A[w].xyz,b=B[w].xyz,c=C[w].xyz,e=D[w].xyz;float t=position.z,s=1.-t;p=s*s*s*a+3.*s*s*t*b+3.*s*t*t*c+t*t*t*e;
 vec3 d=normalize(3.*s*s*(b-a)+6.*s*t*(c-b)+3.*t*t*(e-c)),sd=normalize(cross(d,vec3(.02,1.,.01))),up=cross(sd,d);float L=t*A[w].w,r=mix(B[w].w,C[w].w,t)*(1.+.05*sin(L*5.5)+.03*sin(L*13.));
 if(fin.x>.5){float h=fin.x>1.5?1.:0.;p+=up*r*(.85+h*1.15)-d*r*.95*h+sd*position.x*r*.16*(1.-h);n=normalize(up*.4+sd*position.x+d*.2);f=mix(vec3(.18,.24,.34),vec3(.94,.51,.35),h);at=vec2(-1.,t);return;}
 n=up*position.x+sd*position.y;p+=n*r*(1.+.05*cos(atan(position.y,position.x)*6.)*step(-.2,position.x));f=vec3(position.x,0.,0.);at=vec2(uv.x*2.,L/(6.283*C[w].w)*2.);}`;
    const necks = new T.Mesh(
      many(tube),
      this.#own({
        side: T.DoubleSide,
        vertexShader: `${curve}varying vec3 vN,vP,vF;varying vec2 vA;void main(){vec3 p,n;neck(p,n,vF,vA);vN=n;vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: `uniform sampler2D scales;uniform float low;varying vec3 vN,vP,vF;varying vec2 vA;${NOISE}${LIGHT}${RAMP}
void main(){if(vP.y<low)discard;vec3 n=gl_FrontFacing?vN:-vN,c=vF;float wet=.3;if(vA.x>=0.){float q=.36-.36*vF.x+.22*(vn(vA*vec2(3.,5.))-.5),st=smoothstep(.25,.05,abs(fract(vA.y*.75+.12*vn(vA*4.))-.5))*step(-.3,vF.x);
 c=back(q-.17*st)*texture2D(scales,vA).rgb*1.42;wet=.5;}gl_FragColor=vec4(mist(lit(c,n,vP,wet,0.),vP),1.);}`,
      }),
    );
    const neckInk = new T.Mesh(
      many(tube),
      this.#own({
        side: T.BackSide,
        vertexShader: `${curve}${PEN}void main(){vec3 p,n,f;vec2 a;neck(p,n,f,a);gl_Position=projectionMatrix*pen(viewMatrix*vec4(p,1.),mat3(viewMatrix)*n,p,.0018);}`,
        fragmentShader: `void main(){gl_FragColor=${INK};}`,
      }),
    );
    for (const m of [heads, necks, headInk, neckInk]) {
      m.frustumCulled = false;
      this.group.add(m);
    }
    this.inks = [headInk, neckInk];
    this.step(0, new T.Vector3(1, 0, 0.4), true);
  }
  /** Her ink. It isn't drawn in the mirror of the water. */
  readonly inks: readonly T.Mesh[];
  #own(o: T.ShaderMaterialParameters) {
    const m = new T.ShaderMaterial({ uniforms: this.#u, ...o });
    this.#materials.push(m);
    return m;
  }
  /** How big a head is next to the others. */
  big(i: number) {
    return lairs[i]?.size ?? 1;
  }
  /** Where a head is when it has come all the way down: that is where a fish has to fly. */
  reach(i: number, boat: T.Vector3, out: T.Vector3) {
    const { at, size } = lairs[i] as Lair;
    out.set(boat.x - 1.75, 1.75 + 0.35 * size, boat.z - 4.3);
    return out.lerp(v.set(...at), 0.12);
  }

  /** `boat`: what they look at. */
  step(dt: number, boat: T.Vector3, still: boolean) {
    const t = this.#u.time.value;
    const { H, J, A, B, C, D, M } = this.#u;
    lairs.forEach((lair, i) => {
      const mind = this.minds[i] as Mind;
      const k = still ? 1 : 1 - Math.exp(-dt * 5.2);
      const was = this.#down[i] ?? 0;
      const down = was + (mind.down - was) * k;
      this.#down[i] = down;
      const d = down * down * (3 - 2 * down);
      const s = lair.size;
      const sway = still ? 0 : 1 - 0.55 * d;
      this.reach(i, boat, goal);
      at.set(...lair.at)
        .add(
          v
            .set(Math.sin(t * 0.7 + i * 2) * 0.16, Math.sin(t * 0.9 + i) * 0.22, Math.cos(t * 0.6 + i) * 0.14)
            .multiplyScalar(sway),
        )
        .lerp(goal, d);
      // Who has eaten goes back up, and rests.
      at.y += mind.fed * (1 - d) * 0.5;
      at.lerp(CAVE, this.away * 0.97);
      const hold = this.holds?.head === i ? this.holds : null;
      const face = v2.set(boat.x, 1.3, boat.z - 0.6).sub(at);
      let ry = Math.atan2(face.x, face.z);
      let rx = Math.atan2(-face.y, Math.hypot(face.x, face.z));
      rx = mix(rx * 0.55, rx, d) - 0.1 * mind.fed * (1 - d);
      ry += 0.12 * Math.sin(t * 0.5 + i * 1.7) * sway;
      let mouth = mix(mix(15, 5, mind.fed), 40, d) + 4 * Math.sin(t * 1.6 + i) * sway;
      mouth *= 1 - mind.snap * 0.95;
      if (hold) {
        at.lerp(hold.at, hold.much);
        mouth = mix(mouth, 7, soft(0.6, 1, hold.much));
        rx = mix(rx, 0.75, hold.much);
      }
      const rz = lair.lean * DEG * (1 - 0.5 * d);
      const q = turn.setFromEuler(e.set(rx, ry, rz, "YXZ"));
      const m = (H.value[i] as T.Matrix4).compose(at, q, v.setScalar(s));
      (J.value[i] as T.Matrix4).copy(m).multiply(hinge(mouth * DEG));
      (this.heads[i] as T.Vector3).copy(at);
      (this.noses[i] as T.Vector3).set(0, 0.05, 1.15).applyMatrix4(m);
      const end = v.set(0, 0.08, -0.55).applyMatrix4(m);
      const before = v2.set(0, 0.1, -2.2).applyMatrix4(m);
      const out = v3.set(...lair.out).lerp(before, 0.25 * d);
      const root = v4.copy(CAVE).add(v5.set((i % 3) * 0.5 - 1, (i % 2) * 0.7 - 0.4, -0.8 - (i % 2) * 0.4));
      const long = root.distanceTo(out) + out.distanceTo(before) * 0.7 + before.distanceTo(end);
      (A.value[i] as T.Vector4).set(root.x, root.y, root.z, long);
      (B.value[i] as T.Vector4).set(out.x, out.y, out.z, 0.5 * (0.7 + 0.3 * s));
      (C.value[i] as T.Vector4).set(before.x, before.y, before.z, 0.33 * s);
      (D.value[i] as T.Vector4).set(end.x, end.y, end.z, 0);
      const pulse = still ? 1 : 0.75 + 0.25 * Math.sin(t * 4.5);
      (M.value[i] as T.Vector4).set(mind.fed, clamp(mind.marked) * pulse, 0, 0);
    });
  }
  dispose() {
    this.group.traverse((o) => o instanceof T.Mesh && o.geometry.dispose());
    for (const m of this.#materials) m.dispose();
  }
}
/** Her jaw opens around here. */
const hinge = (a: number) =>
  jaw
    .makeTranslation(0, -0.02, -0.14)
    .multiply(m2.makeRotationX(a))
    .multiply(m3.makeTranslation(0, 0.02, 0.14));
/** A neck of length 1, with thorns along its back. x and y go around it, and z along it. */
function neck() {
  const [around, along, thorns] = [14, 30, 11];
  const pos: number[] = [];
  const uv: number[] = [];
  const fin: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= along; i++)
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      pos.push(Math.cos(a), Math.sin(a), i / along);
      uv.push(j / around, i / along);
      fin.push(0, 0);
      if (i === along || j === around) continue;
      const k = i * (around + 1) + j;
      index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
    }
  for (let i = 0; i < thorns; i++) {
    const t = 0.16 + (0.8 * i) / thorns;
    const k = pos.length / 3;
    for (const [x, dt, tip] of [
      [-1, -0.014, 0],
      [1, -0.014, 0],
      [0, 0.03, 0],
      [0, 0, 1],
    ] as const) {
      pos.push(x, 0, t + dt);
      uv.push(0, t);
      fin.push(1 + tip, 0);
    }
    index.push(k, k + 1, k + 3, k + 1, k + 2, k + 3, k + 2, k, k + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("fin", new T.Float32BufferAttribute(fin, 2));
  g.setIndex(index);
  return g;
}
const [v, v2, v3, v4, v5, at, goal] = Array.from({ length: 7 }, () => new T.Vector3()) as [
  T.Vector3,
  T.Vector3,
  T.Vector3,
  T.Vector3,
  T.Vector3,
  T.Vector3,
  T.Vector3,
];
const [jaw, m2, m3] = [new T.Matrix4(), new T.Matrix4(), new T.Matrix4()];
const turn = new T.Quaternion();
const e = new T.Euler();
