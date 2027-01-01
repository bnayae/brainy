// Molecules of thin glass. Every ball is one flat square that always faces the eye, and the round glass is worked out inside it:
// its edge is sharp from any distance, and it costs a phone two triangles. Colour lives on the rim; through the middle one sees what is behind.
import * as T from "three";
import type { Three } from "./data";

/** A molecule somewhere in the street: how much of it there is, how blurred, how deep under water, and how strong its light. */
export interface Molecule {
  shape: Shape | Form;
  at: T.Vector3;
  turn: T.Quaternion;
  size: number;
  show: number;
  blur: number;
  deep: number;
  /** Below 0 it is an empty place: only a dashed line of the glass that is missing. */
  light: number;
  /** Only its bonds: the balls are there already, each on its own way. */
  lines?: boolean;
  /** What it belongs to, for a finger. */
  key?: string;
}
export interface Dot {
  at: T.Vector3;
  size: number;
  colour: Three;
  show: number;
}
type Atom = [element: string, x: number, y: number, z: number];
type Bond = [from: number, to: number, many: number];
/** Atoms as [element, x, y, z] with bonds one long, and bonds as [from, to, how many]. */
export interface Form {
  atoms: Atom[];
  bonds: Bond[];
}
export type Shape = "water" | "carbon" | "oxygen" | "nitrogen" | "gold" | "iron" | "rust" | "one";

/** What an element looks like as glass: the colour of its rim, and how dark its middle is. The colours are those of chemistry books. */
const GLASS: Record<string, { rim: Three; dark: number }> = {
  H: { rim: [0.93, 0.98, 1.0], dark: 0 },
  O: { rim: [1.0, 0.2, 0.13], dark: 0 },
  C: { rim: [0.6, 0.63, 0.68], dark: 0.74 },
  N: { rim: [0.36, 0.54, 1.0], dark: 0 },
  Au: { rim: [1.0, 0.76, 0.16], dark: 0 },
  Fe: { rim: [0.98, 0.56, 0.24], dark: 0.35 },
  /** Not an element: the hand with which an atom takes hold of another one. */
  hand: { rim: [1.0, 0.92, 0.72], dark: 0 },
};
export const SIZE: Record<string, number> = {
  H: 0.235,
  O: 0.35,
  C: 0.34,
  N: 0.34,
  Au: 0.33,
  Fe: 0.31,
  hand: 0.085,
};
/** An element that no molecule of the street has becomes a ball too, with the colour of its tile. */
export function asGlass(symbol: string, colour: Three) {
  GLASS[symbol] ??= { rim: colour, dark: 0.2 };
  SIZE[symbol] ??= 0.33;
}
const a = (104.5 / 360) * Math.PI;
const SHAPE: Record<Shape, Form> = {
  water: {
    atoms: [
      ["O", 0, 0.22, 0],
      ["H", -Math.sin(a), 0.22 - Math.cos(a), 0],
      ["H", Math.sin(a), 0.22 - Math.cos(a), 0],
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
    ],
  },
  carbon: {
    atoms: [
      ["C", 0, 0, 0],
      ["O", -1.1, 0, 0],
      ["O", 1.1, 0, 0],
    ],
    bonds: [
      [0, 1, 2],
      [0, 2, 2],
    ],
  },
  oxygen: {
    atoms: [
      ["O", -0.5, 0, 0],
      ["O", 0.5, 0, 0],
    ],
    bonds: [[0, 1, 2]],
  },
  nitrogen: {
    atoms: [
      ["N", -0.48, 0, 0],
      ["N", 0.48, 0, 0],
    ],
    bonds: [[0, 1, 3]],
  },
  gold: { atoms: [["Au", 0, 0, 0]], bonds: [] },
  iron: { atoms: [["Fe", 0, 0, 0]], bonds: [] },
  // four of iron and six of oxygen: two units of rust. The places are those the oxygen comes to (HOME in wakes.ts)
  rust: {
    atoms: [
      ["Fe", -1.25, -1.0, 0],
      ["Fe", 1.25, -1.0, 0],
      ["Fe", -1.25, 1.0, 0],
      ["Fe", 1.25, 1.0, 0],
      ["O", 0, 1.0, 0],
      ["O", 0, -1.0, 0],
      ["O", -1.25, 0, 0],
      ["O", 1.25, 0, 0],
      ["O", 0, 0, 0.45],
      ["O", 0, 0, -0.45],
    ],
    bonds: [
      [2, 4, 1],
      [4, 3, 1],
      [0, 5, 1],
      [5, 1, 1],
      [0, 6, 1],
      [6, 2, 1],
      [1, 7, 1],
      [7, 3, 1],
      [8, 0, 1],
      [8, 3, 1],
      [9, 1, 1],
      [9, 2, 1],
    ],
  },
  one: { atoms: [["O", 0, 0, 0]], bonds: [] },
};

