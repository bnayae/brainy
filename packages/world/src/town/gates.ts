import * as T from "three";
import { crossingOf, type Ready } from "../ways";
import { type Crossing, seenFrom } from "./crossings";
import type { GateSpot, PlaceData } from "./data";
import type { TownPlace } from "./places";

/** How far in front of a gate one comes to it, in metres. */
export const BEFORE = 2.15;
/** Half of how wide and of how deep a ring of steel is. */
export const RING = { wide: 1.81, deep: 0.24 };
/** What lies on the ground and isn't a picture is this far to each side, in metres. */
const LIES = 1.3;
/** All that leads from a place to another one, in the order of its gates, as it stands on the ground. */
export function crossingsOf(
  gates: readonly GateSpot[],
  lying: TownPlace["lying"],
  ways: readonly Ready[],
): Crossing[] {
  return gates.map((g): Crossing => {
    const way = ways.find((w) => w.to === g.to && !w.sleeps);
    if (way) return crossingOf(way);
    const { to, x, z, turn, own } = g;
    if (own) return { to, x, z, turn, ...own, light: "along" };
    if (!g.lies) return { to, x, z, turn, ...RING, light: "along" };
    const [wide, deep] = lying?.to === to ? [lying.wide / 2, lying.deep / 2] : [LIES, LIES];
    // It lies behind the point where one comes to it.
    return {
      to,
      x: x - Math.sin(turn) * deep,
      z: z - Math.cos(turn) * deep,
      turn,
      wide,
      deep,
      light: "around",
    };
  });
}
/** How quickly the picture in a ring opens and closes, when one goes round it. */
const TURNS = 9;
/** The colour of the light of a crossing, by the place it leads to. */
export const lights: Record<string, string> = {
  square: "#ffb25e",
  times: "#5fb6ff",
  fractions: "#ff8fb0",
  geometry: "#ffe15a",
  harbour: "#7fd6e8",
  biology: "#6df0a8",
  languages: "#ffb070",
  countries: "#8fd0ff",
  chemistry: "#ff6d9a",
  roofs: "#7fa8ff",
  stage: "#c98bff",
  fields: "#a6e06a",
  forge: "#ff8a3c",
  mosaic: "#ffa04a",
  rain: "#8fd6ff",
  physics: "#ffe08a",
  sea: "#ffb35c",
  winds: "#9fe7ff",
  body: "#ff8f78",
  vessel: "#ff8a4a",
  math: "#9fdcea",
  mirrors: "#ffbe7a",
  race: "#5fe8ff",
};

/**
 * What is seen through a gate: the place it leads to, as if it were really there. Every point of the opening asks where
 * the way from the eye through it ends up on a far picture of that place. At the edge the picture melts into light.
 */
