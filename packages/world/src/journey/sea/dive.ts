import * as T from "three";
import { build, shapes } from "./shapes";

/**
 * A whale dives, seen from a ship: first its back comes up and bends over, with the knuckles on it. Then its tail rises out
 * of the water, which runs off it, stands for a moment, and goes down almost without a sound.
 */
const LONG = 9;
/** What one sees of it begins here, from its nose (0) to its tail (1), and so long is the line along it. */
const FROM = 0.28;
const LINE = 1.04 - FROM;
const POINTS = 18;
/** The point that `Bend` tells of: what is before it stays under the water. */
const HOLD = 0.46;
/** Seconds: one dive, and how long nothing is there after it. */
const TAKES = 9;
const RESTS = 7;
export const DIVE = TAKES + RESTS;
const DROPS = 420;
const ease = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Softly through what is wanted at these seconds. */
function along(rows: readonly (readonly [second: number, value: number])[], t: number) {
  let v = (rows[0] as readonly [number, number])[1];
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1] as readonly [number, number], rows[i] as readonly [number, number]];
    v += (b[1] - a[1]) * ease(a[0], b[0], t);
  }
  return v;
}
interface Bend {
  /** Where that point of the line is, in parts of the whale: to where it came from, and up from the water. */
  x: number;
  y: number;
  /** How steep it is there, and how much steeper it gets to its end. */
  steep: number;
  more: number;
  /** How far the ends of its tail stay behind: the water on them is heavy. */
  droop: number;
  /** How much water runs off it. */
  runs: number;
}
/** How it is bent at that second of its dive. */
export function bendAt(t: number): Bend {
  return {
    x: along([[0, 0.34], [2.6, 0.02], [4.4, -0.1], [9, -0.16]], t), // biome-ignore format: seconds and values
    y: along([[0, -0.27], [1.7, -0.075], [2.5, -0.07], [4.3, -0.3], [5.4, -0.32], [8.2, -0.86]], t), // biome-ignore format: seconds and values
    steep: along([[0, 0.3], [1.6, 0.52], [2.6, 0.5], [4.4, 1.2], [6, 1.42], [8, 1.5]], t), // biome-ignore format: seconds and values
    more: along([[0, -0.7], [1.6, -1.5], [2.6, -1.35], [4.1, -0.1], [5, 0.34], [6.4, 0.1]], t), // biome-ignore format: seconds and values
    droop: along([[2.4, 0], [3.5, -0.075], [4.5, 0.012], [5.2, -0.01], [6.2, 0.028], [8, 0.02]], t), // biome-ignore format: seconds and values
    runs: along([[2.6, 0], [3.5, 1], [4.4, 0.75], [6.2, 0.12], [7.4, 0]], t), // biome-ignore format: seconds and values
  };
}
/** The line along it: for each point where it is, and how steep. */
function lineOf(b: Bend, to: Float32Array) {
  const first = Math.round(((HOLD - FROM) / LINE) * (POINTS - 1));
  const step = LINE / (POINTS - 1);
  // Most of the bending is where the tail begins to get thin, and before that point it goes on down into the water.
  const steep = (i: number) => {
    const s = ((i - first) * step) / (1.04 - HOLD);
    return b.steep + b.more * (s < 0 ? 0.9 * s : ease(0.1, 0.85, s));
  };
  for (const way of [1, -1]) {
    let [x, y] = [b.x, b.y];
    for (let i = first; i >= 0 && i < POINTS; i += way) {
      const a = steep(i);
      if (i !== first) {
        x += Math.cos(a) * step * way;
        y += Math.sin(a) * step * way;
      }
      to.set([x, y, a], i * 3);
    }
  }
}

/** How high it is out of the water, in parts of its length: where one begins to see it, at its tail, and the most. */
export function highAt(b: Bend): { first: number; tail: number; top: number } {
  const line = new Float32Array(POINTS * 3);
  lineOf(b, line);
  const up = Array.from({ length: POINTS }, (_, i) => line[i * 3 + 1] as number);
  return { first: up[0] as number, tail: up[POINTS - 1] as number, top: Math.max(...up) };
}

