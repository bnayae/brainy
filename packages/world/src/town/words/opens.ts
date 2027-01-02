import * as T from "three";
import { falling } from "../../rain/sky";
import { Many } from "./goods";
import { Happens, lerp, own, pool, QUAD, type Stand, soft, springs } from "./happens";
import type { Shelf } from "./models";

const HIGH = 0.6;
/** A box that cannot keep still. Once it is open balloons come out. */
export class Open extends Happens {
  readonly runs = 0.36;
  override readonly lasts = 2.8;
  readonly #box = this.thing("crate", HIGH);
  readonly #lid = this.thing("lid", 0.86, "x");
  readonly #balloons = new Many(3);
  readonly #light = { much: { value: 0 }, pale: this.gone };
  readonly #glow = own(
    new T.PlaneGeometry(1.5, 1.1).translate(0, 0.55, 0),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: this.#light,
      vertexShader: QUAD,
      fragmentShader:
        "uniform float much,pale;varying vec2 q;void main(){float x=abs(q.x-.5)*2.,w=mix(.5,1.,q.y);float a=smoothstep(w,w*.3,x)*(1.-q.y)*(1.-q.y);a*=.75+.25*sin(q.x*40.+sin(q.x*13.)*3.);gl_FragColor=vec4(1.,.83,.42,a*much*(1.-pale));}",
    }),
  );

  constructor() {
    super();
    this.#glow.position.y = HIGH * 0.86;
    this.#glow.renderOrder = 3;
    this.group.add(this.#glow, this.#balloons.mesh);
  }
  override lay(shelf: Shelf) {
    super.lay(shelf);
    const shape = shelf.shapes.get("balloon");
    if (shape) this.#balloons.lay(shape, shelf.painting);
  }
  override clock(back: boolean) {
    return back ? ([-0.55, 1.95] as const) : ([0, 1.75] as const);
  }
  /** At the left of it, because on the right the lid comes down and the balloons go up. */
  stands(many: number): readonly Stand[] {
    return many > 1
      ? [
          [-0.62, -0.42, 0.9],
          [-0.1, -0.74, 0.2],
        ]
      : [[-0.58, -0.5, 0.7]];
  }
  hand(which: number, to: T.Vector3) {
    if (this.much > 0.46) return null;
    return to.set(-0.36, 0.03, which ? -0.24 : 0.1).applyMatrix4(this.#lid.mesh.matrixWorld);
  }
  protected moves() {
    const k = this.much;
    const waits = 1 - soft(k, 0, 0.05);
    // Something in there wants out.
    const beat = this.edge ? Math.max(0, Math.sin(this.t * 2.6)) ** 6 * waits : 0;
    const knock = beat * Math.sin(this.t * 34);
    this.#box.mesh.rotation.z = 0.035 * knock;
    const lifts = soft(k, 0.05, 0.3);
    const flies = soft(k, 0.44, 0.74);
    const pulls = this.goes ? 0.05 * Math.sin(this.t * 4.4) : 0;
    const { mesh } = this.#lid;
    mesh.position.set(
      lerp(0.02 * lifts, 0.66, flies),
      lerp(HIGH + 0.05 * beat + lifts * (0.16 + pulls), 0.4, flies) + 0.75 * Math.sin(flies * Math.PI),
      lerp(-0.02, 0.1, flies),
    );
    mesh.rotation.z = lerp(0.035 * knock + lifts * (0.3 + pulls * 2), -1.22 - 2 * Math.PI, flies);
    this.#light.much.value = lifts * (1 - 0.55 * soft(k, 0.8, 1)) * (0.9 + 0.1 * Math.sin(this.t * 5));
    this.#glow.visible = this.#light.much.value > 0.01;
    for (const [i, [x, y, size]] of (
      [
        [0.36, 1.68, 0.66],
        [0.76, 1.46, 0.56],
        [0.5, 1.2, 0.48],
      ] as const
    ).entries()) {
      const up = springs(k, 0.5 + i * 0.07, 0.86 + i * 0.07);
      const sways = Math.sin(this.t * 1.5 + i * 2.1);
      this.#balloons.put(
        i,
        [
          lerp(0, x, up) + 0.05 * sways * up,
          lerp(HIGH * 0.5, y, up) + 0.04 * Math.sin(this.t * 2 + i),
          0.02 + i * 0.03,
        ],
        sways * 0.3,
        up < 0.02 ? 0 : size * lerp(0.4, 1, soft(up, 0, 0.8)),
      );
    }
    this.#balloons.done(this.gone.value);
  }
  override dispose() {
    super.dispose();
    this.#balloons.dispose();
  }
}

