import * as T from "three";
import type { Way } from "./ways";

/** As many parts of wind as can be seen at once: twelve, and twice as many over a bigger fire. */
const MOST = 24;
const STEPS = 76;
/** How far the parts are from each other, in metres. */
const WIDE = 0.46;

const vertex = /* glsl */ `attribute vec3 was,ahead,behind;attribute vec4 is;uniform float wide;varying vec4 k;varying vec3 P;varying float side;varying float face;
void main(){P=position;side=is.y;k=vec4(is.x,is.z,is.w,0.);
 vec3 V=cameraPosition-P,t=normalize(ahead-behind+1e-5);float far=length(V);
 vec3 s=normalize(cross(t,V/far));
 face=length(cross(t,V/far));
 P+=s*is.y*wide*(.55+.45*sin(is.x*9.+is.z*2.4))*(1.+far*.045);
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`;
/** k: how far along its way, which one, how warm. */
const fragment = /* glsl */ `precision highp float;varying vec4 k;varying vec3 P;varying float side,face;uniform float time,much,ghost,speed;uniform float counts;uniform vec3 cool,hot,who[2];
void main(){float r=abs(side);
 float soft=exp(-r*r*3.2)*(1.-smoothstep(.55,1.,r));
 // Long breaths run along it, each part in its own time, so one sees which way it goes.
 float run=fract(k.x*3.1-time*.30*speed+k.y*.371);
 float pulse=smoothstep(0.,.62,run)*smoothstep(1.,.84,run);
 // Fine threads inside it bend and cross, as smoke does.
 float t1=exp(-pow((side+.42*sin(k.x*31.-time*1.7+k.y*3.))*4.2,2.)),t2=exp(-pow((side+.36*sin(k.x*23.-time*1.3+k.y*5.+2.))*5.,2.));
 float a=soft*(.10+.42*pulse)+(t1*.34+t2*.26)*(.22+.78*pulse)*(1.-r*r);
 a*=smoothstep(0.,.10,k.x)*smoothstep(1.,.90,k.x)*much*mix(.55,1.,face);
 float lit=counts<0.?1.:mix(.16,1.5,step(k.y+.5,counts));
 vec3 c=mix(cool,hot,smoothstep(0.,1.,k.z));
 c+=vec3(.22)*pulse*t1;
 float far=length(cameraPosition-P);
 // What blows right by the one who looks is only a breath.
 a*=ghost*exp(-max(far-7.,0.)*.03)*smoothstep(.5,3.2,far)*lit;
 // It blows past those who dig, and never over their faces.
 for(int i=0;i<2;i++){if(who[i].y<.5)continue;vec2 d=normalize(P.xz-cameraPosition.xz),o=who[i].xz-cameraPosition.xz;float t=dot(o,d);
  float by=length(o-d*t),near=length(P.xz-cameraPosition.xz);if(near<t+.1)a*=mix(1.,smoothstep(.30,.62,by),smoothstep(2.3,2.0,P.y));}
 gl_FragColor=vec4(c*a,a*.35);}`;

/**
 * The wind, in parts that one can count. Each part is a long soft ribbon along its way: blue while it is cold, and orange
 * once a fire warmed it. What is behind the stone is still seen, faintly.
 */
export class Wind {
  readonly group = new T.Group();
  readonly #g = new T.BufferGeometry();
  readonly #at: T.BufferAttribute;
  readonly #ahead: T.BufferAttribute;
  readonly #behind: T.BufferAttribute;
  readonly #is: T.BufferAttribute;
  /** The line of each part: where it is now, and where it was and will be while it turns. */
  readonly #now = new Float32Array(MOST * STEPS * 4);
  #from = new Float32Array(MOST * STEPS * 4);
  #to = new Float32Array(MOST * STEPS * 4);
  #k = 1;
  #parts = 0;
  readonly #much = { value: 0 };
  readonly #speed = { value: 1 };
  /** How many of them shine, while one counts. Less than zero: all. */
  readonly #counts = { value: -1 };
  #want = 0;
  /** Those who stand in the wind: where, and 1 while they are there. */
  readonly who = { value: [new T.Vector3(), new T.Vector3()] };

