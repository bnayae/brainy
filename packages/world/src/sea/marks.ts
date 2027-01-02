import * as T from "three";
import { DRY } from "./boat";
import { type Air, NOISE } from "./paint";
import { swell } from "./water";

/** So far over the water what is drawn on it lies, in metres. */
const OVER = 0.1;
const over = {
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
} as const;
/** It lies on the waves, and a wave in front of it doesn't cut it. */
const ON = "vec4 on(vec3 p){vec4 c=projectionMatrix*viewMatrix*vec4(p,1.);c.z-=.0011*c.w;return c;}";

/** And nothing of it is inside the boat. `boat` is what the water knows of it (water.ts). */
const OUT = `uniform vec4 boat;${DRY}bool inside(vec2 u){vec2 b=u-boat.xy;float c=cos(boat.z),s=sin(boat.z);return dry(vec2(b.x*c-b.y*s,b.x*s+b.y*c));}`;

/** The wind, as one sees it: long thin lines with a head, which go where it goes. */
export class Breeze {
  readonly mesh: T.Mesh;
  /** Where it goes to, in the world, and how far it has gone. */
  readonly way = { value: new T.Vector2(0, 1) };
  readonly #gone = { value: new T.Vector2() };
  readonly #at = { value: new T.Vector3() };
  /** Right at the boat it is drawn by something else (flow.ts): so far to both sides, and so far along. */
  readonly leaves = { value: new T.Vector2() };

  constructor(count = 30) {
    const [parts, g] = [14, new T.InstancedBufferGeometry()];
    const at = new Float32Array((parts + 1) * 2 * 3);
    const index: number[] = [];
    for (let i = 0; i <= parts; i++) {
      // The last three are the head.
      const u =
        i <= parts - 3 ? (i / (parts - 3)) * 0.93 : i === parts - 2 ? 0.93 : i === parts - 1 ? 0.965 : 1;
      const wide = i <= parts - 3 ? 0.35 + 0.65 * u : i === parts - 2 ? 4.2 : i === parts - 1 ? 2.1 : 0;
      at.set([u, wide, 1, u, wide, -1], i * 6);
      if (i < parts) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g.setAttribute("position", new T.BufferAttribute(at, 3));
    g.setIndex(index);
    const seed = new Float32Array(count * 4).map((_, i) => (Math.sin(i * 91.7 + 3.1) * 4375.85) % 1);
    g.setAttribute("seed", new T.InstancedBufferAttribute(seed.map(Math.abs), 4));
    g.instanceCount = count;
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        ...over,
        uniforms: { way: this.way, gone: this.#gone, at: this.#at, leaves: this.leaves },
        vertexShader: `attribute vec4 seed;uniform vec2 way,gone,leaves;uniform vec3 at;varying float vA;
void main(){const float L=26.;vec2 c=(fract(seed.xy+(gone-at.xy)/L)-.5)*L;float size=2.2+1.4*seed.w,far=length(vec3(at.x+c.x,at.z+2.,at.y+c.y)-cameraPosition),thin=.006+.0021*far,head=clamp(thin*7./size,.07,.5),u=position.x<.931?position.x*(1.-head)/.93:1.-(1.-position.x)/.07*head,bow=(u*u-u)*(seed.w-.5)*1.6;vec2 s=vec2(-way.y,way.x);
 vec2 q=c+way*(u-.5)*size+s*bow;vec3 p=vec3(at.x+q.x,at.z+mix(.9,4.4,seed.z*seed.z),at.y+q.y);vec3 d=normalize(vec3(way.x,0.,way.y)),e=p-cameraPosition,n=normalize(cross(d,e));
 p+=n*position.z*position.y*thin;vA=smoothstep(0.,.5,u)*smoothstep(L*.5,L*.5-5.,length(c))*smoothstep(2.5,6.,far)*(.55+.4*seed.w);if(leaves.x>0.)vA*=max(smoothstep(leaves.x-.5,leaves.x+.3,abs(dot(q,s))),smoothstep(leaves.y-1.5,leaves.y,abs(dot(q,way))));
 vec2 k=cameraPosition.xz-at.xy;if(length(k)>3.){k=normalize(k);if(dot(q,k)>0.)vA*=smoothstep(2.6,3.6,abs(k.x*q.y-k.y*q.x));}gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: "varying float vA;void main(){gl_FragColor=vec4(.93,.97,1.,vA);}",
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  /** `from` is where it blows from, in radians: 0 is from ahead, and it grows to the left. */
  step(from: number, x: number, z: number, high: number, dt: number) {
    const { way } = this;
    way.value.set(Math.sin(from), Math.cos(from));
    this.#gone.value.addScaledVector(way.value, dt * 4.2);
    this.#at.value.set(x, z, high);
  }
}

/** A line on the water. What can be sailed is whole, and what can't is broken and has another colour. */
export class Trace {
  readonly mesh: T.Mesh;
  readonly #pos: T.BufferAttribute;
  readonly #long: T.BufferAttribute;
  #way: readonly { x: number; z: number }[] = [];
  readonly #u = {
    ink: { value: new T.Color() },
    broken: { value: 0 },
    time: { value: 0 },
  };

  constructor(
    air: Air,
    boat: T.IUniform<T.Vector4>,
    readonly most = 90,
  ) {
    const g = new T.BufferGeometry();
    this.#pos = new T.BufferAttribute(new Float32Array(most * 6), 3);
    this.#long = new T.BufferAttribute(new Float32Array(most * 4), 2);
    const index = Array.from({ length: most - 1 }, (_, i) => [0, 1, 2, 1, 3, 2].map((k) => i * 2 + k)).flat();
    g.setAttribute("position", this.#pos);
    g.setAttribute("along", this.#long);
    g.setIndex(index);
    this.#u.time = air.time;
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        ...over,
        uniforms: { ...this.#u, boat },
        vertexShader: `attribute vec2 along;varying vec2 vL,vP;${ON}void main(){vL=along;vP=position.xz;gl_Position=on(position);}`,
        fragmentShader: `uniform vec3 ink;uniform float broken,time;varying vec2 vL,vP;${OUT}void main(){if(inside(vP))discard;float e=smoothstep(1.,.55,abs(vL.y)),d=mix(.72+.28*smoothstep(.0,.25,abs(fract(vL.x*.35-time*.5)-.5)),step(.5,fract(vL.x*.8)),broken);gl_FragColor=vec4(ink,e*d*smoothstep(3.,8.,length(cameraPosition.xz-vP)+max(0.,cameraPosition.y-8.)));}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }
  /** Null: nothing is drawn. */
  show(way: readonly { x: number; z: number }[] | null, ink: string, broken = false) {
    this.mesh.visible = !!way && way.length > 1;
    if (!way || way.length < 2) return;
    this.#u.ink.value.setStyle(ink, T.LinearSRGBColorSpace);
    this.#u.broken.value = Number(broken);
    // Points that are equally far from each other, so that it lies on every wave.
    const far = [0];
    for (let i = 1; i < way.length; i++) {
      const [a, b] = [way[i - 1], way[i]] as [(typeof way)[0], (typeof way)[0]];
      far.push((far[i - 1] as number) + Math.hypot(b.x - a.x, b.z - a.z));
    }
    const whole = far.at(-1) as number;
    let k = 1;
    this.#way = Array.from({ length: this.most }, (_, i) => {
      const d = (whole * i) / (this.most - 1);
      while (k < way.length - 1 && (far[k] as number) < d) k++;
      const [a, b] = [way[k - 1], way[k]] as [(typeof way)[0], (typeof way)[0]];
      const [from, to] = [far[k - 1] as number, far[k] as number];
      const s = to > from ? Math.min(1, (d - from) / (to - from)) : 0;
      this.#long.setXY(i * 2, d, 1);
      this.#long.setXY(i * 2 + 1, d, -1);
      return { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s };
    });
    this.#long.needsUpdate = true;
  }
  step(t: number, eye: T.Vector3) {
    if (!this.mesh.visible) return;
    const way = this.#way;
    for (const [i, p] of way.entries()) {
      const [a, b] = [way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 1)]] as [typeof p, typeof p];
      const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const wide = 0.03 + 0.004 * Math.hypot(p.x - eye.x, p.z - eye.z, eye.y);
      const [sx, sz] = [(-(b.z - a.z) / d) * wide, ((b.x - a.x) / d) * wide];
      const y = swell(p.x, p.z, t) + OVER;
      this.#pos.setXYZ(i * 2, p.x + sx, y, p.z + sz);
      this.#pos.setXYZ(i * 2 + 1, p.x - sx, y, p.z - sz);
    }
    this.#pos.needsUpdate = true;
  }
}