/** `behind`: a picture of what stands behind the glass, as large as the screen. `max`: how many balls there may be at once. */
export function glassMolecules({ behind, max }: { behind: T.Texture; max: number }) {
  const quad = new T.InstancedBufferGeometry(),
    line = new T.InstancedBufferGeometry(),
    uniforms = {
      behind: { value: behind },
      screen: { value: new T.Vector2(1, 1) },
      water: { value: new T.Color(0.1, 0.5, 0.56) },
    };
  quad.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  line.setAttribute("position", new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  line.setIndex([0, 1, 2, 0, 2, 3]);
  const add = (g: T.InstancedBufferGeometry, name: string, n: number) => {
    const b = new T.InstancedBufferAttribute(new Float32Array(max * 2 * n), n);
    b.setUsage(T.DynamicDrawUsage);
    g.setAttribute(name, b);
    return b;
  };
  const at = add(quad, "at", 4), // where it is, and its radius
    rim = add(quad, "rim", 4), // its colour, and how dark its middle is
    how = add(quad, "how", 4), // how much of it there is, how blurred, how deep under water, how strong its light
    from = add(line, "from", 4), // one end, and the width
    to = add(line, "to", 4), // the other end, and how much of it there is
    ca = add(line, "ca", 4), // the colour there, and how blurred
    cb = add(line, "cb", 3);
  const blend: T.ShaderMaterialParameters = {
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
  };
  const balls = new T.Mesh(
    quad,
    new T.ShaderMaterial({
      ...blend,
      uniforms,
      vertexShader: `attribute vec4 at,rim,how;varying vec2 q;varying vec4 c,k;varying float px;uniform vec2 screen;
 void main(){q=position.xy*(1.7+how.y*1.6);c=rim;k=how;vec4 p=modelViewMatrix*vec4(at.xyz,1.);px=at.w*projectionMatrix[1][1]*screen.y*.5/(projectionMatrix[2][3]==0.?1.:-p.z);p.xy+=q*at.w;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform sampler2D behind;uniform vec2 screen;uniform vec3 water;varying vec2 q;varying vec4 c,k;varying float px;
 void main(){float r=length(q),aa=1.4/max(px,1.);
  if(k.w<0.){float w=max(1.1*aa,.028),d=smoothstep(w+aa,w,abs(r-.95))*smoothstep(-.25,.15,sin(atan(q.y,q.x)*12.)),in_=smoothstep(1.,.2,r);vec3 l=mix(c.rgb,vec3(1.),.35);gl_FragColor=vec4(l*d+c.rgb*(in_*.10+exp(-abs(r-.95)*7.)*.16*smoothstep(1.7,1.2,r)),d*.8+in_*.10)*k.x;return;}
  // far down it is only a soft glint
  float soft=exp(-r*r*mix(2.2,.9,k.y));vec3 g=mix(water*1.9,c.rgb,.45)*soft*.62;
  // near, a round thin glass: the world behind it upside down, light on the rim, and the light of the water gathered low in it
  float z=sqrt(max(0.,1.-r*r)),e=1.-smoothstep(1.-aa,1.,r);vec3 n=vec3(q,z);
  vec2 s=gl_FragCoord.xy/screen;vec3 b=texture2D(behind,s-n.xy*(.55+.9*(1.-z))*px/screen).rgb;
  float dark=c.a;
  // the glass itself: clear in the middle, fuller towards its edge, where its colour gathers
  float full=r*r*r,edge_=smoothstep(.62,1.,r),fine=smoothstep(1.-1.6*aa-.03,1.-aa,r);
  vec3 x=b*mix(vec3(1.05),c.rgb*1.15,.16+.50*full)*(1.-dark*(1.-.55*full))*(1.-.30*edge_*(1.-dark));
  x+=c.rgb*(edge_*edge_*.72+fine*.42)*k.w;
  // the evening sky in its upper half, a small window of light, and the light of the water gathered low inside
  float sky=smoothstep(.15,.95,n.y)*smoothstep(1.,.72,r),low=pow(max(0.,dot(n,normalize(vec3(.30,-.62,.62)))),5.);
  vec2 w=(q-vec2(-.34,.44))*mat2(.88,.47,-.47,.88);float top=smoothstep(.20,.11,length(w*vec2(1.,1.75))),tail=smoothstep(.10,.03,length(q-vec2(.46,-.46)));
  x+=vec3(.42,.46,.78)*sky*.26*k.w+mix(c.rgb,vec3(.80,1.,1.),.45)*low*(.40-.22*dark)*k.w+vec3(1.)*(top*.78+tail*.30)*k.w;
  float A=e*mix(.86,.96,full);x*=A;
  vec3 d=mix(x,mix(x,water*A*1.15,.55),k.z);A*=1.-.30*k.z;d*=1.-.12*k.z;
  // the light it gives to the air around it
  vec3 halo=c.rgb*exp(-max(0.,r-.9)*5.2)*smoothstep(1.7,1.2,r)*(1.-e)*.30*(1.-.6*k.z);d+=halo;
  float t=smoothstep(.15,.85,1.-k.y);gl_FragColor=vec4(mix(g,d,t),mix(soft*.16,A,t))*k.x;}`,
    }),
  );
  const threads = new T.Mesh(
    line,
    new T.ShaderMaterial({
      ...blend,
      uniforms,
      vertexShader: `attribute vec4 from,to,ca;attribute vec3 cb;varying vec2 q;varying vec3 c;varying float A,B;
 void main(){vec4 a=modelViewMatrix*vec4(from.xyz,1.),b=modelViewMatrix*vec4(to.xyz,1.);vec2 d=normalize(b.xy-a.xy+1e-6);vec4 p=mix(a,b,position.x);p.xy+=vec2(-d.y,d.x)*position.y*from.w*3.;q=position.xy;c=mix(ca.rgb,cb,position.x);A=to.w;B=ca.a;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 q;varying vec3 c;varying float A,B;void main(){float d=abs(q.y)*3.,w=exp(-d*d*2.6),h=exp(-d*d*.55)*.30;float t=smoothstep(.1,.9,1.-B);gl_FragColor=vec4((mix(c,vec3(1.),.62)*w+c*h)*A*t,w*.75*A*t);}`,
    }),
  );
  balls.frustumCulled = threads.frustumCulled = false;
  threads.renderOrder = 7;
  balls.renderOrder = 8;
  const eye = new T.Vector3();
  const none = new T.Vector3();
  const set = (list: readonly Molecule[], dots: readonly Dot[], camera: T.Camera, w: number, h: number) => {
    uniforms.screen.value.set(w, h);
    camera.getWorldDirection(eye);
    type Ball = { p: T.Vector3; r: number; rim: Three; dark: number; far: number } & Pick<
      Molecule,
      "show" | "blur" | "deep" | "light"
    >;
    const all: Ball[] = [];
    let n = 0;
    for (const m of list) {
      if (m.show <= 0.003) continue;
      const { atoms, bonds } = typeof m.shape === "string" ? SHAPE[m.shape] : m.shape;
      const P = atoms.map(([, x, y, z]) =>
        new T.Vector3(x, y, z).applyQuaternion(m.turn).multiplyScalar(m.size).add(m.at),
      );
      const { show, blur, deep, light } = m;
      if (!m.lines)
        atoms.forEach(([k], i) => {
          const p = P[i] ?? none;
          const { rim: colour, dark } = GLASS[k] ?? { rim: [1, 1, 1], dark: 0 };
          const r = (SIZE[k] ?? 0) * m.size;
          all.push({ p, r, rim: colour, dark, show, blur, deep, light, far: p.dot(eye) });
        });
      for (const [i, j, many] of bonds) {
        const [a, b] = [P[i] ?? none, P[j] ?? none];
        const [one, two] = [atoms[i]?.[0] ?? "O", atoms[j]?.[0] ?? "O"];
        const d = new T.Vector3().subVectors(b, a).normalize();
        const side = new T.Vector3().crossVectors(d, eye).normalize();
        const p = a.clone().addScaledVector(d, (SIZE[one] ?? 0) * m.size * 0.97);
        const q = b.clone().addScaledVector(d, -(SIZE[two] ?? 0) * m.size * 0.97);
        for (const s of many === 3 ? [-1.35, 0, 1.35] : many === 2 ? [-1, 1] : [0]) {
          const o = s * 0.085 * m.size;
          from.setXYZW(n, p.x + side.x * o, p.y + side.y * o, p.z + side.z * o, m.size * 0.026);
          to.setXYZW(n, q.x + side.x * o, q.y + side.y * o, q.z + side.z * o, show * (1 - 0.45 * deep));
          ca.setXYZW(n, ...(GLASS[one]?.rim ?? [1, 1, 1]), blur);
          cb.setXYZ(n++, ...(GLASS[two]?.rim ?? [1, 1, 1]));
        }
      }
    }
    line.instanceCount = n;
    for (const { at: p, size: r, colour, show } of dots)
      all.push({ p, r, rim: colour, dark: 0, show, blur: 1, deep: 0, light: 1, far: p.dot(eye) });
    // The farthest first, because one sees through them.
    all.sort((x, y) => y.far - x.far);
    all.forEach((b, i) => {
      at.setXYZW(i, b.p.x, b.p.y, b.p.z, b.r);
      rim.setXYZW(i, ...b.rim, b.dark);
      how.setXYZW(i, b.show, b.blur, b.deep, b.light);
    });
    quad.instanceCount = all.length;
    for (const x of [at, rim, how, from, to, ca, cb]) x.needsUpdate = true;
  };
  return { group: new T.Group().add(threads, balls), set };
}
