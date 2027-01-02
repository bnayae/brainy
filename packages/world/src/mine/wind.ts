import * as T from "three";
import type { Way } from "./ways";

/** As many parts of wind as can be seen at once: twelve, and twice as many over a bigger fire. */
const MOST = 24;
const STEPS = 58;
/** What is known of each point of a part: where it is, how warm, and how far along its way. */
const EACH = 5;
/** How far the parts are from each other, in metres. */
const WIDE = 0.46;

const vertex = /* glsl */ `attribute vec3 was,ahead,behind;attribute vec4 is;uniform float wide;varying vec4 k;varying vec3 P;varying float side;varying float face;
void main(){P=position;side=is.y;k=vec4(is.x,is.z,is.w,0.);
 vec3 V=cameraPosition-P,t=normalize(ahead-behind+1e-5);float far=length(V);
 vec3 s=normalize(cross(t,V/far));
 face=length(cross(t,V/far));
 P+=s*is.y*wide*(.82+.18*sin(is.x*9.+is.z*2.4))*(1.+far*.045);
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`;
/** k: how far along its way, which one, how warm. */
const fragment = /* glsl */ `precision highp float;varying vec4 k;varying vec3 P;varying float side,face;uniform float time,much,ghost,speed;uniform float counts,each;uniform vec4 fed;uniform vec3 cool,hot,who[4];
float h1(float x){return fract(sin(x*91.7+2.3)*437.58);}
// One fine streak: it has its own length, it thins out to both ends, and it runs with the wind.
float streak(float at,float off,float thin,float seed){
 float h=h1(k.y*1.7+seed),run=fract(at*(1.3+1.7*h)-time*speed*(.20+.16*h)+h1(k.y+seed*3.1));
 float whole=.34+.50*h1(k.y*2.9+seed),on=smoothstep(0.,whole*.55,run)*(1.-smoothstep(whole*.50,whole,run))*1.15;
 float d=(side-off-.20*sin(at*(13.+9.*h)-time*1.1+k.y*2.+seed))/thin/(.35+.65*on);
 return on*exp(-d*d);}
void main(){float r=abs(side),edge=1.-smoothstep(.62,1.,r);
 // A quiet thread all along, so that one can count it, and three streaks that come and go in it.
 float m=(side-.20*sin(k.x*15.-time*.9+k.y*2.))/.17,core=exp(-m*m);
 float a=edge*(.055*exp(-r*r*3.)+.25*core+.85*streak(k.x,0.,.15,1.)+.50*streak(k.x,.40,.085,2.)+.42*streak(k.x,-.42,.07,3.));
 // While it is shared out one sees the whole thread of each part that somebody already has. It comes softly, and once the lantern
 // burns it is only a breath, so that one sees who woke up and not the wind.
 float given=step(0.,counts)*step(k.y+.5,counts),had=given*fed[int(clamp(floor((k.y+.01)/max(each,1.)),0.,3.))];
 a+=edge*core*.34*given;
 a*=smoothstep(0.,.16,k.x)*smoothstep(1.,.80,k.x)*much*mix(.5,1.,face);
 float lit=counts<0.?1.:mix(.40,mix(1.12,.26,smoothstep(.45,1.,had)),given);
 vec3 c=mix(cool,hot,smoothstep(0.,1.,k.z));
 c=mix(c,c*.55+.55,smoothstep(.35,1.1,a)*(1.-.55*given));
 float far=length(cameraPosition-P);
 // What blows right by the one who looks is only a breath.
 a*=ghost*exp(-max(far-7.,0.)*.03)*smoothstep(.5,3.2,far)*lit;
 // It blows past those who dig, and never over their faces.
 for(int i=0;i<4;i++){if(who[i].y<.5)continue;vec2 d=normalize(P.xz-cameraPosition.xz),o=who[i].xz-cameraPosition.xz;float t=dot(o,d);
  float by=length(o-d*t),near=length(P.xz-cameraPosition.xz);if(near<t+.1)a*=mix(1.,smoothstep(mix(.30,.12,given),mix(.62,.26,given),by),smoothstep(who[i].y+.24,who[i].y+.04,P.y)*smoothstep(who[i].y-1.9,who[i].y-1.6,P.y));}
 gl_FragColor=vec4(c*a,a*mix(.35,.62,given));}`;

