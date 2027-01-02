import * as T from "three";
import type { Made, Task, Three } from "../data";
import { type Drawn, ease, mix, type Now, type Sounds, type Stage, Stone, V, type View } from "./stage";

const RAD = Math.PI / 180;
/** The middle of it on the ground, and which way one looks at it. */
const [X, Z, YAW] = [-0.93, 3.7585, 80];
/** Where one stands to send the cold: a stone of the street on the left, in both pictures. */
const STANDS = { up: [0.93, 4.8325], wide: [-0.93, 5.9063] } as const;
/** How high it hangs. */
const HIGH = { up: 2.55, wide: 2.28 };
/** One bond of water, 0.957 of an ångström, is so many metres long here. */
const S = 0.42;
/**
 * A slice of true ice, in bonds of water. Between two oxygens there are 2.76 ångström, all the angles are those of a
 * tetrahedron, and in a ring every other molecule stands a little further back (water.lsbu.ac.uk/water/hexagonal_ice.html).
 */
export const APART = 2.76 / 0.957;
export const ring: readonly { at: Three; out: Three }[] = [...Array(6)].map((_, i) => {
  const a = (i * 60 + 30) * RAD;
  const back = i % 2 ? 1 : -1;
  const wide = APART * Math.sqrt(8 / 9);
  return {
    at: [Math.cos(a) * wide, Math.sin(a) * wide, (back * APART) / 6],
    // The hand that isn't in the ring reaches for a neighbour further out.
    out: [Math.cos(a) * Math.sqrt(8 / 9), Math.sin(a) * Math.sqrt(8 / 9), -back / 3],
  };
});
/** In water: where each of them wanders, and how it is turned at first. They are nearer to each other than in ice, as in truth. */
const LOOSE = [
  [0.78, 0.42, 0.3, 3.9],
  [-0.12, 0.8, -0.3, 2.4],
  [-0.84, 0.24, 0.25, 0.4],
  [-0.42, -0.4, -0.2, 5.0],
  [0.2, -0.86, 0.1, 0.9],
  [0.72, -0.38, -0.3, 1.9],
] as const;
/** Seconds: the cold on its way, until all of them stand in the ring, and how long thawing takes. */
const WAY = 0.9;
const FREEZES = 3.4;
const THAWS = 2;
const BLUE: Three = [0.75, 0.96, 1];

/** Water that one sends cold to: six molecules that slide about take hold of each other, and stand in a ring. */
export class Ice implements Stage {
  readonly ground = new T.Group();
  readonly quiet = "street";
  readonly aside = true;
  readonly #sound: (name: Sounds) => void;
  readonly #stone = new Stone([0.42, 0.86, 1], ...STANDS.up);
  readonly #flake = flake();
  /** 1 is ice, and `want` is where it goes. */
  #cold = 0;
  #want = 0;
  /** The cold on its way, in seconds, or below 0. */
  #way = -1;
  #ready = false;
  #time = 0;
  #hints = 0;
  readonly goal = {
    id: "ice",
    name: "להקפיא מים",
    drawing:
      "M12 3v18M4.200 7.500l15.600 9M4.200 16.500l15.600-9M9.500 4.300L12 6.800l2.500-2.500M9.500 19.700L12 17.200l2.500 2.500M4 10.800l3.300-1-.800-3.300M20 13.200l-3.300 1 .800 3.300",
    at: [0, 5.4],
    sight: [0, 0.3, 5.4],
    hangs: [X, 2.6, Z],
  } as const;
  #idle = 0;
  #rang = false;
  #made: Made[] = [];
  readonly #right = V(Math.cos(YAW * RAD), 0, -Math.sin(YAW * RAD));
  readonly #away = V(-Math.sin(YAW * RAD), 0, -Math.cos(YAW * RAD));

