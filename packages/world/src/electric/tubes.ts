import * as T from "three";

type Point = readonly [number, number, number];
/** One tube of glass: through which points, its colour, and when it lights up, in seconds. A loop comes alive all at once. */
export interface Tube {
  points: readonly Point[];
  colour: string;
  at: number;
  /** Where on the loop it begins, in metres: small lights run along it and show which way the current goes. */
  flow?: number;
  /** They run from its end to its beginning. */
  back?: boolean;
  r?: number;
  /** How strong the light around it is. What is made of many short tubes has one round light instead (`Round`). */
  halo?: number;
}
/** One soft light around something round. */
export interface Round {
  at: Point;
  r: number;
  colour: string;
  when: number;
  halo?: number;
}
const SIDES = 6;
/** How far its light is seen around it, in metres. */
const SHINE = 0.42;
/** About how far the small lights that run along a loop are from each other, in metres. */
const APART = 1.5;

/** Where no lights run. */
const NONE = -1;

/** The light around the tubes: a strip for each, that turns to whoever looks, with round ends. */
function around(tubes: readonly Tube[], rounds: readonly Round[]): T.BufferGeometry {
  const a: number[] = [];
  const b: number[] = [];
  const corner: number[] = [];
  const tint: number[] = [];
  const along: number[] = [];
  const index: number[] = [];
  const add = (
    p: Point,
    q: Point,
    colour: string,
    much: number,
    r: number,
    at: number,
    [from, to]: readonly [number, number],
  ) => {
    const c = new T.Color(colour).convertLinearToSRGB().multiplyScalar(much);
    const n = a.length / 3;
    for (const [x, y] of [
      [0, -1],
      [1, -1],
      [1, 1],
      [0, 1],
    ] as const) {
      a.push(...p);
      b.push(...q);
      corner.push(x, y, r);
      tint.push(c.r, c.g, c.b);
      along.push(at, x ? to : from);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const { points, colour, at, halo = 1, ...way } of tubes)
    for (const { p, q, from, to } of pieces(points, way))
      if (halo) add(p, q, colour, halo, 0, at, [from, to]);
  for (const { at, r, colour, when, halo = 1 } of rounds) add(at, at, colour, halo, r, when, [NONE, NONE]);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(a, 3));
  g.setAttribute("end", new T.Float32BufferAttribute(b, 3));
  g.setAttribute("corner", new T.Float32BufferAttribute(corner, 3));
  g.setAttribute("tint", new T.Float32BufferAttribute(tint, 3));
  g.setAttribute("along", new T.Float32BufferAttribute(along, 2));
  g.setIndex(index);
  return g;
}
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
/** All the tubes as one shape. */
function shape(tubes: readonly Tube[]): T.BufferGeometry {
  const at: number[] = [];
  const out: number[] = [];
  const colour: number[] = [];
  const along: number[] = [];
  const index: number[] = [];
  const [a, b, d] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const [side, up, n] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  for (const { points, colour: paint, at: when, r = 0.035, ...way } of tubes) {
    const tint = new T.Color(paint).convertLinearToSRGB();
    for (const { p, q: to, ...flows } of pieces(points, way)) {
      a.set(...p);
      b.set(...to);
      d.subVectors(b, a).normalize();
      side.crossVectors(d, Math.abs(d.y) > 0.9 ? up.set(1, 0, 0) : up.set(0, 1, 0)).normalize();
      up.crossVectors(side, d);
      // A little longer at each end, so that there is no hole at a corner.
      a.addScaledVector(d, -r * 0.7);
      b.addScaledVector(d, r * 0.7);
      const first = at.length / 3;
      for (const [end, q] of [a, b].entries())
        for (let i = 0; i < SIDES; i++) {
          const t = (i / SIDES) * 2 * Math.PI;
          n.copy(side).multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t));
          at.push(q.x + n.x * r, q.y + n.y * r, q.z + n.z * r);
          out.push(n.x, n.y, n.z);
          colour.push(tint.r, tint.g, tint.b);
          along.push(when, end ? flows.to : flows.from);
        }
      for (let i = 0; i < SIDES; i++) {
        const j = (i + 1) % SIDES;
        index.push(first + i, first + SIDES + j, first + j, first + i, first + SIDES + i, first + SIDES + j);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("out3", new T.Float32BufferAttribute(out, 3));
  g.setAttribute("tint", new T.Float32BufferAttribute(colour, 3));
  g.setAttribute("along", new T.Float32BufferAttribute(along, 2));
  g.setIndex(index);
  return g;
}
const VERT =
  "attribute vec3 out3,tint;attribute vec2 along;varying vec3 vN,vE,vC;varying vec2 vA;void main(){vec4 w=modelMatrix*vec4(position,1.);vN=mat3(modelMatrix)*out3;vE=cameraPosition-w.xyz;vC=tint;vA=along;gl_Position=projectionMatrix*viewMatrix*w;}";
const ON = `uniform float time,run,still,many;varying vec3 vN,vE,vC;varying vec2 vA;
float lit(){return smoothstep(0.,.14,time-vA.x);}
float beat(){return still>.5||vA.y<-.5?0.:pow(.5+.5*cos((vA.y-run)*many),9.);}`;

/**
 * Tubes of glass that light up with the current. Without it they are grey glass with the line of a pen around them, as all that is
 * painted here. `time` is how long the current has been flowing, in seconds, and `run` how far the small lights have gone since.
 */
export class Tubes {
  readonly group = new T.Group();
  readonly light: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #u = { time: { value: -1 }, run: { value: 0 }, still: { value: 0 }, many: { value: 1 } };
  readonly #loop: number;

  /** `loop`: how long the whole way around is, in metres, so that the small lights meet where it closes. */
  constructor(tubes: readonly Tube[], still: boolean, loop: number, rounds: readonly Round[] = []) {
    this.#loop = loop;
    this.#u.still.value = still ? 1 : 0;
    this.#u.many.value = (2 * Math.PI * Math.round(loop / APART)) / loop;
    const glass = new T.Mesh(
      shape(tubes),
      new T.ShaderMaterial({
        uniforms: this.#u,
        vertexShader: VERT,
        fragmentShader: `precision highp float;${ON}void main(){float n=max(0.,dot(normalize(vN),normalize(vE))),on=lit();
vec3 grey=mix(vec3(.09,.09,.15),mix(vec3(.38,.42,.55),vec3(.72,.77,.90),smoothstep(.72,.97,n)),smoothstep(.20,.46,n));
vec3 c=mix(vC*.80,mix(vC,vec3(1.),.58),smoothstep(.50,.95,n));c=mix(c,vec3(1.),beat()*.85);c=mix(vC*.22,c,smoothstep(.14,.40,n));
gl_FragColor=vec4(mix(grey,c,on),1.);}`,
        // After all the light, so that the line of the drawing stays sharp inside it.
        transparent: true,
      }),
    );
    glass.renderOrder = 6;
    this.light = new T.Mesh(
      around(tubes, rounds),
      new T.ShaderMaterial({
        uniforms: this.#u,
        vertexShader: `attribute vec3 end,corner,tint;attribute vec2 along;varying vec3 vC,vN,vE;varying vec2 vQ,vA;varying float vL,vR;void main(){
vec3 a=(modelMatrix*vec4(position,1.)).xyz,b=(modelMatrix*vec4(end,1.)).xyz,d=b-a,e=cameraPosition-mix(a,b,.5);float l=length(d),w=${SHINE.toFixed(2)}+corner.z;
vec3 o=l>.001?d/l:normalize(cross(vec3(0.,1.,0.),e)),s=normalize(cross(o,e));float x=mix(-w,l+w,corner.x);
vec3 p=a+o*x+s*corner.y*w+normalize(e)*.05;vQ=vec2(x,corner.y*w);vL=l;vR=corner.z;vC=tint;vA=vec2(along.x,along.y);vN=vE=vec3(0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: `precision highp float;${ON}varying vec2 vQ;varying float vL,vR;void main(){float d=abs(length(vQ-vec2(clamp(vQ.x,0.,vL),0.))-vR*.85),k=max(0.,1.-d/${SHINE.toFixed(2)});gl_FragColor=vec4(vC*(k*k*k*.42+k*k*.08)*(1.+1.1*beat())*lit(),1.);}`,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      }),
    );
    this.light.renderOrder = 4;
    this.light.frustumCulled = false;
    this.group.add(this.light, glass);
  }
  /** `dt`: how far what flows goes on, in metres. */
  step(time: number, dt: number) {
    this.#u.time.value = time;
    this.#u.run.value = (this.#u.run.value + dt) % this.#loop;
    this.light.visible = time > 0;
  }
  dispose() {
    for (const o of this.group.children)
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
  }
}
