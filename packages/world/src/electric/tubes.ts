import * as T from "three";

type Point = readonly [number, number, number];
/** One tube of glass: through which points, its colour, and when it lights up, in seconds. A loop comes alive all at once. */
export interface Tube {
  points: readonly Point[];
  colour: string;
  at: number;
  /** Where on the loop it begins, in metres: small warm lights lie in it, and run along it while there is a current. */
  flow?: number;
  /** How fast they run: 1 is as all the others. */
  pace?: number;
  /** They run from its end to its beginning. */
  back?: boolean;
  r?: number;
  /** How strong the light around it is. What is made of many short tubes has one round light instead (`Round`). */
  halo?: number;
  /** It hangs on a wall, and this is where the wall looks: the light around it lies on the wall and isn't cut by it. */
  wall?: Point;
}
/** One soft light around something round. */
export interface Round {
  at: Point;
  r: number;
  colour: string;
  when: number;
  halo?: number;
  wall?: Point;
}
/** How far its light is seen around it, in metres. */
const SHINE = 0.42;
/** The line of the pen around a tube, in metres. It is never thinner than one dot of the screen. */
const INK = 0.017;
/** About how far the small lights that run along a loop are from each other, in metres. */
const APART = 1.5;
/** How white the middle of the glass is. In its mirror image on the wet ground it is all colour, or only its two edges would shine there. */
const CORE = 0.86;

/** So many times around until the count begins again, and the steps in which something is faster or slower, so that nothing jumps then. */
const ROUNDS = 20;
const inSteps = (pace: number) => Math.round(pace * ROUNDS) / ROUNDS;
/** Where no lights run. */
const NONE = -1;

/** The straight pieces of a tube, and where on the loop each of them begins and ends. */
function pieces(points: readonly Point[], { flow, back }: Pick<Tube, "flow" | "back">) {
  let far = 0;
  const all = points.slice(1).map((q, k) => {
    const p = points[k] as Point;
    const from = far;
    far += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    return { p, q, from, to: far };
  });
  const on = (v: number) => (flow === undefined ? NONE : flow + (back ? far - v : v));
  return all.map(({ p, q, from, to }) => ({ p, q, from: on(from), to: on(to) }));
}

/**
 * All the tubes as one shape, and each piece of them as flat strips: first all the light around them, then all the lines of the pen,
 * the dark rim of the glass, its colour, and the white in its middle with the small lights. So a corner has no line across it, a tube is round and sharp at any size, and it costs hardly a triangle.
 */