  constructor(sound: (name: Sounds) => void) {
    this.#sound = sound;
    this.#flake.mesh.position.set(X, 0.014, Z);
    this.ground.add(this.#stone.mesh, this.#flake.mesh);
  }
  holds(x: number, z: number, was: boolean) {
    return Math.hypot(x - 0.35, z - 4.6) < (was ? 3.3 : 2.4);
  }
  view(up: boolean): View {
    const aside = up ? 0.35 : 0.2;
    return {
      foot: [X + this.#right.x * aside, Z + this.#right.z * aside],
      yaw: YAW,
      back: up ? 9.6 : 8.2,
      high: up ? 2.7 : 2.2,
      to: [X, up ? 2.15 : 2.25, Z],
      fov: up ? 56 : 44,
    };
  }
  begin() {
    // One who comes finds water.
    this.#cold = this.#want = this.#hints = this.#idle = 0;
    this.#way = -1;
    this.#rang = false;
  }
  says(): Task {
    const asks = { id: "ice", missed: false, hints: this.#hints };
    const ready = this.#ready && this.#way < 0 && this.#cold === this.#want;
    if (this.#want && this.#cold === 1)
      return {
        name: "קרח",
        text: "כל מולקולה מחזיקה בשכנות שלה. לכן יש לפתית שלג שש זרועות.",
        act: "thaw",
        ready,
      };
    return {
      name: "להקפיא מים",
      text: this.#want
        ? "המולקולות מאיטות, ותופסות זו את זו."
        : this.#cold
          ? "המולקולות עוזבות זו את זו, ושוב מחליקות."
          : this.#ready
            ? "לוחצים על הכפתור, והקור יוצא לדרך."
            : "במים המולקולות מחליקות זו על זו. נעמדים על האבן שמאירה.",
      act: "cold",
      ready,
      asks,
    };
  }
  act() {
    if (!this.says().ready) return;
    this.#idle = 0;
    this.#sound("throw");
    if (this.#want) {
      this.#want = 0;
      this.#rang = false;
    } else this.#way = 0;
  }
  hint() {
    this.#hints++;
    this.#idle = 60;
    this.#sound("tap");
  }
  made() {
    return this.#made;
  }
  step({ dt, her, up, calm, on, here, near }: Now, { list, dots, tags }: Drawn) {
    const [sx, sz] = STANDS[up ? "up" : "wide"];
    this.#stone.place(sx, sz);
    this.#ready = here && this.#stone.has(her);
    this.#time += dt;
    this.#idle += dt;
    this.#made = [];
    if (this.#way >= 0) {
      this.#way += dt;
      if (this.#way >= WAY) {
        this.#way = -1;
        this.#want = 1;
      }
    }
    const to = this.#want ? dt / FREEZES : -dt / THAWS;
    this.#cold = calm && dt ? this.#want : Math.min(1, Math.max(0, this.#cold + to));
    if (this.#cold === 1 && !this.#rang) {
      this.#rang = true;
      this.#sound("right");
    }
    const cold = this.#cold;
    const time = calm ? 0 : this.#time;
    const calls = (here || near) && !this.#want && this.#way < 0 && !this.#ready;
    this.#stone.set(
      this.#ready ? 1 : calls ? 0.55 + (calm ? 0.25 : 0.45 * (0.5 + 0.5 * Math.sin(time * 3.2))) : 0,
      calls && !calm ? (time * 0.55) % 1 : -1,
      near ? 1 : mix(0.35, calls || this.#ready || !here ? 1 : 0.6, on),
    );
    this.#flake.set(ease(0.35, 1, cold) * mix(0, 1, on));
    if (on <= 0.003) return;

    const mid = V(X, HIGH[up ? "up" : "wide"], Z);
    const [right, away] = [this.#right, this.#away];
    const turned = ([x, y, z]: readonly [number, number, number]) =>
      right
        .clone()
        .multiplyScalar(x)
        .add(V(0, y, 0))
        .addScaledVector(away, z);
    // The same letters, whether it is water or ice.
    tags.push({ name: "water", at: mid, far: S * APART * 1.3, show: on });
    // ---- the aim: six empty places, where the molecules will stand
    const goal = on * (1 - ease(0.45, 0.8, cold));
    // ---- the six of them
    const oxygens = ring.map(({ at, out }, i) => {
      const [x, y, z, q] = LOOSE[i] ?? [0, 0, 0, 0];
      const w = time * 0.55 + i * 1.7;
      const free = V(x, y, z).add(V(0.24 * Math.sin(w), 0.2 * Math.cos(w * 1.27), 0.15 * Math.sin(w * 0.8)));
      const next = ring[(i + 1) % 6]?.at ?? at;
      const home = V(...at).multiplyScalar(S);
      // One after the other, each once its neighbour stands.
      const k = ease(i * 0.07, 0.6 + i * 0.07, cold);
      const p = turned(free.lerp(home, k).toArray()).add(mid);
      const spin = q + 0.5 * Math.sin(w * 0.9) + time * 0.16 * (i % 2 ? 1 : -1);
      const hand = (o: number) =>
        turned([Math.cos(spin + o), Math.sin(spin + o), 0.3 * Math.sin(q * 3)]).normalize();
      const [one, two] = [hand(-0.91), hand(0.91)];
      const inRing = turned([next[0] - at[0], next[1] - at[1], next[2] - at[2]]).normalize();
      const turn = facing(one, two).slerp(facing(inRing, turned(out).normalize()), k);
      const shakes = calm ? 0 : 0.012 * cold * Math.sin(time * 7 + i * 2);
      p.y += shakes;
      list.push({ shape: "water", at: p, turn, size: S, show: on, blur: 1 - on, deep: 0, light: 1 });
      if (goal > 0.01)
        list.push({
          shape: { atoms: [["O", 0, 0, 0]], bonds: [] },
          at: turned(home.toArray()).add(mid),
          turn,
          size: S * 1.25,
          show: goal * (0.45 + 0.2 * Math.sin(time * 2.4 - i)),
          blur: 0,
          deep: 0,
          light: -1,
        });
      return { p, k, inRing };
    });
    // ---- how they hold each other: for a moment in water, and for good in ice
    oxygens.forEach(({ p, k, inRing }, i) => {
      const next = oxygens[(i + 1) % 6];
      if (!next) return;
      const holds = Math.min(k, next.k);
      const from = p.clone().addScaledVector(inRing, S * 1.26);
      const end = next.p.clone().addScaledVector(inRing, -S * 0.42);
      for (let j = 0; j < 4; j++)
        dots.push({
          at: from.clone().lerp(end, (j + 0.5) / 4),
          size: 0.05,
          colour: BLUE,
          show: on * ease(0.8, 1, holds),
        });
    });
    // ---- the cold: the way it will take, and then on its way
    const start = V(sx, 1.35, sz);
    if (here && !this.#want && this.#way < 0)
      for (let i = 0; i < 12; i++) {
        const k = (i + (calm ? 0.5 : (time * 0.9) % 1)) / 12;
        dots.push({
          at: over(start, mid, k),
          size: 0.05,
          colour: BLUE,
          show:
            on * 0.7 * ease(0, 0.2, k) * (1 - ease(0.8, 1, k)) * (this.#ready || this.#idle < 60 ? 1 : 0.6),
        });
      }
    if (this.#way >= 0)
      for (let i = 0; i < 34; i++) {
        const k = this.#way / WAY - (i % 17) * 0.022;
        if (k <= 0) continue;
        const wide = 0.75 * k;
        dots.push({
          at: over(start, mid, k).add(
            turned([Math.cos(i * 2.4) * wide * ((i % 5) / 4), Math.sin(i * 2.4) * wide * ((i % 5) / 4), 0]),
          ),
          size: 0.045 + 0.02 * (i % 3),
          colour: i % 3 ? BLUE : [1, 1, 1],
          show: on * 0.8 * (1 - ease(0.85, 1.1, k)),
        });
      }
    // Whoever needs more help sees the way on the ground too.
    if (here && !this.#want && !this.#ready && (this.#hints > 0 || this.#idle > 14))
      for (let i = 0; i < 9; i++) {
        const k = (i + (calm ? 0.5 : (time * 1.1) % 1)) / 9;
        dots.push({
          at: V(mix(her.x, sx, k), 0.12, mix(her.z, sz, k)),
          size: 0.07,
          colour: [1, 0.92, 0.72],
          show: on * ease(0.05, 0.25, k) * (1 - ease(0.85, 1, k)),
        });
      }
    if (cold === 1) this.#made = [{ name: "ice", at: mid, far: S * APART * 1.3, show: on }];
  }
}
const over = (a: T.Vector3, b: T.Vector3, k: number) =>
  a
    .clone()
    .lerp(b, k)
    .add(V(0, Math.sin(k * Math.PI) * 0.3, 0));
/** How a molecule of water is turned whose two hydrogens look there and there. */
export const facing = (one: T.Vector3, two: T.Vector3) => {
  const y = one.clone().add(two).normalize().negate();
  const z = two.clone().sub(one).normalize().cross(y).normalize();
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(z), y, z));
};
/** A snowflake of six arms that grows on the ground from its middle. */
function flake() {
  const u = { grown: { value: 0 } };
  const mesh = new T.Mesh(
    new T.PlaneGeometry(7, 7).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: u,
      vertexShader:
        "varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float grown;varying vec2 q;
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
float flake(vec2 p){float r=length(p),a=atan(p.y,p.x);a=abs(mod(a+.5236,1.0472)-.5236);p=r*vec2(cos(a),sin(a));float d=seg(p,vec2(0.),vec2(1.72,0.));vec2 u=vec2(.5,.866);
 for(int i=0;i<7;i++){float t=.26+float(i)*.215,l=(i==0?.16:i==1?.34:i==2?.26:i==3?.44:i==4?.30:i==5?.20:.10);d=min(d,seg(p,vec2(t,0.),vec2(t,0.)+u*l)+.004);if(i==1||i==3){vec2 k=vec2(t,0.)+u*l*.55;d=min(d,seg(p,k,k+vec2(l*.34,0.))+.006);}}return d;}
void main(){float r=length(q),there=1.-smoothstep(grown*2.1-.25,grown*2.1,r),d=flake(q),w=fwidth(d),f=smoothstep(.016+w,.004,d)*there,h=exp(-d*16.)*.34*there,g=smoothstep(2.,.9,r)*grown*.13;
 vec3 o=vec3(.90,.97,1.)*f*.95+vec3(.42,.86,1.)*h+vec3(.5,.72,.95)*g;gl_FragColor=vec4(o*smoothstep(3.2,2.2,r),clamp(f*.9+g*.8,0.,1.));}`,
    }),
  );
  mesh.renderOrder = 2;
  return {
    mesh,
    set(grown: number) {
      u.grown.value = grown;
      mesh.visible = grown > 0.005;
    },
  };
}
