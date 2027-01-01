import * as T from "three";
import { type BallUniforms, MAP, place, R } from "./ball";
import { type Country, inside, type LonLat } from "./earth";
import type { Land } from "./lands";

/** How thick the piece of a large country is, in metres. A small one is thinner. */
const THICK = 0.19;
/** A part smaller than this much of the largest stays on the globe: thousands of islands are too many to lift. */
const LEAST = 0.004;
/** And one smaller than this doesn't count for how near it comes: far islands would keep Japan small. */
const COUNTS = 0.05;
/** A side longer than this, in degrees, is cut in two, so that the face is bent like the globe. */
const BEND = 2.5;
/** From how many points the light goes up. */
const RAYS = 150;

const topVertex =
  "attribute vec3 o;varying vec3 q,n,p;void main(){q=o;n=normalize(mat3(modelMatrix)*o);vec4 v=modelMatrix*vec4(position,1.);p=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}";
const topFragment = `precision highp float;varying vec3 q,n,p;uniform sampler2D face;uniform float own,rim;uniform vec3 at,sun;${MAP}
void main(){vec3 O=normalize(q);vec2 t=ll(O);vec2 dx=dFdx(t),dy=dFdy(t);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);float K=smoothstep(-.25,.45,dot(normalize(n),sun)),cl=max(.2,length(O.xz));
 vec3 c=mix(textureGrad(map,t,dx,dy).rgb,vec3(1.,.80,.38),.50);vec2 l=vec2(t.x*360.-180.,t.y*180.-90.);
 c=mix(c,texture2D(face,(l-at.xy)/at.z).rgb,own);c*=mix(vec3(.80,.76,.90),vec3(1.12,1.07,.98),K);
 float px=length(vec2(dx.x*cl,dy.y*.5))+.0002;float e=0.;for(int i=0;i<12;i++){float a=float(i)*.5236;e+=IN(t+vec2(cos(a)/cl,sin(a)*2.)*max(.0009*rim,px*(.8+1.4*rim)),dx,dy);}
 gl_FragColor=vec4(mix(vec3(1.,.98,.88),c,smoothstep(8.4,11.6,e)),1.);}`;
const sideVertex =
  "attribute vec3 o;attribute float d;varying float e;varying vec3 n;void main(){e=d;n=normalize(mat3(modelMatrix)*o);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}";
// Grass at the edge, and under it the earth in layers.
const sideFragment =
  "varying float e;varying vec3 n;uniform vec3 sun;void main(){vec3 c=mix(vec3(.55,.66,.30),mix(vec3(.80,.56,.31),vec3(.47,.29,.20),smoothstep(.2,1.,e)),step(.13,e));c*=mix(1.,.86,step(.5,fract(e*3.3)));c*=mix(.62,1.12,smoothstep(-.4,.7,dot(normalize(n),sun)));gl_FragColor=vec4(c,1.);}";

const shape = (all: Record<string, [values: number[], wide: number]>) => {
  const g = new T.BufferGeometry();
  for (const [name, [values, wide]] of Object.entries(all))
    g.setAttribute(name, new T.Float32BufferAttribute(values, wide));
  return g;
};
/** The parts that rise, each with the holes in it, such as Lesotho in South Africa. */
export function partsOf(rings: readonly LonLat[][]) {
  const parts: { ring: T.Vector2[]; holes: T.Vector2[][]; as: LonLat[]; counts: boolean }[] = [];
  let largest = 0;
  for (const as of rings) {
    const ring = as.map(([a, b]) => new T.Vector2(a, b));
    const area = Math.abs(T.ShapeUtils.area(ring));
    largest ||= area;
    if (area < largest * LEAST) continue;
    const around = as[0] && parts.find((p) => inside(as[0] as LonLat, p.as));
    if (around) around.holes.push(ring);
    else parts.push({ ring, holes: [], as, counts: area >= largest * COUNTS });
  }
  return parts;
}

/** A country as a piece of its own. It stands in its own middle, and turned like the globe it fits into its place. */
export class Piece {
  readonly group = new T.Group();
  /** From its middle, as one goes there from the middle of the globe. */
  readonly up: T.Vector3;
  /** How large it is, in metres, and how thick next to a large one. */
  readonly size: number;
  readonly thin: number;
  readonly own = { value: 0 };
  readonly #top: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #side: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  #edge: T.Vector3[] = [];
  readonly beam: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly light = { value: 0 };

