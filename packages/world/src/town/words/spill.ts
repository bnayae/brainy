import * as T from "three";
import { DEG, Happens, lerp, own, pool, type Stand, soft } from "./happens";
import type { Shelf } from "./models";

/** How high the glass is, and how wide at its foot and at its rim, in metres. */
const TALL = 0.58;
const FOOT = 0.245 * TALL;
const RIM = 0.335 * TALL;
/** How high the stool is. */
const STOOL = 0.72;

/** A glass of milk on a stool. Somebody tips it over. */
export class Spill extends Happens {
  readonly runs = 0.47;
  readonly #stool = this.thing("stool", STOOL);
  readonly #full = this.thing("full", TALL);
  readonly #empty = this.thing("empty", TALL);
  readonly #turns = new T.Group();
  readonly #u = {
    from: { value: new T.Vector3() },
    to: { value: new T.Vector3() },
    head: { value: 0 },
    tail: { value: 0 },
    t: { value: 0 },
    pale: this.gone,
  };
  readonly #milk = own(
    new T.CylinderGeometry(1, 1, 1, 10, 24, true).translate(0, 0.5, 0),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: this.#u,
      // It leaves the rim to the side and falls faster and faster, thinner on its way.
      vertexShader: `uniform vec3 from,to;uniform float head,tail,t;varying float a,s;
void main(){s=mix(tail,head,position.y);float w=(.062-.03*s+.009*sin(s*17.-t*13.)+.05*smoothstep(.93,1.,s))*smoothstep(0.,.04,head-tail);
 vec3 p=mix(from,to,vec3(s,s*s,s));a=position.x*.7+position.z*.5;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p+vec3(position.x*w,0.,position.z*w),1.);}`,
      fragmentShader: `uniform float pale;varying float a,s;void main(){vec3 c=mix(vec3(.8,.84,.93),vec3(1.,.995,.97),smoothstep(-.35,-.15,a));gl_FragColor=vec4(mix(c,vec3(.62),pale*.6),1.);}`,
    }),
  );
  readonly #pool = pool("milk", this.gone, this.#u.t);

  constructor() {
    super();
    this.#milk.frustumCulled = false;
    this.#pool.mesh.position.set(0.55, 0.02, 0.12);
    this.#turns.add(this.#full.mesh, this.#empty.mesh);
    this.group.add(this.#turns, this.#milk, this.#pool.mesh);
  }
  override lay(shelf: Shelf) {
    super.lay(shelf);
    for (const m of [this.#full, this.#empty]) m.mesh.position.x = -FOOT;
    this.#stool.mesh.scale.set(0.89, 1, 0.89);
  }
  stands(many: number): readonly Stand[] {
    return many > 1
      ? [
          [-0.44, -0.66],
          [0.36, -0.66],
        ]
      : [[-0.14, -0.66]];
  }
  hand(which: number, to: T.Vector3) {
    if (this.much > 0.8) return null;
    to.set(-FOOT + (which ? 0.02 : -RIM * 0.95), TALL * 0.74, which ? -RIM * 0.95 : -0.05);
    return to.applyMatrix4(this.#turns.matrixWorld);
  }
  protected moves() {
    const k = this.much;
    const turn = 62 * soft(k, 0, 0.3) + 31 * soft(k, 0.58, 0.8);
    const shakes = this.edge ? 2.6 * Math.sin(this.t * 5.2) * (0.5 + 0.5 * Math.sin(this.t * 1.7)) : 0;
    const x = lerp(this.edge ? 0.24 : 0.1, -0.06, soft(k, 0.1, 0.8));
    this.#turns.position.set(x, STOOL, 0);
    this.#turns.rotation.z = -DEG * (turn + (turn < 1 ? shakes : 0));
    this.#full.mesh.visible = k < 0.74;
    this.#empty.mesh.visible = !this.#full.mesh.visible;
    const [s, c] = [Math.sin(turn * DEG), Math.cos(turn * DEG)];
    const out = RIM - FOOT;
    const u = this.#u;
    u.from.value.set(x + out * c + TALL * s - 0.02, STOOL - out * s + TALL * c + 0.01, 0);
    u.to.value.set(x + TALL * 0.92 + 0.14, 0.02, 0.06);
    u.head.value = soft(k, 0.16, 0.32);
    u.tail.value = soft(k, 0.72, 0.94);
    u.t.value = this.t;
    const much = 1.1 * soft(k, 0.24, 1) ** 0.6;
    this.#pool.much.value = much;
    this.#pool.mesh.visible = much > 0.01;
    this.#milk.visible = u.head.value - u.tail.value > 0.01;
  }
}
