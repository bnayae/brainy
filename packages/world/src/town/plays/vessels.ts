import * as T from "three";
import type { Three } from "../lab/data";
import { clearGlass, LINE, liquid, VERT } from "../lab/glassware";
import type { Stage } from "../live";

const asUniforms = VERT.replace(
  "attribute vec3 tint;attribute vec4 at;",
  "uniform vec3 tint;uniform vec4 at;",
);
/** What stands above the surface is pressed down to it, so that the same shape is good for every height. */
const pressed = asUniforms
  .replace("void main(){", "void main(){vec3 q=vec3(position.x,min(position.y,at.w),position.z);")
  .replace("vec4(position,1.)", "vec4(q,1.)")
  .replace("vP=position", "vP=q");
const round = (L: readonly (readonly [number, number])[], sides: number) => {
  const g = new T.LatheGeometry(
    L.map(([a, b]) => new T.Vector2(Math.max(a, 0.001), b)),
    sides,
  );
  g.deleteAttribute("uv");
  return g;
};
type Kind = keyof typeof LINE;

/** A glass whose liquid changes: how high it stands, and its colour. What lies in it is drawn over it. */
export class Vessel {
  readonly group = new T.Group();
  readonly #at = { value: new T.Vector4() };
  readonly #tint = { value: new T.Color() };
  readonly #goal = new T.Color();
  readonly #y: number;
  readonly #h: number;
  readonly #own: { dispose(): void }[];
  #level = 0;
  #to = 0;