/** Where no sail fills: so many degrees to each side of where the wind comes from. */
export class Never {
  readonly mesh: T.Mesh;
  readonly #pos: T.BufferAttribute;
  /** How clearly it is seen. */
  readonly much = { value: 0 };

  constructor(
    air: Air,
    boat: T.IUniform<T.Vector4>,
    readonly half: number,
    readonly long = 13,
  ) {
    const [a, r] = [14, 12];
    const g = new T.BufferGeometry();
    this.#pos = new T.BufferAttribute(new Float32Array(a * r * 3), 3);
    const on = new Float32Array(a * r * 2);
    const index: number[] = [];
    for (let i = 0; i < a; i++)
      for (let j = 0; j < r; j++) {
        const k = i * r + j;
        on.set([(i / (a - 1)) * 2 - 1, j / (r - 1)], k * 2);
        if (i < a - 1 && j < r - 1) index.push(k, k + 1, k + r, k + 1, k + r + 1, k + r);
      }
    g.setAttribute("position", this.#pos);
    g.setAttribute("spot", new T.BufferAttribute(on, 2));
    g.setIndex(index);
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        ...over,
        uniforms: { much: this.much, nz: air.nz, boat },
        vertexShader: `attribute vec2 spot;varying vec2 vS;varying vec3 vP;${ON}void main(){vS=spot;vP=position;gl_Position=on(position);}`,
        fragmentShader: `uniform float much;varying vec2 vS;varying vec3 vP;${NOISE}${OUT}
void main(){if(inside(vP.xz))discard;float e=(1.-abs(vS.x))*vS.y*${(this.long * this.half).toFixed(2)},end=smoothstep(1.,.55,vS.y)*smoothstep(.06,.2,vS.y),h=step(.62,fract((vP.x+vP.z)*.55+.2*vn(vP.xz*.8))),l=smoothstep(.16,.07,e);gl_FragColor=vec4(1.,.44,.38,max(l*.95,.13+.3*h)*end*much);}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }
  step(from: number, x: number, z: number, t: number) {
    this.mesh.visible = this.much.value > 0.01;
    if (!this.mesh.visible) return;
    const on = this.mesh.geometry.getAttribute("spot");
    for (let i = 0; i < on.count; i++) {
      const a = from + on.getX(i) * this.half;
      const r = on.getY(i) * this.long;
      const [px, pz] = [x - Math.sin(a) * r, z - Math.cos(a) * r];
      this.#pos.setXYZ(i, px, swell(px, pz, t) + OVER, pz);
    }
    this.#pos.needsUpdate = true;
  }
}
