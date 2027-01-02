import * as T from "three";

/**
 * A school of small fish. Each of them has its own size, bends its body and beats its tail at its own pace, but all of them
 * go the same way: where the first ones turn, the others turn a moment later. They open up around whoever is large.
 */
export const FISH = 44;
/** Someone large in the water: from its nose to its tail, and how far from that line the fish stay. */
export interface Large {
  nose: T.Vector3;
  tail: T.Vector3;
  away: number;
}
/** Where they are: the middle of their round, how wide and how deep it is, how far apart they swim, and how long one is. */
export interface Round {
  x: number;
  y: number;
  z: number;
  wide: number;
  deep: number;
  apart: number;
  long: number;
}
const SECONDS = 21;
const luck = (n: number) => Math.abs(Math.sin(n * 127.1 + 3.7) * 43758.5) % 1;

/** Where the middle of the school is on its round at that second. */
function middle(r: Round, t: number, to: T.Vector3) {
  const a = (t / SECONDS) * Math.PI * 2;
  return to.set(
    r.x - r.wide * Math.cos(a) + r.wide * 0.16 * Math.sin(a * 2.3 + 1),
    r.y + r.wide * (0.2 * Math.sin(a * 1.7) + 0.07 * Math.sin(a * 3.9 + 2)),
    r.z + r.deep * Math.sin(a),
  );
}

// A fish: from its nose (0) to where its tail begins (.8). Each row: where, up, down, and to the side.
const ROWS = [
  [0, 0.006, 0.006, 0.005],
  [0.05, 0.042, 0.045, 0.03],
  [0.14, 0.078, 0.085, 0.052],
  [0.28, 0.1, 0.112, 0.062],
  [0.44, 0.092, 0.105, 0.055],
  [0.6, 0.062, 0.068, 0.036],
  [0.74, 0.03, 0.032, 0.016],
  [0.83, 0.021, 0.021, 0.008],
] as const;
const ROUND = 10;
function shape(): T.InstancedBufferGeometry {
  const at: number[] = [];
  const fin: number[] = [];
  const faces: number[] = [];
  ROWS.forEach(([x, up, down, side], i) => {
    for (let j = 0; j < ROUND; j++) {
      const a = (j / ROUND) * Math.PI * 2;
      const c = Math.cos(a);
      at.push(x, c * (c > 0 ? up : down), Math.sin(a) * side);
      fin.push(0);
      if (!i) continue;
      const [p, q] = [(i - 1) * ROUND + j, (i - 1) * ROUND + ((j + 1) % ROUND)];
      faces.push(p, q, p + ROUND, q, q + ROUND, p + ROUND);
    }
  });
  // Its fins are flat: the two halves of its tail, and one on its back and one below.
  const flat = (...p: (readonly [x: number, y: number])[]) => {
    const from = at.length / 3;
    for (const [x, y] of p) {
      at.push(x, y, 0);
      fin.push(1);
    }
    for (let i = 2; i < p.length; i++) faces.push(from, from + i - 1, from + i);
  };
  flat([0.8, 0.02], [0.87, 0.045], [1, 0.135], [0.955, 0.03], [0.925, 0], [0.8, -0.004]);
  flat([0.8, -0.02], [0.87, -0.045], [1, -0.135], [0.955, -0.03], [0.925, 0], [0.8, 0.004]);
  flat([0.32, 0.09], [0.43, 0.165], [0.5, 0.125], [0.58, 0.06]);
  flat([0.5, -0.085], [0.6, -0.125], [0.7, -0.035]);
  const g = new T.InstancedBufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("fin", new T.Float32BufferAttribute(fin, 1));
  g.setIndex(faces);
  g.computeVertexNormals();
  g.instanceCount = FISH;
  return g;
}
// `own`: how long it is, where its tail is in its beat, how much it beats, and how far it is bent where it turns.
const places = `attribute vec3 at,way;attribute vec4 own;attribute float fin;varying vec3 n,eye,o;varying float isFin,far;
void fish(float thick){vec3 p=position,m=fin>.5?vec3(0.,0.,1.):normal;o=p;isFin=fin;
 float x=p.x,a=own.z*(.03+.13*x*x),q=own.y-5.6*x,z=a*sin(q)+own.w*(x-.4)*(x-.4),k=own.z*.26*x*sin(q)-a*5.6*cos(q)+2.*own.w*(x-.4),l=inversesqrt(1.+k*k);
 vec2 on=vec2(1.,k)*l,by=vec2(-on.y,on.x);
 p+=m*thick*(1.-fin)+vec3(p.x-.5,p.y*2.,0.)*thick*fin*1.6;
 p.xz=vec2(x+(p.x-x)-.4,z)+p.z*by;m=vec3(m.x*on.x+m.z*by.x,m.y,m.x*on.y+m.z*by.y);
 vec3 f=normalize(way),s=normalize(cross(f,vec3(0.,1.,0.))),u=cross(s,f);
 mat3 r=mat3(-f,u,-s);n=mat3(modelMatrix)*(r*m);vec4 w=modelMatrix*vec4(at+r*p*own.x,1.);eye=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;far=length(eye);}`;