const vertexShader = `uniform vec3 line[${POINTS}];uniform float droop,thick;attribute float painted;varying vec3 n,w,o;varying vec2 u;varying float skin;
void main(){vec3 p=position;o=p;u=uv;skin=painted;
 float s=clamp((p.x-${FROM})/${LINE.toFixed(3)},0.,1.)*${(POINTS - 1).toFixed(1)},i=min(floor(s),${(POINTS - 2).toFixed(1)});
 vec3 l=mix(line[int(i)],line[int(i)+1],s-i);vec2 on=vec2(cos(l.z),sin(l.z)),up=vec2(-on.y,on.x);
 // The ends of its tail stay behind when it goes up, and bend over.
 float far=abs(p.z)/.17*smoothstep(.86,.95,p.x),d=droop*far*far;
 vec2 q=l.xy+on*max(0.,p.x-${(FROM + LINE).toFixed(3)})+up*(p.y+d);
 vec3 m=normal;m.z-=sign(p.z)*2.*droop*far/.17*m.y*.8;
 n=normalize(mat3(modelMatrix)*normalize(vec3(on*m.x+up*m.y,m.z)));
 vec4 a=modelMatrix*vec4(q,p.z,1.);a.xyz+=n*thick;w=vec3(q,p.z);gl_Position=projectionMatrix*viewMatrix*a;}`;
// What is under the water isn't drawn. It is wet: the light of the sky lies on it in long strokes.
const fragmentShader = `uniform sampler2D map;uniform vec3 sun;uniform float wet,time;varying vec3 n,w,o;varying vec2 u;varying float skin;
float luck(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(luck(i),luck(i+vec2(1,0)),f.x),mix(luck(i+vec2(0,1)),luck(i+vec2(1,1)),f.x),f.y);}
void main(){if(w.y<.004*sin(w.z*60.+w.x*40.+time*3.)||o.x<${(FROM + 0.01).toFixed(3)})discard;
 vec3 N=normalize(n);float d=dot(N,sun),k=smoothstep(-.2,.45,d+.25*(soft(o.xz*vec2(40.,55.))-.5));
 vec3 c;
 if(skin>.5)c=texture2D(map,u).rgb;
 else{
  // Its tail: dark to the edge behind, and with the light spots and scars that each whale has as its own.
  float s=soft(o.xz*vec2(70.,60.))*.6+soft(o.xz*vec2(150.,130.))*.4;
  c=mix(vec3(.075,.105,.13),vec3(.19,.24,.275),smoothstep(.3,.75,s));
  vec2 q=o.xz+.012*(vec2(soft(o.xz*130.),soft(o.zx*130.+3.))-.5);
  c=mix(c,vec3(.48,.53,.54),smoothstep(.66,.8,soft(mat2(.8,.6,-.6,.8)*q*88.+7.)*.72+soft(mat2(.6,-.8,.8,.6)*q*210.)*.28)*.75);
  c=mix(c,vec3(.42,.47,.49),smoothstep(.9,.97,soft(vec2(o.x*340.+o.z*90.,o.z*26.)))*.7);
  c*=mix(1.,.55,smoothstep(.72,1.,u.x));
 }
 vec3 a=c*mix(vec3(.55,.62,.82),vec3(1.16,1.1,1.),k);
 // Water runs down over it.
 float runs=smoothstep(.62,.86,soft(vec2(w.z*95.+o.y*80.,w.y*13.+time*2.6)))*wet;
 a=mix(a,vec3(.72,.85,.94),runs*.5);
 a+=vec3(.55,.75,.9)*.16*max(0.,N.y)+vec3(1.,.97,.9)*.13*smoothstep(.55,.9,d)*(.3+wet);
 a=mix(a,vec3(.2,.38,.52),.55*smoothstep(.05,.0,w.y));
 gl_FragColor=vec4(a,1.);
 #include <colorspace_fragment>
}`;
const inkFragment = `uniform float time;varying vec3 w,o;void main(){if(w.y<0.||o.x<${(FROM + 0.01).toFixed(3)})discard;gl_FragColor=vec4(.011,.016,.026,1.);
 #include <colorspace_fragment>
}`;
const foamVertex =
  "varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