  constructor(time: T.IUniform<number>) {
    const n = MOST * STEPS * 2;
    const attribute = (size: number) =>
      new T.BufferAttribute(new Float32Array(n * size), size).setUsage(T.DynamicDrawUsage);
    this.#at = attribute(3);
    this.#ahead = attribute(3);
    this.#behind = attribute(3);
    this.#is = attribute(4);
    const index: number[] = [];
    for (let i = 0; i < MOST; i++)
      for (let j = 0; j < STEPS - 1; j++) {
        const a = (i * STEPS + j) * 2;
        index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
      }
    this.#g.setAttribute("position", this.#at);
    this.#g.setAttribute("ahead", this.#ahead);
    this.#g.setAttribute("behind", this.#behind);
    this.#g.setAttribute("is", this.#is);
    this.#g.setIndex(index);
    for (const ghost of [1, 0.13]) {
      const m = new T.Mesh(
        this.#g,
        new T.ShaderMaterial({
          vertexShader: vertex.replace("attribute vec3 was,", "attribute vec3 "),
          fragmentShader: fragment,
          transparent: true,
          depthWrite: false,
          depthFunc: ghost === 1 ? T.LessEqualDepth : T.GreaterDepth,
          side: T.DoubleSide,
          blending: T.CustomBlending,
          blendSrc: T.OneFactor,
          blendDst: T.OneMinusSrcAlphaFactor,
          uniforms: {
            time,
            much: this.#much,
            speed: this.#speed,
            counts: this.#counts,
            ghost: { value: ghost },
            who: this.who,
            wide: { value: 0.105 },
            cool: { value: new T.Vector3(0.22, 0.58, 1.0) },
            hot: { value: new T.Vector3(1.0, 0.47, 0.13) },
          },
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 7;
      this.group.add(m);
    }
  }
  /** Each part's own place in the stream, so that they never lie on each other. */
  #offset(i: number, t: number, out: T.Vector3) {
    const a = i * 2.39996;
    const r = WIDE * (0.35 + 0.65 * Math.sqrt(((i % 12) + 0.5) / 12));
    const high = ((((i % 12) * 5) % 12) / 11 - 0.5) * 2;
    const wave = 0.07 * Math.sin(t * 17 + i * 1.9);
    return out.set(Math.cos(a) * r + wave, high * WIDE * 1.15 + wave * 0.6, Math.sin(a) * r);
  }
  #lay(ways: readonly { way: Way; parts: number }[]) {
    const out = new Float32Array(MOST * STEPS * 4);
    const [p, o] = [new T.Vector3(), new T.Vector3()];
    let i = 0;
    for (const { way, parts } of ways)
      for (let n = 0; n < parts && i < MOST; n++, i++)
        for (let j = 0; j < STEPS; j++) {
          const t = j / (STEPS - 1);
          way.curve.getPointAt(t, p).add(this.#offset(i, t, o));
          const warm = way.warm === null ? 0 : Math.min(1, Math.max(0, (t - way.warm) / 0.07));
          out.set([p.x, p.y, p.z, warm], (i * STEPS + j) * 4);
        }
    this.#parts = i;
    return out;
  }
  /** From now on it goes these ways. `soon`: one sees how it turns. */
  set(ways: readonly { way: Way; parts: number }[], soon = true, speed = 1) {
    const had = this.#parts;
    this.#want = ways.some((w) => w.parts > 0) ? 1 : 0;
    this.#speed.value = speed;
    if (!this.#want) return;
    const to = this.#lay(ways);
    // What wasn't there before doesn't come from somewhere else.
    if (!soon || this.#much.value < 0.02 || had !== this.#parts) {
      this.#now.set(to);
      this.#k = 1;
      if (soon && had !== this.#parts) this.#much.value = 0;
    } else {
      this.#from = this.#now.slice();
      this.#k = 0;
    }
    this.#to = to;
    this.#write();
    if (!soon) this.#much.value = 1;
  }
  /** Only so many of them shine. Null: all. */
  count(n: number | null) {
    this.#counts.value = n ?? -1;
  }
  get blows() {
    return this.#want > 0;
  }
  #write() {
    const now = this.#now;
    for (let i = 0; i < MOST; i++)
      for (let j = 0; j < STEPS; j++) {
        const at = (i * STEPS + j) * 4;
        const a = (i * STEPS + Math.min(STEPS - 1, j + 1)) * 4;
        const b = (i * STEPS + Math.max(0, j - 1)) * 4;
        const shown = i < this.#parts;
        for (let side = 0; side < 2; side++) {
          const v = (i * STEPS + j) * 2 + side;
          this.#at.setXYZ(v, now[at] as number, shown ? (now[at + 1] as number) : -99, now[at + 2] as number);
          this.#ahead.setXYZ(v, now[a] as number, now[a + 1] as number, now[a + 2] as number);
          this.#behind.setXYZ(v, now[b] as number, now[b + 1] as number, now[b + 2] as number);
          this.#is.setXYZW(v, j / (STEPS - 1), side * 2 - 1, i, now[at + 3] as number);
        }
      }
    for (const a of [this.#at, this.#ahead, this.#behind, this.#is]) a.needsUpdate = true;
  }
  step(dt: number, calm: boolean) {
    this.#much.value += (this.#want - this.#much.value) * (calm ? 1 : 1 - Math.exp(-dt * 1.6));
    this.group.visible = this.#much.value > 0.01;
    if (this.#k >= 1) return;
    this.#k = calm ? 1 : Math.min(1, this.#k + dt / 2.2);
    for (let n = 0; n < this.#now.length; n += 4) {
      // It turns from where it comes from, and the rest follows.
      const t = ((n / 4) % STEPS) / STEPS;
      const k = Math.min(1, Math.max(0, this.#k * 1.9 - t * 0.9));
      const e = k * k * (3 - 2 * k);
      for (let c = 0; c < 4; c++) {
        const [a, b] = [this.#from[n + c] as number, this.#to[n + c] as number];
        this.#now[n + c] = a + (b - a) * e;
      }
    }
    this.#write();
  }
  dispose() {
    this.#g.dispose();
    for (const m of this.group.children) ((m as T.Mesh).material as T.Material).dispose();
  }
}