const vertexShader = `${places}
void main(){fish(0.);}`;
const inkVertex = `uniform float thick;${places}
void main(){fish(thick);}`;
// A dark back, a silver side that flashes when it turns to the light, and a thin stripe between them.
const fragmentShader = `uniform vec3 sun,sea;uniform vec2 haze;varying vec3 n,eye,o;varying float isFin,far;
void main(){vec3 N=normalize(n),E=normalize(eye);if(dot(N,E)<0.)N=-N;float d=dot(N,sun),up=o.y/(.02+.115*(1.-pow(abs(o.x-.3)*1.6,2.)));
 vec3 c=mix(vec3(.60,.82,.88),vec3(.10,.36,.50),smoothstep(.1,.42,up));
 c=mix(c,vec3(.93,.98,.98),smoothstep(-.25,-.7,up));
 c=mix(c,vec3(.97,.80,.36),.75*smoothstep(.09,.03,abs(up-.1))*step(.16,o.x));
 if(isFin>.5)c=mix(vec3(.16,.42,.55),vec3(.42,.68,.76),smoothstep(0.,.13,abs(o.y)));
 c*=mix(vec3(.55,.72,.86),vec3(1.08),smoothstep(-.35,.5,d));
 c+=.55*pow(max(0.,dot(N,normalize(sun+E*1.4))),14.)*(1.-isFin);
 c=mix(c,vec3(.03,.06,.10),step(length((o.xy-vec2(.085,.012))*vec2(1.,1.)),.017)*(1.-isFin));
 gl_FragColor=vec4(mix(c,sea,smoothstep(haze.x,haze.y,far)*.72),1.);
 #include <colorspace_fragment>
}`;
const inkFragment = `uniform vec3 ink,sea;uniform vec2 haze;varying float far;void main(){gl_FragColor=vec4(mix(ink,sea,smoothstep(haze.x,haze.y,far)*.8),1.);
 #include <colorspace_fragment>
}`;

const [nose, tail] = [new T.Vector3(), new T.Vector3()];
const [c0, c1, want, d] = [new T.Vector3(), new T.Vector3(), new T.Vector3(), new T.Vector3()];
interface One {
  /** Its place in the school, from -1 to 1 each way. */
  spot: T.Vector3;
  size: number;
  later: number;
  beat: number;
  /** Where it is, which way it looks, how far someone large pushes it away, and how it is bent. */
  at: T.Vector3;
  way: T.Vector3;
  push: T.Vector3;
  bent: number;
  much: number;
}
export class School {
  readonly mesh = new T.Group();
  readonly fish: readonly One[];
  readonly #at: T.InstancedBufferAttribute;
  readonly #way: T.InstancedBufferAttribute;
  readonly #own: T.InstancedBufferAttribute;
  readonly #rest: { dispose(): void }[];
  #new = true;

