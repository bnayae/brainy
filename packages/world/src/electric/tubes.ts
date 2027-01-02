import * as T from "three";

type Point = readonly [number, number, number];
/** One tube of glass: through which points, its colour, and how far the current has come when it gets there, in metres. */
export interface Tube {
  points: readonly Point[];
  colour: string;
  from: number;
  /** How fast the light runs in it, next to a wire. 0: all of it at once. */
  quick?: number;
  r?: number;
  /** How strong the light around it is. What is made of many short tubes has one round light instead (`Round`). */
  halo?: number;
}
/** One soft light around something round. */
export interface Round {
  at: Point;
  r: number;
  colour: string;
  from: number;
  halo?: number;
}
const SIDES = 6;
/** How far its light is seen around it, in metres. */
const SHINE = 0.42;

/** The light around the tubes: a strip for each, that turns to whoever looks, with round ends. */
function around(tubes: readonly Tube[], rounds: readonly Round[]): T.BufferGeometry {
  const a: number[] = [];
  const b: number[] = [];
  const corner: number[] = [];
  const tint: number[] = [];
  const along: number[] = [];
  const index: number[] = [];
  const add = (p: Point, q: Point, colour: string, much: number, r: number, from: number, to: number) => {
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
      along.push(x ? to : from);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const { points, colour, from, quick = 1, halo = 1 } of tubes) {
    let far = from;
    for (let k = 1; k < points.length; k++) {
      const [p, q] = [points[k - 1] as Point, points[k] as Point];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * quick;
      if (halo) add(p, q, colour, halo, 0, far, far + long);
      far += long;
    }
  }
  for (const { at, r, colour, from, halo = 1 } of rounds) add(at, at, colour, halo, r, from, from);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(a, 3));
  g.setAttribute("end", new T.Float32BufferAttribute(b, 3));
  g.setAttribute("corner", new T.Float32BufferAttribute(corner, 3));
  g.setAttribute("tint", new T.Float32BufferAttribute(tint, 3));
  g.setAttribute("along", new T.Float32BufferAttribute(along, 1));
  g.setIndex(index);
  return g;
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
  for (const { points, colour: paint, from, quick = 1, r = 0.035 } of tubes) {
    const tint = new T.Color(paint).convertLinearToSRGB();
    let far = from;
    for (let k = 1; k < points.length; k++) {
      a.set(...(points[k - 1] as Point));
      b.set(...(points[k] as Point));
      d.subVectors(b, a);
      const long = d.length();
      d.normalize();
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
          along.push(far + end * long * quick);
        }
      for (let i = 0; i < SIDES; i++) {
        const j = (i + 1) % SIDES;
        index.push(first + i, first + SIDES + j, first + j, first + i, first + SIDES + i, first + SIDES + j);
      }
      far += long * quick;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("out3", new T.Float32BufferAttribute(out, 3));
  g.setAttribute("tint", new T.Float32BufferAttribute(colour, 3));
  g.setAttribute("along", new T.Float32BufferAttribute(along, 1));
  g.setIndex(index);
  return g;
}
const VERT =
  "attribute vec3 out3,tint;attribute float along;varying vec3 vN,vE,vC;varying float vA;void main(){vec4 w=modelMatrix*vec4(position,1.);vN=mat3(modelMatrix)*out3;vE=cameraPosition-w.xyz;vC=tint;vA=along;gl_Position=projectionMatrix*viewMatrix*w;}";
const ON = `uniform float front,run,still;varying vec3 vN,vE,vC;varying float vA;
float lit(){return smoothstep(.25,-.05,vA-front);}
float beat(){return still>.5?0.:pow(.5+.5*cos((vA-run)*2.1),14.);}`;

/**
 * Tubes of glass that light up as the current comes to them. Without it they are grey glass with the line of a pen around them, as
 * all that is painted here. `front` is how far the current has come, in metres, and `run` how far it has flowed since.
 */
export class Tubes {
  readonly group = new T.Group();
  readonly light: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #u = { front: { value: -1 }, run: { value: 0 }, still: { value: 0 } };

  constructor(tubes: readonly Tube[], still: boolean, rounds: readonly Round[] = []) {
    this.#u.still.value = still ? 1 : 0;
    const glass = new T.Mesh(
      shape(tubes),
      new T.ShaderMaterial({
        uniforms: this.#u,
        vertexShader: VERT,
        fragmentShader: `precision highp float;${ON}void main(){float n=max(0.,dot(normalize(vN),normalize(vE))),on=lit();
vec3 grey=mix(vec3(.09,.09,.15),mix(vec3(.38,.42,.55),vec3(.72,.77,.90),smoothstep(.72,.97,n)),smoothstep(.20,.46,n));
vec3 c=mix(vC*.82,mix(vC,vec3(1.),.72),smoothstep(.45,.92,n));c=mix(c,vec3(1.),beat()*.7);c=mix(vC*.34,c,smoothstep(.10,.34,n));
gl_FragColor=vec4(mix(grey,c,on),1.);}`,
      }),
    );
    this.light = new T.Mesh(
      around(tubes, rounds),
      new T.ShaderMaterial({
        uniforms: this.#u,
        vertexShader: `attribute vec3 end,corner,tint;attribute float along;varying vec3 vC,vN,vE;varying vec2 vQ;varying float vA,vL,vR;void main(){
vec3 a=(modelMatrix*vec4(position,1.)).xyz,b=(modelMatrix*vec4(end,1.)).xyz,d=b-a,e=cameraPosition-mix(a,b,.5);float l=length(d),w=${SHINE.toFixed(2)}+corner.z;
vec3 o=l>.001?d/l:normalize(cross(vec3(0.,1.,0.),e)),s=normalize(cross(o,e));float x=mix(-w,l+w,corner.x);
vec3 p=a+o*x+s*corner.y*w+normalize(e)*.05;vQ=vec2(x,corner.y*w);vL=l;vR=corner.z;vC=tint;vA=along;vN=vE=vec3(0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader: `precision highp float;${ON}varying vec2 vQ;varying float vL,vR;void main(){float d=abs(length(vQ-vec2(clamp(vQ.x,0.,vL),0.))-vR*.85),k=max(0.,1.-d/${SHINE.toFixed(2)});gl_FragColor=vec4(vC*(k*k*k*.50+k*k*.08)*lit(),1.);}`,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      }),
    );
    this.light.renderOrder = 4;
    this.light.frustumCulled = false;
    this.group.add(glass, this.light);
  }
  /** `dt`: how far what flows goes on, in metres. */
  step(front: number, dt: number) {
    this.#u.front.value = front;
    this.#u.run.value = (this.#u.run.value + dt) % (2 * Math.PI * 100);
    this.light.visible = front > 0;
  }
  dispose() {
    for (const o of this.group.children)
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
  }
}