function strips(tubes: readonly Tube[], rounds: readonly Round[]): T.BufferGeometry {
  const a: number[] = [];
  const b: number[] = [];
  const corner: number[] = [];
  const tint: number[] = [];
  const along: number[] = [];
  const size: number[] = [];
  const wall: number[] = [];
  const index: number[] = [];
  const add = (
    [p, q]: readonly [Point, Point],
    [layer, much]: readonly [number, number],
    {
      colour,
      at,
      r,
      ring,
      face,
      pace = 1,
    }: { colour: string; at: number; r: number; ring: number; face?: Point; pace?: number },
    [from, to]: readonly [number, number],
  ) => {
    const c = new T.Color(colour).convertLinearToSRGB();
    const n = a.length / 3;
    for (const [x, y] of [
      [0, -1],
      [1, -1],
      [1, 1],
      [0, 1],
    ] as const) {
      a.push(...p);
      b.push(...q);
      corner.push(x, y, layer, much);
      size.push(r, ring, inSteps(pace));
      tint.push(c.r, c.g, c.b);
      along.push(at, from, to);
      wall.push(...(face && !layer ? face : [0, 0, 0]));
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const layer of [0, 1, 2, 3, 4]) {
    for (const { points, colour, at, r = 0.035, halo = 1, wall: face, pace, ...way } of tubes)
      for (const { p, q, from, to } of pieces(points, way))
        if (layer || halo) add([p, q], [layer, halo], { colour, at, r, ring: 0, face, pace }, [from, to]);
    if (!layer)
      for (const { at, r, colour, when, halo = 1, wall: face } of rounds)
        add([at, at], [0, halo], { colour, at: when, r: 0.04, ring: r, face }, [NONE, NONE]);
  }
  const g = new T.BufferGeometry();
  for (const [name, all, n] of [
    ["position", a, 3],
    ["end", b, 3],
    ["corner", corner, 4],
    ["size", size, 3],
    ["tint", tint, 3],
    ["along", along, 3],
    ["wall", wall, 3],
  ] as const)
    g.setAttribute(name, new T.Float32BufferAttribute(all, n));
  g.setIndex(index);
  return g;
}

const VERT = `attribute vec4 corner;attribute vec3 end,tint,along,wall;attribute vec3 size;varying vec3 vC,vA;flat varying float vP;varying vec2 vQ;flat varying vec4 vS;void main(){
vec3 a=(modelMatrix*vec4(position,1.)).xyz,b=(modelMatrix*vec4(end,1.)).xyz,d=b-a,e=cameraPosition-mix(a,b,.5);float l=length(d),near=length(e);e/=near;
float w=size.y+size.x+(corner.z<.5?${SHINE.toFixed(2)}:${(INK * 2).toFixed(3)}+near*.0016);vec3 f=dot(wall,wall)>.5?wall:e;
vec3 o=l>.001?d/l:normalize(cross(vec3(0.,1.,0.),f)),s=normalize(cross(o,f));float x=mix(-w,l+w,corner.x);
vec3 p=a+o*x+s*corner.y*w+e*(corner.z<.5?.03:.05);vQ=vec2(x,corner.y*w);vP=size.z;vS=vec4(l,size.xy,corner.z+min(.99,corner.w*.5));vC=tint;vA=along;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;

// The glass: dark at its rim, then its colour, and white in its middle, as the drawing has it. Grey glass without a current.
const FRAG = `precision highp float;uniform float time,run,many,loop,core;varying vec3 vC,vA;varying vec2 vQ;flat varying vec4 vS;flat varying float vP;void main(){
float layer=floor(vS.w),much=fract(vS.w)*2.,d=length(vQ-vec2(clamp(vQ.x,0.,vS.x),0.)),px=fwidth(d),r=max(vS.y,px*.9),on=smoothstep(0.,.14,time-vA.x);
if(layer<.5){float k=clamp(1.-max(0.,abs(d-vS.z)-r)/${SHINE.toFixed(2)},0.,1.);gl_FragColor=vec4(vC,min(.85,much*(.46*k*k+.34*k*k*k*k*k*k))*on);return;}
if(layer<1.5){float w=r+max(${INK.toFixed(3)},px);gl_FragColor=vec4(mix(vec3(.05,.045,.08),vC*.20,on),smoothstep(w+px*.6,w-px*.6,d));return;}
if(layer<2.5){gl_FragColor=vec4(mix(vec3(.24,.26,.36),vC*.62,on),smoothstep(r+px*.6,r-px*.6,d));return;}
if(layer<3.5){float w=r*.80;gl_FragColor=vec4(mix(vec3(.44,.48,.61),vC,on),smoothstep(w+r*.12+px*.5,w-r*.12-px*.5,d));return;}
float w=r*.42;vec4 c=vec4(mix(vec3(.80,.84,.94),mix(vC,vec3(1.),core*(1.-.49*max(0.,vC.r-vC.b))),on),smoothstep(w+r*.16+px*.5,w-r*.16-px*.5,d));
if(vA.y>-.5){float far=loop/many,s=(mix(vA.y,vA.z,vQ.x/max(vS.x,.001))-run*vP*step(vA.x,1e6))/far+.5,lead=step(mod(floor(s+.001),many),.5),u=(fract(s)-.5)*far;
vec2 q=vec2(u*.8,d)/(r*mix(.84,1.16,lead));float one=length(q),ring=smoothstep(1.30,1.05,one);c=mix(c,vec4(mix(vec3(.30,.16,.05),mix(vec3(1.,.72,.26),vec3(1.,.97,.80),smoothstep(.95,.35,one)),smoothstep(1.05,.85,one)),1.),ring);}
gl_FragColor=c;}`;

/**
 * Tubes of glass that light up with the current. Without it they are grey glass with the line of a pen around them, as all that is
 * painted here. `time` is how long the current has been flowing, in seconds, and `run` how far the small lights have gone since.
 */
export class Tubes {
  readonly group = new T.Group();
  readonly #u = {
    time: { value: -1 },
    run: { value: 0 },
    many: { value: 1 },
    loop: { value: 1 },
    core: { value: CORE },
  };
  readonly #mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;

  /** `loop`: how long the whole way around is, in metres, so that the small lights meet where it closes. */
  constructor(tubes: readonly Tube[], loop: number, rounds: readonly Round[] = []) {
    this.#u.loop.value = loop;
    this.#u.many.value = Math.max(1, Math.round(loop / APART));
    this.#mesh = new T.Mesh(
      strips(tubes, rounds),
      new T.ShaderMaterial({
        uniforms: this.#u,
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    // After all the light, so that the line of the drawing stays sharp inside it.
    this.#mesh.renderOrder = 6;
    this.#mesh.frustumCulled = false;
    this.#mesh.onBeforeRender = (gl) => {
      this.#u.core.value = gl.getRenderTarget() ? 0.2 : CORE;
      this.#mesh.material.uniformsNeedUpdate = true;
    };
    this.group.add(this.#mesh);
  }
  /** How far its small lights have gone, how far they are from each other, and how many there are. */
  get lights() {
    const { run, loop, many } = this.#u;
    return { run: run.value, apart: loop.value / many.value, many: many.value };
  }
  /** `dt`: how far what flows goes on, in metres. Less than nothing: the other way around. */
  step(time: number, dt: number) {
    const loop = this.#u.loop.value * ROUNDS;
    this.#u.time.value = time;
    this.#u.run.value = (((this.#u.run.value + dt) % loop) + loop) % loop;
  }
  dispose() {
    this.#mesh.geometry.dispose();
    this.#mesh.material.dispose();
  }
}