const through = {
  vertex: `attribute float edge;varying float vE;varying vec3 vP,vWay;uniform vec3 eye;
void main(){vE=edge;vP=position;vWay=position-eye;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragment: `precision highp float;varying float vE;varying vec3 vP,vWay;uniform sampler2D view;uniform vec3 glow;uniform float time,near,middle,come,here,side;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){
 if(vE>here*1.04)discard;
 vec2 at=vP.xy+vWay.xy*(5./max(.8,abs(vWay.z)));
 // From the other side left and right change places, and the street stays as it is.
 at.x*=side;
 float a=atan(vP.y-middle,vP.x),wave=vn(vec2(a*2.2+3.,vE*3.-time*.5))*.6+vn(vec2(a*6.,vE*7.-time*.9))*.4;
 vec2 uv=.5+vec2(at.x,at.y-middle-.7)/vec2(17.6,9.9);uv+=(wave-.5)*.03*smoothstep(.55,1.,vE);
 vec3 c=texture2D(view,1.-abs(1.-mod(uv,2.))).rgb;
 // Until its picture is here, there is light in it.
 c=mix(glow*(.42+.24*wave),c,come);
 float rim=smoothstep(.80,1.02,vE+(wave-.5)*.26);
 c=mix(c,glow,rim*(.66+.2*near));c*=1.+.10*near;c=mix(c,mix(glow,vec3(1.),.6),smoothstep(.955,1.,vE+(wave-.5)*.08)*(.55+.35*near));
 gl_FragColor=vec4(c,1.);}`,
};

/** The gates of a place that are rings: what one sees through them, from both sides. The rings themselves are painted parts. */
export class Gates {
  readonly group = new T.Group();
  readonly #o: PlaceData;
  /** By the number of the gate. */
  readonly #views: (T.Mesh<T.BufferGeometry, T.ShaderMaterial> | undefined)[] = [];
  #near: number[] = [];
  /** How much of its picture is there. Less than 0: not known yet, and then it doesn't come or go before one's eyes. */
  #here: number[] = [];
  /** The gate that someone is on the way to, or -1. It shines as if one stood there. */
  called = -1;

  /** `others`: the gates that are something else than a ring (ways/). They have no opening here. */
  constructor(o: PlaceData, others: (to: string) => boolean = () => false) {
    this.#o = o;
    const { middle, reach } = o.hole;
    // Rings of points from the middle to the edge, a little under the steel.
    const RINGS = [0, 0.55, 0.8, 1];
    const at: number[] = [];
    const edge: number[] = [];
    const index: number[] = [];
    const n = reach.length;
    for (const k of RINGS)
      reach.forEach((r, i) => {
        const a = (i / n) * Math.PI * 2;
        const far = (r + 0.06) * k;
        at.push(Math.cos(a) * far, middle + Math.sin(a) * far, 0);
        edge.push(k);
      });
    for (let k = 0; k < RINGS.length - 1; k++)
      for (let i = 0; i < n; i++) {
        const [a, b] = [k * n + i, k * n + ((i + 1) % n)];
        index.push(a, a + n, b, b, a + n, b + n);
      }
    o.gates.forEach((gate, i) => {
      // What lies on the ground has no opening.
      if (gate.lies || gate.own) return;
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
      g.setAttribute("edge", new T.Float32BufferAttribute(edge, 1));
      g.setIndex(index);
      const colour = new T.Color().setStyle(lights[gate.to] ?? "#ffffff", T.LinearSRGBColorSpace);
      const mesh = new T.Mesh(
        g,
        new T.ShaderMaterial({
          side: T.DoubleSide,
          uniforms: {
            view: { value: null },
            come: { value: 0 },
            glow: { value: colour },
            time: { value: 0 },
            near: { value: 0 },
            here: { value: 1 },
            side: { value: 1 },
            middle: { value: middle },
            eye: { value: new T.Vector3() },
          },
          vertexShader: through.vertex,
          fragmentShader: through.fragment,
        }),
      );
      mesh.position.set(gate.x, 0, gate.z);
      mesh.rotation.y = gate.turn;
      mesh.updateMatrixWorld(true);
      this.#views[i] = mesh;
      this.group.add(mesh);
      mesh.visible = !others(gate.to);
    });
    this.#near = o.gates.map(() => 0);
    this.#here = o.gates.map(() => -1);
  }
  /** The picture of the place behind a gate. It comes after the place itself, so that one can play sooner. */
  show(to: string, view: T.Texture) {
    this.#o.gates.forEach((g, i) => {
      const u = this.#views[i]?.material.uniforms.view;
      if (g.to === to && u) u.value = view;
    });
  }
  /** A point in front of a gate. Less than 0: behind it. */
  spot(i: number, far = BEFORE): [number, number] {
    const g = this.#o.gates[i];
    if (!g) return [0, 0];
    return [g.x + Math.sin(g.turn) * far, g.z + Math.cos(g.turn) * far];
  }
  /** `who`: where the player is. `calm`: less motion. */
  step(dt: number, inside: number, eye: T.Vector3, who: Pick<Crossing, "x" | "z">, calm: boolean) {
    this.#views.forEach((m, i) => {
      const gate = this.#o.gates[i];
      if (!m || !gate) return;
      const u = m.material.uniforms as Record<string, T.IUniform>;
      const near = this.#near[i] ?? 0;
      this.#near[i] = near + ((i === inside || i === this.called ? 1 : 0) - near) * (1 - Math.exp(-dt * 7));
      if (u.near) u.near.value = this.#near[i];
      if (u.come && u.view?.value) u.come.value = calm ? 1 : Math.min(1, u.come.value + dt * 1.6);
      if (u.time && !calm) u.time.value += dt;
      // Between the eye and the player it is an empty ring: one sees who just came out of it.
      const [ours, theirs] = [eye, who].map(({ x, z }) => seenFrom(gate, x, z)[1] > 0);
      const to = ours === theirs ? 1 : 0;
      const here = this.#here[i] ?? 1;
      const now =
        calm || here < 0 || Math.abs(to - here) < 0.01
          ? to
          : here + (to - here) * (1 - Math.exp(-dt * TURNS));
      this.#here[i] = now;
      if (u.here) u.here.value = now;
      if (u.side) u.side.value = ours ? 1 : -1;
      if (u.eye) m.worldToLocal((u.eye.value as T.Vector3).copy(eye));
    });
  }
  dispose() {
    for (const m of this.#views) {
      if (!m) continue;
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