  /** `blank` is worn as long as the face isn't here. */
  constructor(country: Country, uniforms: BallUniforms, land: Land | undefined, blank: T.Texture) {
    this.up = place(country.at);
    const parts = partsOf(country.rings);
    const all = parts.filter((p) => p.counts).flatMap((p) => p.as.map(place));
    this.size = 2 * R * Math.max(...all.map((p) => p.distanceTo(this.up)));
    this.thin = Math.min(1, this.size / 1.1);
    const thick = THICK * this.thin;
    const { up } = this;

    const [P, O]: [number[], number[]] = [[], []];
    const put = (to: number[], v: T.Vector3) => to.push(v.x, v.y, v.z);
    const cut = (a: T.Vector2, b: T.Vector2, c: T.Vector2, n: number) => {
      const long = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)];
      const most = Math.max(...long);
      if (most < BEND || n > 9) {
        for (const q of [a, b, c]) {
          const s = place([q.x, q.y]);
          put(O, s);
          put(P, s.multiplyScalar(R * 1.004).addScaledVector(up, -R));
        }
        return;
      }
      const [x, y, z] = (
        [
          [a, b, c],
          [b, c, a],
          [c, a, b],
        ] as const
      )[long.indexOf(most) as 0 | 1 | 2];
      const half = x.clone().add(y).multiplyScalar(0.5);
      cut(x, half, z, n + 1);
      cut(half, y, z, n + 1);
    };
    for (const { ring, holes } of parts) {
      const points = [...ring, ...holes.flat()];
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(ring, holes) as [number, number, number][]) {
        const three = [points[a], points[b], points[c]] as [T.Vector2, T.Vector2, T.Vector2];
        cut(...three, 0);
      }
    }
    const [p2, o2, d2]: [number[], number[], number[]] = [[], [], []];
    for (const { ring, holes } of parts)
      for (const line of [ring, ...holes]) {
        const way = T.ShapeUtils.isClockWise(line) === (line === ring) ? -1 : 1;
        for (let i = 0; i < line.length; i++) {
          const [f, g] = [line[i], line[(i + 1) % line.length]] as [T.Vector2, T.Vector2];
          const [a, b] = [place([f.x, f.y]), place([g.x, g.y])];
          const out = b.clone().sub(a).cross(up).normalize().multiplyScalar(way);
          for (const [s, d] of [
            [a, 0],
            [a, 1],
            [b, 1],
            [a, 0],
            [b, 1],
            [b, 0],
          ] as const) {
            put(
              p2,
              s
                .clone()
                .multiplyScalar(R * 1.004 - d * thick)
                .addScaledVector(up, -R),
            );
            put(o2, out);
            d2.push(d);
          }
        }
      }
    const face = land?.face;
    this.#top = new T.Mesh(
      shape({ position: [P, 3], o: [O, 3] }),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: {
          ...uniforms,
          face: { value: blank },
          at: { value: new T.Vector3(face?.west ?? 0, face?.south ?? 0, face?.side ?? 1) },
          own: this.own,
          // A small country comes nearer, so its white edge is thinner on the map.
          rim: { value: this.thin },
        },
        vertexShader: topVertex,
        fragmentShader: topFragment,
      }),
    );
    this.#side = new T.Mesh(
      shape({ position: [p2, 3], o: [o2, 3], d: [d2, 1] }),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms,
        vertexShader: sideVertex,
        fragmentShader: sideFragment,
      }),
    );
    this.group.add(this.#top, this.#side);

    // Light from the empty place to the piece: it is the same country, only nearer.
    const first = parts[0]?.as ?? [];
    const step = Math.max(1, Math.floor(first.length / RAYS));
    this.#edge = first.filter((_, i) => i % step === 0).map(place);
    const n = this.#edge.length * 6;
    const beam = new T.BufferGeometry();
    beam.setAttribute("position", new T.BufferAttribute(new Float32Array(n * 3), 3));
    beam.setAttribute(
      "a",
      new T.BufferAttribute(
        Float32Array.from({ length: n }, (_, i) => [0, 1, 1, 0, 1, 0][i % 6] ?? 0),
        1,
      ),
    );
    this.beam = new T.Mesh(
      beam,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { on: this.light },
        vertexShader:
          "attribute float a;varying float e;void main(){e=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying float e;uniform float on;void main(){gl_FragColor=vec4(1.,.96,.80,on*mix(.15,.035,e));}",
      }),
    );
    this.beam.frustumCulled = false;
    this.beam.renderOrder = 5;
  }
  /** Its own face has come. */
  wear(face: T.Texture) {
    const u = this.#top.material.uniforms.face;
    if (u) u.value = face;
  }
  get blank() {
    return this.#top.material.uniforms.face?.value as T.Texture;
  }
  /** The light goes from the globe to where the piece is now. */
  shine(globe: T.Object3D) {
    this.beam.visible = this.light.value > 0.01;
    if (!this.beam.visible) return;
    globe.updateMatrixWorld(true);
    this.group.updateMatrixWorld(true);
    const foot = R - THICK * this.thin * 0.9;
    const low = this.#edge.map((e) => globe.localToWorld(e.clone().multiplyScalar(R)));
    const high = this.#edge.map((e) =>
      this.group.localToWorld(e.clone().multiplyScalar(foot).addScaledVector(this.up, -R)),
    );
    const at = this.beam.geometry.getAttribute("position") as T.BufferAttribute;
    let i = 0;
    for (let q = 0; q < low.length; q++) {
      const n = (q + 1) % low.length;
      for (const v of [low[q], high[q], high[n], low[q], high[n], low[n]])
        if (v) at.setXYZ(i++, v.x, v.y, v.z);
    }
    at.needsUpdate = true;
  }
  dispose() {
    this.group.removeFromParent();
    this.beam.removeFromParent();
    for (const m of [this.#top, this.#side, this.beam]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