/** A bear was left outside. His umbrella opens, a little too late. */
export class Rain extends Happens {
  readonly runs = 0.5;
  override readonly lasts = 3.2;
  readonly #bench = this.thing("bench", 1, "x");
  readonly #bear = this.thing("teddybear", 0.52);
  readonly #umbrella = this.thing("umbrella", 1, "x");
  readonly #cloud = this.thing("cloud", 1.08, "x");
  readonly #time = { value: 0 };
  readonly #drops = falling(this.#time, 110);
  readonly #pool = pool("water", this.gone, this.#time);

  constructor() {
    super();
    this.#drops.mesh.userData.own = true;
    this.#drops.u.size.value.set(1, 2.1, 0.7);
    // One looks at it from close by.
    this.#drops.u.near.value.set(0.5, 2);
    this.#pool.mesh.position.set(0.1, 0.02, 0.35);
    this.group.add(this.#drops.mesh, this.#pool.mesh);
  }
  override clock(back: boolean) {
    return back ? ([0, 2.05] as const) : ([-0.1, 1.42] as const);
  }
  stands(): readonly Stand[] {
    return [];
  }
  hand() {
    return null;
  }
  protected moves() {
    const k = this.much;
    this.#time.value = this.t;
    this.#bench.mesh.position.set(0, 0, -0.1);
    const wet = soft(k, 0.2, 0.4) * (1 - soft(k, 0.8, 0.9));
    this.#bear.mesh.position.set(-0.12, 0.33, 0);
    this.#bear.mesh.rotation.set(0.1 * wet, 0.2, wet * 0.05 * Math.sin(this.t * 23));
    const comes = soft(k, 0, 0.24);
    const goes = soft(k, 0.9, 1);
    const { mesh: cloud } = this.#cloud;
    cloud.visible = goes < 0.99;
    // It is dark as long as there is rain in it.
    this.#cloud.model.dark.value = 1 - soft(k, 0.8, 0.95);
    cloud.position.set(lerp(0.55, 0.24, comes) + 0.9 * goes, 1.98 + 0.04 * Math.sin(this.t * 1.4), -0.05);
    cloud.scale.setScalar(
      lerp(0.62 + (this.edge ? 0.05 * Math.sin(this.t * 2.2) : 0), 1, comes) * (1 - goes),
    );
    this.#drops.u.at.value.set(this.group.position.x + 0.14, 0, this.group.position.z + 0.05);
    this.#drops.u.much.value = soft(k, 0.18, 0.3) * (1 - soft(k, 0.86, 0.95)) * (1 - 0.7 * this.gone.value);
    this.#drops.mesh.visible = this.#drops.u.much.value > 0.02;
    const opens = springs(k, 0.72, 0.92);
    const { mesh: umbrella } = this.#umbrella;
    umbrella.position.set(lerp(0.4, 0.06, opens), lerp(0.3, 0.52, opens), lerp(0.08, -0.05, opens));
    umbrella.rotation.z = lerp(-0.22, 0.12, opens);
    umbrella.scale.set(lerp(0.17, 1, opens), 1, lerp(0.17, 1, opens));
    this.#pool.much.value = 1.02 * soft(k, 0.28, 1) ** 0.7;
    this.#pool.mesh.visible = this.#pool.much.value > 0.01;
  }
}
