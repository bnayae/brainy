import * as T from "three";
import { type At, type Joint, type Part, type Rig, rigs, type Who } from "./rigs";

/**
 * Somebody painted who lives: the chest breathes, the weight goes from one leg to the other, the head turns with a face
 * that has depth, the eyes blink and look somewhere, and the arms turn in their joints. All of it is one painting, cut and
 * bent, so that it stays as it was painted.
 */
export interface Pose {
  /** The head: to our right (1) or our left (-1), up (1) or down (-1), and leaning to a side, in radians. */
  turn: number;
  nod: number;
  lean: number;
  /** How far the lids are closed, and where the eyes look, from -1 to 1. */
  lid: number;
  look: At;
  /** From 0 to 1: how full the chest is. Which leg bears the weight, from -1 to 1. */
  breath: number;
  weight: number;
  /** How far each joint is turned, in radians, clockwise as one sees it. */
  joints: Readonly<Record<string, number>>;
}
const soft = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Where a point of the body is in this pose. Nothing of it tears: all goes over softly from one to the next. */
export function bodyAt(rig: Rig, pose: Pose, [x0, y0]: At): [x: number, y: number] {
  const { head, chest, hips, feet } = rig;
  let [x, y] = [x0, y0];
  // The head turns around the neck, and what is nearer to us in it goes further than what is behind.
  const w = soft(head.collar, head.chin, y0);
  if (w > 0) {
    const [dx, dy] = [(x0 - head.at[0]) / head.half[0], (y0 - head.at[1]) / head.half[1]];
    const deep = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
    x += w * head.half[0] * (0.125 * pose.turn * deep + 0.02 * pose.turn);
    y -= w * head.half[1] * (0.075 * pose.nod * deep + 0.015 * pose.nod);
    const a = pose.lean * w;
    const [px, py] = [x - head.neck[0], y - head.neck[1]];
    x = head.neck[0] + px * Math.cos(a) - py * Math.sin(a);
    y = head.neck[1] + px * Math.sin(a) + py * Math.cos(a);
  }
  // The chest gets wider, and carries the shoulders and the head up.
  const [cx, cy] = [(x0 - chest.at[0]) / chest.half[0], (y0 - chest.at[1]) / chest.half[1]];
  const wide = Math.exp(-(cx * cx * 0.5 + cy * cy * 1.4));
  x += pose.breath * cx * wide * chest.half[0] * 0.03;
  y -= pose.breath * chest.half[1] * 0.034 * soft(hips, chest.at[1] - chest.half[1] * 0.6, y0);
  // The hips go to the leg that bears the weight. The feet stay, and the shoulders come back over them.
  const long = feet - hips;
  const up = soft(feet, hips, y0) - 0.55 * soft(hips, head.collar, y0);
  x += pose.weight * long * 0.021 * up;
  return [x, y];
}
/** Where a point of a part is: turned in its joints, from the last to the first, and carried by the body. */
export function partAt(rig: Rig, pose: Pose, part: Part, at: At): [x: number, y: number] {
  const first = part.joints[0];
  if (!first) return bodyAt(rig, pose, at);
  let [x, y] = at;
  for (let i = part.joints.length - 1; i >= 0; i--) {
    const { name, at: o, along, over } = part.joints[i] as Joint;
    const far = (at[0] - o[0]) * along[0] + (at[1] - o[1]) * along[1];
    const a = (pose.joints[name] ?? 0) * soft(over[0], over[1], far);
    const [px, py] = [x - o[0], y - o[1]];
    x = o[0] + px * Math.cos(a) - py * Math.sin(a);
    y = o[1] + px * Math.sin(a) + py * Math.cos(a);
  }
  const [bx, by] = bodyAt(rig, pose, first.at);
  return [x + bx - first.at[0], y + by - first.at[1]];
}

const vertexShader =
  "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