// Foam where it goes through the water: it comes up, spreads in broken rings, and melts away.
const foamFragment = `uniform float time,much,wide;varying vec2 v;
float luck(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(luck(i),luck(i+vec2(1,0)),f.x),mix(luck(i+vec2(0,1)),luck(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(v*vec2(1.,1.15)),s=soft(vec2(v.x*9.,v.y*3.5)+vec2(time*.5,-time*.35))*.6+soft(vec2(v.x*22.,v.y*7.)-vec2(time*.8,0.))*.4;
 float ring=smoothstep(wide+.16,wide,r+.22*(s-.5))*smoothstep(wide-.42,wide-.1,r+.2*(s-.5)),mid=smoothstep(wide,.0,r)*.75;
 float a=much*max(ring,mid*smoothstep(.5,.62,s))*smoothstep(.36,.52,s+.22*ring)*smoothstep(1.,.8,r);
 if(a<.01)discard;gl_FragColor=vec4(mix(vec3(.62,.8,.9),vec3(1.),smoothstep(.45,.65,s)),a*.95);
 #include <colorspace_fragment>
}`;
// What falls: threads of water that get longer and thinner as they fall, and between them a veil, so fine that one sees
// no drop in it. `size`: how wide, and how much of it is left. Below no size at all it is a piece of the veil.
const dropVertex = `attribute vec3 at,speed;attribute vec2 size;varying vec2 v;varying float k,veil;
void main(){v=position.xy*2.;k=size.y;veil=step(size.x,0.);float w=abs(size.x);vec4 p=modelViewMatrix*vec4(at,1.);vec2 s=(modelViewMatrix*vec4(speed,0.)).xy;float l=length(s);vec2 on=l>.01?s/l:vec2(0.,1.),by=vec2(on.y,-on.x);
 vec2 far=mix(vec2(w,w*(2.5+min(16.,l*5.5))),vec2(w*(1.+1.3*(1.-k)),w*(1.5+min(1.6,l*.5))),veil);
 p.xy+=on*position.y*far.y+by*position.x*far.x;gl_Position=projectionMatrix*p;}`;
const dropFragment = `varying vec2 v;varying float k,veil;void main(){float r=length(v);if(r>1.||k<=0.)discard;
 // The head of a thread is before, and its end melts away.
 float thread=smoothstep(1.,.2,abs(v.x))*smoothstep(-1.,.55,v.y)*smoothstep(1.,.8,v.y)*min(1.,k*2.2)*.72,mist=(1.-r)*(1.-r)*k*.2;
 gl_FragColor=vec4(mix(vec3(.9,.97,1.),vec3(.78,.9,.97),veil),mix(thread,mist,veil));
 #include <colorspace_fragment>
}`;

