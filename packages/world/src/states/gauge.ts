import * as T from "three";
import { HOUR, ink, LIT, NOISE } from "./light";
import { BRASS, bar, joined, VERTEX } from "./stand";
import type { Now } from "./valley";

/** How wide the glass is, and how far its frame goes over it. */
const [GLASS, OVER] = [0.13, 0.16];

/** A pipe of glass on the tower of the dam, held by brass. The water in it stands as high as the lake behind, so one sees how much is there. */
export class Gauge {
  readonly group = new T.Group();
  readonly #marks = new T.Group();
  readonly #now: Now;
  readonly #high: number;
  readonly #brass: T.ShaderMaterial;
  readonly #line: T.ShaderMaterial;
  #many = 0;

  constructor([x, z]: readonly [number, number], turn: number, low: number, top: number, now: Now) {
    this.#now = now;
    this.#high = top - low;
    const fire = { value: 0 };
    const uniforms = { ...now, fire, from: { value: low }, size: { value: this.#high } };
    this.#brass = new T.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: BRASS });
    this.#line = new T.ShaderMaterial({ uniforms, side: T.BackSide, ...ink("vec3(.10,.06,.11)", 0.016) });
    const add = (g: T.BufferGeometry) =>
      this.group.add(new T.Mesh(g, this.#brass), new T.Mesh(g, this.#line));
    const end = (y: number) => [
      new T.CylinderGeometry(GLASS + 0.05, GLASS + 0.05, 0.12, 24).translate(0, y, 0),
      new T.CylinderGeometry(GLASS + 0.085, GLASS + 0.085, 0.045, 24).translate(0, y, 0),
    ];
    // Two thin rods hold its ends together, and the marks stand on the right one.
    add(
      joined([
        ...end(-OVER / 2),
        ...end(this.#high + OVER / 2),
        bar([0.24, -OVER / 2, 0], [0.24, this.#high + OVER / 2, 0], 0.03),
        bar([-0.24, -OVER / 2, 0], [-0.24, this.#high + OVER / 2, 0], 0.03),
        bar([-0.24, -OVER / 2, 0], [0.24, -OVER / 2, 0], 0.03),
        bar([-0.24, this.#high + OVER / 2, 0], [0.24, this.#high + OVER / 2, 0], 0.03),
      ]),
    );
    const glass = new T.CylinderGeometry(GLASS, GLASS, this.#high + 0.06, 28, 1, true);
    const pipe = new T.Mesh(
      glass.translate(0, this.#high / 2, 0),
      new T.ShaderMaterial({
        uniforms,
        vertexShader: VERTEX,
        fragmentShader: `varying vec3 vN,vP,vO;uniform float level,time,from,size;${HOUR}${NOISE}${LIT}void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vP);float y=(vP.y-from)/size,face=clamp(dot(n,e),0.,1.),up=level+.006*sin(vO.x*40.+time*3.),in_=step(y,up)*step(.004,level);
vec3 glass=mix(vec3(.34,.38,.56),vec3(.12,.13,.25),smoothstep(.15,.8,face)),w=mix(vec3(.05,.36,.58),vec3(.30,.80,.95),smoothstep(.1,.85,face+.25*(vn(vec2(vO.x*9.,y*14.-time*.6))-.5)));w+=vec3(.25,.35,.35)*smoothstep(.72,.80,vn(vec2(vO.x*26.,y*52.-time*1.6)));
vec3 c=mix(glass,w,in_);c=mix(c,vec3(.92,1.,1.),smoothstep(.022,.010,abs(y-up))*step(.004,level));c=mix(hour(c),c,.5*in_);c+=vec3(1.,.97,.90)*smoothstep(.90,.99,dot(reflect(-e,n),normalize(vec3(-.55,.12,.80))))*.6;c*=mix(.55,1.,smoothstep(.0,.35,face));gl_FragColor=vec4(c,1.);}`,
      }),
    );
    this.group.add(pipe, this.#marks);
    this.group.position.set(x, low, z);
    this.group.rotation.y = turn;
  }
  /** As many marks as the dam is high. */
  step() {
    const many = this.#now.marks.value;
    if (many === this.#many) return;
    this.#clear();
    this.#many = many;
    const g = joined(
      Array.from({ length: many }, (_, i) => {
        const y = ((i + 1) / many) * this.#high;
        return bar([0.15, y, 0.02], [0.36, y, 0.02], 0.026);
      }),
    );
    this.#marks.add(new T.Mesh(g, this.#brass), new T.Mesh(g, this.#line));
  }
  #clear() {
    for (const m of this.#marks.children) (m as T.Mesh).geometry.dispose();
    this.#marks.clear();
  }
  dispose() {
    this.#clear();
    for (const m of this.group.children)
      if (m instanceof T.Mesh) {
        m.geometry.dispose();
        m.material.dispose();
      }
  }
}