// `eyes`: the middle of each and half of its width and height, in the picture. The lid comes down over the eye with the skin
// that is above it, and with a dark edge.
const fragmentShader = `uniform sampler2D map;uniform vec3 dim;uniform vec4 eyes[2];uniform float lid,skin,tone;uniform vec2 look;varying vec2 v;
void main(){vec2 p=v;float edge=0.,over=0.,dark=1.;vec3 cover=vec3(0.);
 for(int i=0;i<2;i++){vec2 q=(v-eyes[i].xy)/eyes[i].zw;float r=dot(q,q),open=sqrt(max(0.,1.-q.x*q.x));
  if(abs(q.x)<1.05&&abs(q.y)<1.5){p-=look*eyes[i].zw*vec2(.2,.12)*smoothstep(1.,.35,r);
   float low=open*(1.-1.62*lid);
   if(lid>.01){float ring=smoothstep(1.12,.62,sqrt(r)),shut=q.y>low?1.:smoothstep(.6,.85,lid);cover=texture2D(map,vec2(v.x,eyes[i].y+eyes[i].w*(skin+.12*q.y))).rgb*vec3(1.05,.86,.77);
    over=ring*shut;dark=tone*mix(1.,.82,smoothstep(-.1,.95,q.y));}
   edge=max(edge,smoothstep(.24,.0,abs(q.y-low+.05))*smoothstep(1.02,.7,abs(q.x))*smoothstep(.04,.25,lid));}}
 vec4 c=texture2D(map,p);if(c.a<.01)discard;c.rgb=mix(mix(c.rgb,cover*dark,over),vec3(.05,.02,.015),edge*.8);gl_FragColor=vec4(c.rgb*dim,c.a);
 #include <colorspace_fragment>
}`;
const STEP = 17;

export class Person {
  readonly rig: Rig;
  /** One unit high, and its feet are at its lowest edge. */
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  pose: Pose = { turn: 0, nod: 0, lean: 0, lid: 0, look: [0, 0], breath: 0, weight: 0, joints: {} };
  readonly #points: { at: At; part: Part | null }[] = [];
  readonly #own: { dispose(): void }[];

  constructor(who: Who, map: T.Texture, dim: T.Color) {
    const rig = rigs[who];
    this.rig = rig;
    const [wide, high] = rig.size;
    const [W, H] = rig.sheet;
    const uv: number[] = [];
    const faces: number[] = [];
    const lay = (part: Part | null) => {
      const [x0, y0, x1, y1] = part ? part.from : ([0, 0, wide, high] as const);
      const [ax, ay] = part ? part.at : [0, 0];
      const [nx, ny] = [Math.ceil((x1 - x0) / STEP), Math.ceil((y1 - y0) / STEP)];
      const from = this.#points.length;
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i <= nx; i++) {
          const [x, y] = [((x1 - x0) * i) / nx, ((y1 - y0) * j) / ny];
          this.#points.push({ at: [x0 + x, y0 + y], part });
          uv.push((ax + x) / W, 1 - (ay + y) / H);
          if (!i || !j) continue;
          const c = from + j * (nx + 1) + i;
          const [b, d] = [c - 1, c - nx - 1];
          faces.push(d - 1, b, d, b, c, d);
        }
    };
    lay(null);
    for (const part of rig.parts) lay(part);
    const g = new T.BufferGeometry();
    const at = new T.BufferAttribute(new Float32Array(this.#points.length * 3), 3);
    at.setUsage(T.DynamicDrawUsage);
    g.setAttribute("position", at);
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(faces);
    const eyes = rig.eyes.map(
      ({ at: [x, y], half: [a, b] }) => new T.Vector4(x / W, 1 - y / H, a / W, b / H),
    );
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        map: { value: map },
        dim: { value: dim },
        eyes: { value: eyes },
        lid: { value: 0 },
        skin: { value: rig.lids.from },
        tone: { value: rig.lids.tone },
        look: { value: new T.Vector2() },
      },
      vertexShader,
      fragmentShader,
    });
    this.mesh = new T.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.#own = [g, m];
    this.bends();
  }
  /** Bends the painting into the pose it has now. */
  bends() {
    const { rig, pose } = this;
    const [wide, high] = rig.size;
    const at = this.mesh.geometry.getAttribute("position") as T.BufferAttribute;
    this.#points.forEach((p, i) => {
      const [x, y] = p.part ? partAt(rig, pose, p.part, p.at) : bodyAt(rig, pose, p.at);
      at.setXYZ(i, (x - wide / 2) / high, 1 - y / high, 0);
    });
    at.needsUpdate = true;
    const u = this.mesh.material.uniforms as { lid: { value: number }; look: { value: T.Vector2 } };
    u.lid.value = pose.lid;
    u.look.value.set(...pose.look);
  }
  dispose() {
    this.mesh.removeFromParent();
    for (const o of this.#own) o.dispose();
  }
}