/** The dive, in metres, with the water at the height of its group. It looks away from us: x is to where the whale came from. */
export class Dive {
  readonly group = new T.Group();
  readonly #line = new Float32Array(POINTS * 3);
  readonly #u;
  readonly #foams: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>[] = [];
  readonly #drops = Array.from({ length: DROPS }, () => ({
    at: new T.Vector3(),
    v: new T.Vector3(),
    size: 0,
    left: 0,
  }));
  readonly #cloud: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
  readonly #whale = new T.Group();
  readonly #own: { dispose(): void }[] = [];
  #next = 0;
  /** The middle of where it goes through the water, and how far its two sides are from each other. */
  #mid = 0;
  #span = 0;
  #owed = 0;
  #burst = 0;
  #was = 0;
  #before = new Map<number, T.Vector3>();

  constructor(map: T.Texture, sun: T.Vector3) {
    map.colorSpace = T.SRGBColorSpace;
    const line = { value: this.#line };
    this.#u = {
      line,
      droop: { value: 0 },
      map: { value: map },
      sun: { value: sun },
      wet: { value: 0 },
      time: { value: 0 },
    };
    const body = build(shapes["grey-whale"]);
    // Nobody sees its front half.
    const [at, faces] = [body.getAttribute("position"), body.getIndex() as T.BufferAttribute];
    const seen: number[] = [];
    for (let i = 0; i < faces.count; i += 3) {
      const all = [0, 1, 2].map((k) => faces.getX(i + k));
      if (all.some((q) => at.getX(q) >= FROM)) seen.push(...all);
    }
    body.setIndex(seen);
    const ink = new T.ShaderMaterial({
      uniforms: { ...this.#u, thick: { value: 0.022 } },
      vertexShader,
      fragmentShader: inkFragment,
      side: T.BackSide,
    });
    const skin = new T.ShaderMaterial({
      uniforms: { ...this.#u, thick: { value: 0 } },
      vertexShader,
      fragmentShader,
      side: T.DoubleSide,
    });
    for (const m of [skin, ink]) {
      const mesh = new T.Mesh(body, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = -7;
      this.#whale.add(mesh);
    }
    this.#whale.scale.setScalar(LONG);
    // One sees it from behind and a little from its side.
    this.#whale.rotation.y = Math.PI / 2 - 0.52;
    this.group.add(this.#whale);
    const flat = new T.PlaneGeometry(1, 1);
    for (const [order, z] of [
      [-7.5, -0.6],
      [-6.5, 2.2],
    ] as const) {
      const m = new T.Mesh(
        flat,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          depthTest: false,
          uniforms: { time: this.#u.time, much: { value: 0 }, wide: { value: 0.3 } },
          vertexShader: foamVertex,
          fragmentShader: foamFragment,
        }),
      );
      m.renderOrder = order;
      m.position.z = z;
      this.#foams.push(m);
      this.#own.push(m.material);
      this.group.add(m);
    }
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", flat.getAttribute("position"));
    g.setIndex(flat.getIndex());
    for (const [name, n] of [
      ["at", 3],
      ["speed", 3],
      ["size", 2],
    ] as const) {
      // biome-ignore format: pairs
      const a = new T.InstancedBufferAttribute(new Float32Array(DROPS * n), n);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(name, a);
    }
    this.#cloud = new T.Mesh(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: dropVertex,
        fragmentShader: dropFragment,
      }),
    );
    this.#cloud.frustumCulled = false;
    this.#cloud.renderOrder = -6;
    this.group.add(this.#cloud);
    this.#own.push(body, ink, skin, flat, g, this.#cloud.material);
  }
  /** Where a point of it is now, in the room of its group: how far along it, how far to its side, and up. */
  #point(s: number, side: number, up: number): T.Vector3 {
    const q = Math.min(1, Math.max(0, (s - FROM) / LINE)) * (POINTS - 1);
    const i = Math.min(POINTS - 2, Math.floor(q));
    const [x, y, a] = [0, 1, 2].map((k) => {
      const [p, n] = [this.#line[i * 3 + k] as number, this.#line[i * 3 + 3 + k] as number];
      return p + (n - p) * (q - i);
    }) as [number, number, number];
    const far = Math.abs(side) / 0.17;
    const high = up + this.#u.droop.value * far * far;
    return new T.Vector3(x - Math.sin(a) * high, y + Math.cos(a) * high, side)
      .multiplyScalar(LONG)
      .applyEuler(this.#whale.rotation);
  }
  #throws(at: T.Vector3, v: T.Vector3, size: number) {
    const d = this.#drops[this.#next];
    this.#next = (this.#next + 1) % DROPS;
    if (!d) return;
    d.at.copy(at);
    d.v.copy(v);
    d.size = size;
    d.left = 1;
  }
  /** `time`: of the place. It counts its own dives by it. */
  step(dt: number, time: number, calm: boolean) {
    const u = this.#u;
    const t = calm ? 5 : time % DIVE;
    u.time.value = calm ? 0 : time;
    this.#whale.visible = t < TAKES;
    const b = bendAt(t);
    lineOf(b, this.#line);
    u.droop.value = b.droop;
    u.wet.value = along([[0, 0.9], [3.4, 1], [6.4, 0.45]], t); // biome-ignore format: seconds and values
    // Where it goes through the water.
    let [from, to] = [b.x, b.x];
    let out = false;
    for (let i = 1; i < POINTS; i++) {
      const [x, up] = [this.#line[i * 3] as number, (this.#line[i * 3 + 1] as number) > 0];
      if (up === out) continue;
      if (up) from = x;
      to = x;
      out = up;
    }
    if (from === b.x) from = to;
    // It follows softly, since one end of it comes out of the water all at once.
    const soft = calm || t < dt * 2 ? 1 : 1 - Math.exp(-dt * 5);
    this.#mid += ((from + to) / 2 - this.#mid) * soft;
    this.#span += (Math.abs(to - from) - this.#span) * soft;
    const hole = new T.Vector3(this.#mid, 0, 0).multiplyScalar(LONG).applyEuler(this.#whale.rotation);
    const span = this.#span * LONG * Math.cos(this.#whale.rotation.y);
    const much = along([[0.5, 0], [1.3, 0.9], [4, 1], [6.5, 0.9], [8, 0.95], [12.5, 0]], t); // biome-ignore format: seconds and values
    const wide = along([[0.5, 0.25], [3, 0.5], [7.6, 0.46], [13, 0.86]], t); // biome-ignore format: seconds and values
    this.#foams.forEach((m, i) => {
      m.material.uniforms.much = { value: much * (i ? 0.95 : 0.7) };
      m.material.uniforms.wide = { value: wide };
      m.position.x = hole.x;
      // Seen from so far it is flat, and what lies behind is a little higher.
      m.position.y = i ? -0.06 : 0.1;
      m.scale.set(6.6 - i * 0.6 + span * 1.5, 0.62 - i * 0.12, 1);
      m.visible = much > 0.01;
    });
    if (!calm) this.#rains(dt, t, b, hole, span);
  }
  #rains(dt: number, t: number, b: Bend, hole: T.Vector3, span: number) {
    const luck = (a: number, c: number) => a + Math.random() * (c - a);
    // The water that it brought up runs off the edge behind, and falls as it was thrown.
    this.#owed += dt * b.runs * 210;
    for (; this.#owed >= 1; this.#owed--) {
      const side = (Math.random() < 0.5 ? -1 : 1) * 0.168 * Math.random() ** 0.7;
      const s = 0.985 + 0.03 * (Math.abs(side) / 0.168) - (Math.random() < 0.25 ? luck(0.05, 0.2) : 0);
      const at = this.#point(s, side, 0);
      if (at.y < 0.05) continue;
      const key = Math.round(side * 60);
      const was = this.#before.get(key);
      const v = was && dt ? at.clone().sub(was).divideScalar(Math.max(dt, this.#was)) : new T.Vector3();
      v.clampLength(0, 2.6).multiplyScalar(0.55);
      this.#throws(
        at,
        v.add(new T.Vector3(luck(-0.25, 0.25), luck(-0.3, 0.1), luck(-0.2, 0.2))),
        Math.random() < 0.3 ? -luck(0.16, 0.34) : luck(0.011, 0.024),
      );
    }
    for (const k of [-10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10]) this.#before.set(k, this.#point(1, k / 60, 0));
    // It splashes where it comes up, and a little where it goes down.
    const bursts = along([[0.9, 0], [1.3, 1], [2.1, 0.2], [3, 0.7], [4, 0.1], [7, 0.1], [7.8, 0.7], [8.4, 0]], t); // biome-ignore format: seconds and values
    this.#burst += bursts * dt * 75;
    for (; this.#burst >= 1; this.#burst--) {
      const at = hole.clone().add(new T.Vector3(luck(-1.1, 1.1) * (1 + span * 0.3), 0, luck(-0.5, 0.9)));
      this.#throws(
        at,
        new T.Vector3((at.x - hole.x) * luck(0.4, 1.2), luck(1.2, 3.2), 0),
        Math.random() < 0.45 ? -luck(0.2, 0.45) : luck(0.012, 0.026),
      );
    }
    this.#was = dt;
    const [at, speed, size] = ["at", "speed", "size"].map(
      (n) => this.#cloud.geometry.getAttribute(n) as T.InstancedBufferAttribute,
    ) as [T.InstancedBufferAttribute, T.InstancedBufferAttribute, T.InstancedBufferAttribute];
    this.#drops.forEach((d, i) => {
      if (d.left > 0) {
        // The air holds the veil back, and it thins out. A thread falls freely.
        const veil = d.size < 0;
        d.v.y -= (veil ? 4.2 : 7.5) * dt;
        if (veil) d.v.multiplyScalar(Math.exp(-dt * 1.4));
        d.left -= dt * (veil ? 1.15 : 0.55);
        d.at.addScaledVector(d.v, dt);
        if (d.at.y < -0.05) d.left = 0;
      }
      at.setXYZ(i, d.at.x, d.at.y, d.at.z);
      speed.setXYZ(i, d.v.x, d.v.y, d.v.z);
      size.setXY(i, d.size, d.left);
    });
    for (const a of [at, speed, size]) a.needsUpdate = true;
  }
  dispose() {
    this.group.removeFromParent();
    for (const o of this.#own) o.dispose();
  }
}