  /** `at`: the point under it, in the street. */
  constructor(stage: Stage, kind: Kind, [x, y, z]: Three, r: number, h: number, light: boolean) {
    const { mist } = stage.data.mood;
    const time = stage.scene.time;
    const low = { value: -1e3 };
    const L = LINE[kind](r, h);
    const sides = light ? 18 : 26;
    const inner = L.filter(([, b]) => b < h - 0.06).map(([a, b]) => [a * 0.94, b + 0.05] as const);
    const fine = inner.flatMap(([a, b], i) => {
      const [p, q] = inner[i + 1] ?? [a, b];
      return i + 1 < inner.length
        ? [0, 1, 2, 3].map((k) => [a + ((p - a) * k) / 4, b + ((q - b) * k) / 4] as const)
        : [[a, b] as const];
    });
    const full = round([...fine, [0, h]], sides).translate(x, y, z);
    const glass = round(L, sides).translate(x, y, z);
    const inside = new T.Mesh(
      full,
      new T.ShaderMaterial({
        uniforms: { time, low, at: this.#at, tint: this.#tint },
        // Only what looks at us: nothing in it hides what lies in the glass, and so nothing may be drawn twice.
        side: T.BackSide,
        depthWrite: false,
        vertexShader: pressed,
        fragmentShader: liquid(mist as Three),
      }),
    );
    inside.renderOrder = 1;
    const clear = new T.Mesh(
      glass,
      new T.ShaderMaterial({
        uniforms: {
          low,
          tint: { value: new T.Color(1, 1, 1) },
          at: { value: new T.Vector4(x, z, r, y + h) },
        },
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        vertexShader: asUniforms,
        fragmentShader: clearGlass(mist as Three),
      }),
    );
    clear.renderOrder = 8;
    for (const m of [inside, clear]) m.frustumCulled = false;
    this.group.add(inside, clear);
    this.#y = y;
    this.#h = h;
    this.#at.value.set(x, z, r, y);
    this.#own = [full, glass, inside.material, clear.material];
  }
  /** `level`: how full, from 0 to 1. `now`: at once. */
  fill(colour: T.ColorRepresentation, level: number, now = false) {
    this.#goal.set(colour).convertLinearToSRGB();
    this.#to = level;
    if (!now) return;
    this.#tint.value.copy(this.#goal);
    this.#level = level;
    this.step(0);
  }
  step(dt: number) {
    const k = 1 - Math.exp(-dt * 5);
    this.#tint.value.lerp(this.#goal, k);
    this.#level += (this.#to - this.#level) * k;
    this.#at.value.w = this.#y + 0.06 + this.#level * (this.#h - 0.2);
  }
  dispose() {
    for (const o of this.#own) o.dispose();
  }
}

/** A thing of one colour: lit from above, dark where it turns away, with a small light on it. */
export function toon(
  colour: T.ColorRepresentation,
  { shine = 0.35, deep = true }: { shine?: number; deep?: boolean } = {},
) {
  return new T.ShaderMaterial({
    uniforms: { c: { value: new T.Color(colour).convertLinearToSRGB() } },
    side: T.DoubleSide,
    depthTest: deep,
    vertexShader: `varying vec3 vN,vE;void main(){mat4 m=modelMatrix;
#ifdef USE_INSTANCING
m=m*instanceMatrix;
#endif
vec4 p=m*vec4(position,1.);vN=normalize(mat3(m)*normal);vE=normalize(cameraPosition-p.xyz);gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: `uniform vec3 c;varying vec3 vN,vE;void main(){vec3 n=normalize(vN),e=normalize(vE);if(dot(n,e)<0.)n=-n;
 float l=dot(n,normalize(vec3(.55,.8,.35))),k=dot(n,e),b=smoothstep(-.15,.05,l)*.28+smoothstep(.35,.55,l)*.24;
 vec3 x=c*(.5+b+.12*l)*vec3(.98,.96,1.06);x+=vec3(1.)*smoothstep(.93,.98,dot(reflect(-e,n),normalize(vec3(.5,.8,.3))))*${shine.toFixed(2)};
 x=mix(x,c*.22+vec3(.02,.02,.05),smoothstep(.34,.12,k)*.85);gl_FragColor=vec4(x,1.);}`,
  });
}

/** Bubbles that go up in some glasses, each in its own. How many and how fast follows `much`, from 0 to 1. */
export class Bubbles {
  readonly mesh: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #much: { value: number[] };
  readonly #goal: number[];
  readonly #tall = { value: 800 };
  readonly #time = { value: 0 };
  /** `at`: the lowest point of each, in the street. `high`: how far up they go. `wide`: how far aside. */
  constructor(at: readonly Three[], wide: number, high: number, each: number, aside: Three) {
    const g = new T.BufferGeometry();
    const xyz: number[] = [];
    const own: number[] = [];
    const dice = (n: number) => {
      const v = Math.sin(n * 127.1) * 43758.5453;
      return v - Math.floor(v);
    };
    at.forEach(([x, y, z], i) => {
      for (let j = 0; j < each; j++) {
        const s = (dice(j * 3 + i * 91 + 1) - 0.5) * 2 * wide;
        xyz.push(x + aside[0] * s, y, z + aside[2] * s);
        own.push(i, dice(j * 7 + i * 13 + 2), (j + 0.5) / each, 0.55 + 0.75 * dice(j * 11 + i * 5 + 3));
      }
    });
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("own", new T.Float32BufferAttribute(own, 4));
    this.#goal = at.map(() => 0);
    this.#much = { value: at.map(() => 0) };
    this.mesh = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { much: this.#much, time: this.#time, tall: this.#tall },
        vertexShader: `attribute vec4 own;uniform float much[${at.length}];uniform float time,tall;varying float a;void main(){
 float m=much[int(own.x+.5)],k=fract(own.y+time*(.22+.5*m)*own.w);vec3 p=position;p.y+=k*${high.toFixed(3)};p.xz+=sin(k*9.+own.y*40.)*.012;
 a=step(own.z,m)*smoothstep(0.,.08,k)*smoothstep(1.,.9,k);vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=(.045+.05*own.w*(.5+.5*m))*(.6+.5*k)*tall*projectionMatrix[1][1]*.5/-v.z;if(a<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
        fragmentShader: `varying float a;void main(){vec2 q=gl_PointCoord*2.-1.;float d=length(q);if(d>1.)discard;float r=smoothstep(.55,.85,d)*smoothstep(1.,.92,d),s=smoothstep(.34,.2,length(q-vec2(-.32,-.36)));gl_FragColor=vec4(vec3(1.),a*min(1.,.22+r*.75+s));}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  set(i: number, much: number) {
    this.#goal[i] = much;
  }
  /** `tall`: how many pixels high the picture is. */
  step(dt: number, tall: number, calm: boolean) {
    if (!calm) this.#time.value += dt;
    this.#tall.value = tall;
    this.#goal.forEach((g, i) => {
      const was = this.#much.value[i] ?? 0;
      this.#much.value[i] = was + (g - was) * (1 - Math.exp(-dt * 2.4));
    });
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** Many small things that come up one after the other, such as foam or crystals. */
export class Grows {
  readonly mesh: T.InstancedMesh;
  readonly #all: readonly { at: T.Matrix4; from: number }[];
  #shown = -1;
  #k = 0;
  /** How much of it there should be, and how much comes in a second. */
  goal = 0;
  speed = 0.5;
  constructor(shape: T.BufferGeometry, paint: T.Material, all: readonly { at: T.Matrix4; from: number }[]) {
    this.#all = all;
    this.mesh = new T.InstancedMesh(shape, paint, all.length);
    this.mesh.frustumCulled = false;
    this.#lay();
  }
  get k() {
    return this.#k;
  }
  /** It is as if it had never been. */
  clear() {
    this.#k = this.goal = 0;
    this.#lay();
  }
  step(dt: number, calm: boolean) {
    const by = calm ? 9 : this.speed * dt;
    this.#k =
      this.goal > this.#k ? Math.min(this.goal, this.#k + by) : Math.max(this.goal, this.#k - by * 1.6);
    if (this.#k !== this.#shown) this.#lay();
  }
  #lay() {
    this.#shown = this.#k;
    this.#all.forEach(({ at, from }, i) => {
      const k = Math.min(1, Math.max(0, (this.#k * 1.08 - from) / 0.08));
      const s = Math.max(1e-4, k * (2 - k));
      small.copy(at).scale(size.setScalar(s));
      this.mesh.setMatrixAt(i, small);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = this.#k > 0;
  }
  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as T.Material).dispose();
    this.mesh.dispose();
  }
}
const small = new T.Matrix4();
const size = new T.Vector3();