/** Where along a way its points are: close together where it bends, so that a bend is round, and few where it is straight. */
const known = new WeakMap<object, number[]>();
function bends(curve: T.Curve<T.Vector3>) {
  const had = known.get(curve);
  if (had) return had;
  const many = 240;
  const all = [0];
  const [a, b] = [new T.Vector3(), new T.Vector3()];
  const long = curve.getLength() / many;
  curve.getTangentAt(0, a);
  for (let i = 1; i <= many; i++) {
    curve.getTangentAt(i / many, b);
    all.push((all[i - 1] as number) + long * 0.55 + a.angleTo(b) * 2.1);
    a.copy(b);
  }
  const whole = all[many] as number;
  let k = 0;
  const at = Array.from({ length: STEPS }, (_, j) => {
    const want = (whole * j) / (STEPS - 1);
    while (k < many - 1 && (all[k + 1] as number) < want) k++;
    const [from, to] = [all[k] as number, all[k + 1] as number];
    return Math.min(1, (k + (want - from) / (to - from || 1)) / many);
  });
  known.set(curve, at);
  return at;
}
/** What it carries with it: dust, and now and then a small feather. */
const CARRIES = 54;
const FEATHERS = 9;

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
  readonly #now = new Float32Array(MOST * STEPS * EACH);
  #from = new Float32Array(MOST * STEPS * EACH);
  #to = new Float32Array(MOST * STEPS * EACH);
  #k = 1;
  #parts = 0;
  readonly #much = { value: 0 };
  readonly #speed = { value: 1 };
  /** How many of them shine, while one counts. Less than zero: all. */
  readonly #counts = { value: -1 };
  /** Of them so many go to each of those who dig, and how brightly the lantern of each already burns, from 0 to 1. */
  readonly #each = { value: 1 };
  readonly fed = { value: new T.Vector4() };
  #want = 0;
  /** Those who stand in the wind: where, and how high their heads are while they are there. */
  readonly who = { value: Array.from({ length: 4 }, () => new T.Vector3()) };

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
    this.group.add(this.#carries(time));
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
            each: this.#each,
            fed: this.fed,
            ghost: { value: ghost },
            who: this.who,
            wide: { value: 0.074 },
            cool: { value: new T.Vector3(0.36, 0.66, 1.0) },
            hot: { value: new T.Vector3(1.0, 0.52, 0.2) },
          },
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = 7;
      this.group.add(m);
    }
  }
  /** Dust and small feathers, each in one part of the wind. */
  #carries(time: T.IUniform<number>) {
    const g = new T.BufferGeometry();
    this.#motes = new T.BufferAttribute(new Float32Array(CARRIES * 4), 4).setUsage(T.DynamicDrawUsage);
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(CARRIES * 3), 3));
    g.setAttribute("at", this.#motes);
    g.setAttribute("seed", new T.Float32BufferAttribute(Array.from({ length: CARRIES }, (_, i) => (i * 0.618) % 1), 1)); // biome-ignore format: in a line
    g.setAttribute("kind", new T.Float32BufferAttribute(Array.from({ length: CARRIES }, (_, i) => (i < FEATHERS ? 1 : 0)), 1)); // biome-ignore format: in a line
    const m = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { time, much: this.#much, high: this.high, who: this.who },
        vertexShader: `attribute vec4 at;attribute float seed,kind;uniform float time,much,high;uniform vec3 who[4];varying float A,K,S,W;
void main(){vec4 v=viewMatrix*vec4(at.xyz,1.);gl_Position=projectionMatrix*v;K=kind;S=time*(1.1+seed)+seed*40.;W=at.w;
 float far=-v.z;A=much*smoothstep(.7,2.2,far)*(.55+.45*sin(S*1.7))*step(-50.,at.y);if(kind>.5)A=much*smoothstep(1.2,2.6,far)*step(-50.,at.y);
 // Never before somebody's face.
 for(int i=0;i<4;i++)if(who[i].y>.5){vec2 o=who[i].xz-cameraPosition.xz,d=at.xz-cameraPosition.xz;float l=length(d);d/=l;float t=dot(o,d);
  A*=mix(1.,smoothstep(.34,.62,length(o-d*t)),step(l,t+.3));}
 gl_PointSize=max(1.5,projectionMatrix[1][1]*high*.5*mix(.011+.014*seed,.085+.035*seed,kind)/max(far,.1));}`,
        fragmentShader: `precision mediump float;varying float A,K,S,W;
void main(){vec2 q=gl_PointCoord*2.-1.;vec3 warm=mix(vec3(.80,.90,1.),vec3(1.,.78,.50),W);
 if(K<.5){gl_FragColor=vec4(warm,A*.75*smoothstep(1.,.25,length(q)));return;}
 // A small down feather that turns as it goes: a bent quill, with its vane thinner towards the tip.
 float a=S*.9;q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;q.x=(q.x+.22*(q.y*q.y-.3))/(.45+.55*abs(cos(S*.7)));
 float t=q.y*.5+.5,w=.42*sin(3.1416*min(1.,.12+t*.9))*(1.-.35*t)*(1.+.13*sin(q.y*26.));
 float e=abs(q.x)/max(w,.02);if(e>1.||abs(q.y)>.92)discard;
 vec3 c=mix(vec3(.97,.90,.78),vec3(.99,.80,.36),smoothstep(.2,.9,t))*mix(.80,1.,step(0.,q.x));
 c=mix(c,vec3(.23,.12,.13),max(smoothstep(.10,.03,abs(q.x))*.55,smoothstep(.74,.92,e)));
 gl_FragColor=vec4(mix(c,c*warm,.5),A*.95);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 8;
    return m;
  }
  #motes!: T.BufferAttribute;
  /** How many points the picture is high. */
  readonly high = { value: 800 };
  #age = 0;
  #drift(dt: number) {
    this.#age += dt * this.#speed.value;
    const now = this.#now;
    for (let i = 0; i < CARRIES; i++) {
      const part = this.#parts ? (i * 5) % this.#parts : 0;
      const own = (i * 0.618) % 1;
      const t = (own * 7.3 + this.#age * (0.055 + 0.045 * own)) % 1;
      const j = Math.min(STEPS - 2, Math.floor(t * (STEPS - 1)));
      const k = t * (STEPS - 1) - j;
      const a = (part * STEPS + j) * EACH;
      const at = (c: number) => (now[a + c] as number) * (1 - k) + (now[a + EACH + c] as number) * k;
      const s = this.#age * (0.7 + own) + i;
      const gone = !this.#parts || t < 0.03 || t > 0.95;
      this.#motes.setXYZW(
        i,
        at(0) + 0.07 * Math.sin(s * 1.3),
        gone ? -99 : at(1) + 0.08 * Math.sin(s),
        at(2) + 0.07 * Math.cos(s * 1.1),
        at(3),
      );
    }
    this.#motes.needsUpdate = true;
  }
  /** Each part's own place in the stream, so that they never lie on each other. */
  #offset(i: number, t: number, wide: number, out: T.Vector3) {
    const a = i * 2.39996;
    const r = wide * (0.35 + 0.65 * Math.sqrt(((i % 12) + 0.5) / 12));
    const high = ((((i % 12) * 5) % 12) / 11 - 0.5) * 2;
    const wave = 0.07 * Math.sin(t * 17 + i * 1.9);
    return out.set(Math.cos(a) * r + wave, high * wide * 1.15 + wave * 0.6, Math.sin(a) * r);
  }
  #lay(ways: readonly { way: Way; parts: number }[]) {
    const out = new Float32Array(MOST * STEPS * EACH);
    const [p, o] = [new T.Vector3(), new T.Vector3()];
    let i = 0;
    for (const { way, parts } of ways) {
      const all = bends(way.curve);
      for (let n = 0; n < parts && i < MOST; n++, i++)
        for (let j = 0; j < STEPS; j++) {
          const t = all[j] as number;
          way.curve.getPointAt(t, p).add(this.#offset(i, t, way.wide ?? WIDE, o));
          const warm = way.warm === null ? 0 : Math.min(1, Math.max(0, (t - way.warm) / 0.07));
          // One that ends at somebody is seen up to there, and only what goes on into a shaft fades before its end.
          out.set([p.x, p.y, p.z, warm, way.ends ? t * 0.87 : t], (i * STEPS + j) * EACH);
        }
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
  count(n: number | null, each = 1) {
    this.#counts.value = n ?? -1;
    this.#each.value = each;
  }
  get blows() {
    return this.#want > 0;
  }
  #write() {
    this.#g.setDrawRange(0, this.#parts * (STEPS - 1) * 6);
    const now = this.#now;
    for (let i = 0; i < MOST; i++)
      for (let j = 0; j < STEPS; j++) {
        const at = (i * STEPS + j) * EACH;
        const a = (i * STEPS + Math.min(STEPS - 1, j + 1)) * EACH;
        const b = (i * STEPS + Math.max(0, j - 1)) * EACH;
        const shown = i < this.#parts;
        for (let side = 0; side < 2; side++) {
          const v = (i * STEPS + j) * 2 + side;
          this.#at.setXYZ(v, now[at] as number, shown ? (now[at + 1] as number) : -99, now[at + 2] as number);
          this.#ahead.setXYZ(v, now[a] as number, now[a + 1] as number, now[a + 2] as number);
          this.#behind.setXYZ(v, now[b] as number, now[b + 1] as number, now[b + 2] as number);
          this.#is.setXYZW(v, now[at + 4] as number, side * 2 - 1, i, now[at + 3] as number);
        }
      }
    for (const a of [this.#at, this.#ahead, this.#behind, this.#is]) a.needsUpdate = true;
  }
  step(dt: number, calm: boolean) {
    this.#much.value += (this.#want - this.#much.value) * (calm ? 1 : 1 - Math.exp(-dt * 1.6));
    this.group.visible = this.#much.value > 0.01;
    if (this.group.visible) this.#drift(calm ? 0 : dt);
    if (this.#k >= 1) return;
    this.#k = calm ? 1 : Math.min(1, this.#k + dt / 2.2);
    for (let n = 0; n < this.#now.length; n += EACH) {
      // It turns from where it comes from, and the rest follows.
      const t = ((n / EACH) % STEPS) / STEPS;
      const k = Math.min(1, Math.max(0, this.#k * 1.9 - t * 0.9));
      const e = k * k * (3 - 2 * k);
      for (let c = 0; c < EACH; c++) {
        const [a, b] = [this.#from[n + c] as number, this.#to[n + c] as number];
        this.#now[n + c] = a + (b - a) * e;
      }
    }
    this.#write();
  }
  dispose() {
    this.#g.dispose();
    for (const m of this.group.children as T.Mesh[]) {
      m.geometry.dispose();
      (m.material as T.Material).dispose();
    }
  }
}