  constructor(sun: T.Vector3, order: number) {
    this.fish = Array.from({ length: FISH }, (_, i) => {
      // Spread evenly in a long egg, and then each a little out of its place.
      const up = 1 - (2 * (i + 0.5)) / FISH;
      const a = i * 2.39996;
      const r = Math.sqrt(1 - up * up);
      const k = Math.cbrt(0.12 + 0.88 * luck(i));
      return {
        spot: new T.Vector3(Math.cos(a) * r * 1.25 * k, up * 0.62 * k, Math.sin(a) * r * 0.75 * k),
        size: 0.72 + 0.62 * luck(i + 200) ** 1.6,
        later: 0.12 * luck(i + 50),
        beat: luck(i + 90) * 6,
        at: new T.Vector3(),
        way: new T.Vector3(1, 0, 0),
        push: new T.Vector3(),
        bent: 0,
        much: 1,
      };
    });
    const g = shape();
    const each = (n: number) => {
      const a = new T.InstancedBufferAttribute(new Float32Array(FISH * n), n);
      a.setUsage(T.DynamicDrawUsage);
      return a;
    };
    [this.#at, this.#way, this.#own] = [each(3), each(3), each(4)];
    g.setAttribute("at", this.#at);
    g.setAttribute("way", this.#way);
    g.setAttribute("own", this.#own);
    const uniforms = {
      sun: { value: sun },
      sea: { value: new T.Color("#1f83b5") },
      ink: { value: new T.Color("#123a5c") },
      haze: { value: new T.Vector2(9, 18) },
      thick: { value: 0.011 },
    };
    const skin = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: T.DoubleSide });
    const ink = new T.ShaderMaterial({
      uniforms,
      vertexShader: inkVertex,
      fragmentShader: inkFragment,
      side: T.BackSide,
    });
    for (const m of [skin, ink]) {
      const mesh = new T.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.mesh.add(mesh);
    }
    this.#rest = [g, skin, ink];
  }
  step(dt: number, time: number, round: Round, eye: T.Vector3, large: readonly Large[], calm: boolean) {
    const t = calm ? 4 : time;
    const still = calm || this.#new || dt <= 0;
    this.fish.forEach((f, i) => {
      // Who is behind in the school turns later.
      const mine = t - f.later - 0.34 * (1 + f.spot.z * 0.9 - f.spot.y * 0.5);
      middle(round, mine, c0);
      middle(round, mine + 0.05, c1).sub(c0);
      const own = calm ? 0 : 1;
      want
        .copy(f.spot)
        .multiplyScalar(round.apart * (1 + own * 0.1 * Math.sin(mine * 0.6 + i)))
        .add(c0);
      want.x += own * round.wide * 0.06 * Math.sin(mine * 0.9 + i * 2.1);
      want.y += own * round.wide * 0.045 * Math.sin(mine * 1.1 + i * 1.3);
      // Around whoever is large they open up, as one sees them from `eye`: nobody swims behind a dolphin unseen.
      d.set(0, 0, 0);
      for (const one of large) {
        const k = (eye.z - want.z) / Math.max(0.5, eye.z - (one.nose.z + one.tail.z) / 2);
        nose.copy(one.nose).sub(eye).multiplyScalar(k).add(eye);
        tail.copy(one.tail).sub(eye).multiplyScalar(k).add(eye);
        const [lx, ly] = [tail.x - nose.x, tail.y - nose.y];
        const s = ((want.x - nose.x) * lx + (want.y - nose.y) * ly) / Math.max(1e-4, lx * lx + ly * ly);
        const on = Math.min(1, Math.max(0, s));
        const [x, y] = [want.x - nose.x - lx * on, want.y - nose.y - ly * on];
        const far = Math.hypot(x, y);
        const away = one.away * k;
        // Softly, already a little before they come there.
        const out = away * 1.02 * Math.exp(-((far / away) ** 2) * 0.72);
        const up = far > 0.02 ? y / far : i % 2 ? 1 : -1;
        d.x += (far > 0.02 ? x / far : 0) * out * 0.6;
        d.y += (up < 0 ? -1 : 1) * Math.max(Math.abs(up), 0.55) * out;
      }
      f.push.lerp(d, still ? 1 : 1 - Math.exp(-dt * (2.6 + 1.6 * luck(i + 300))));
      want.add(f.push);
      if (still) d.copy(c1).divideScalar(0.05);
      else d.copy(want).sub(f.at).divideScalar(dt);
      f.at.copy(want);
      const speed = d.length();
      d.y *= 0.6;
      if (speed > 1e-4) d.normalize();
      // It bends to where it turns.
      const side = f.way.x * d.z - f.way.z * d.x;
      if (still) f.way.copy(d);
      else f.way.lerp(d, 1 - Math.exp(-dt * 7)).normalize();
      f.bent +=
        ((still ? 0 : T.MathUtils.clamp(side * 3.2, -0.55, 0.55)) - f.bent) *
        (still ? 1 : 1 - Math.exp(-dt * 8));
      const pace = speed / Math.max(0.05, round.long * f.size);
      f.much +=
        (T.MathUtils.clamp(0.45 + pace * 0.22, 0.5, 1.5) - f.much) * (still ? 1 : 1 - Math.exp(-dt * 4));
      if (!calm) f.beat += dt * Math.PI * 2 * (1.3 + Math.min(3, pace * 0.6)) * (1.15 - 0.25 * f.size);
      this.#at.setXYZ(i, f.at.x, f.at.y, f.at.z);
      this.#way.setXYZ(i, f.way.x, f.way.y, f.way.z);
      this.#own.setXYZW(i, round.long * f.size, f.beat, f.much, f.bent);
    });
    this.#new = false;
    for (const a of [this.#at, this.#way, this.#own]) a.needsUpdate = true;
  }
  dispose() {
    this.mesh.removeFromParent();
    for (const o of this.#rest) o.dispose();
  }
}
