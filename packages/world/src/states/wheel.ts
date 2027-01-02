import * as T from "three";
import { FINGERS, Hands, newHold, type Side } from "../characters/hands";
import type { Bend } from "../characters/motion";
import type { Doer, Doing } from "../characters/strike";
import { HOUR } from "./light";
import { WHEEL } from "./place";
import type { Stands } from "./stand";
import type { Now } from "./valley";

/** How far the wheel goes round for one mark of heat. */
const STEP = Math.PI / 6;

/** What the wheel is now. Whoever turns it writes here, and the hands follow. */
export interface Turned {
  /** How many marks it was turned to, with what lies between them. */
  marks: number;
  /** How many marks there are in the lantern in its middle, and how brightly they burn. */
  heat: number;
  lit: number;
  /** From 0, nobody holds it, to 1. */
  held: number;
}

/** The lantern of the heat in the middle of the big wheel, and the way that the wheel goes round. */
export class Wheel {
  readonly group = new T.Group();
  readonly #hub: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #stands: Stands;
  readonly #turn: T.IUniform<number>;
  readonly #o: Turned;

  constructor(stands: Stands, now: Now, o: Turned) {
    this.#o = o;
    this.#stands = stands;
    this.#turn = now.turn;
    const { high, night, time } = now;
    const vertexShader =
      "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
    // Twelve marks stand around the light. They don't go round with the wheel, so that one can count them.
    this.#hub = new T.Mesh(
      new T.PlaneGeometry(0.86, 0.86),
      new T.ShaderMaterial({
        transparent: true,
        uniforms: { heat: { value: 0 }, lit: { value: 1 }, wakes: { value: 0 }, high, night, time },
        vertexShader,
        fragmentShader: `varying vec2 q;uniform float heat,lit,wakes,time;${HOUR}
void main(){vec2 p=(q-.5)*2.;float r=length(p),a=atan(p.x,p.y)/6.2831853;a=fract(a+1./24.)*12.;float k=floor(a),w=(fract(a)-.5)*6.2831853/12.*r;
float on=smoothstep(k,k+.35,heat),mark=smoothstep(.052,.040,length(vec2(w,max(0.,abs(r-.475)-.050))));
float ink=smoothstep(.086,.070,length(vec2(w,max(0.,abs(r-.475)-.050))));
float rim=smoothstep(.030,.020,abs(r-.655)),rink=smoothstep(.055,.045,abs(r-.655)),glass=smoothstep(.66,.645,r);
float warm=clamp(heat/12.,0.,1.)*lit;vec3 c=hour(mix(vec3(.13,.11,.17),vec3(.34,.24,.20),smoothstep(.6,.1,r)));
c=mix(c,vec3(1.,.72,.30),warm*(.35+.65*smoothstep(.40,.05,r)));float ball=smoothstep(.255,.240,r);
c=mix(c,hour(vec3(.10,.07,.12)),smoothstep(.285,.270,r)*(1.-ball));c=mix(c,mix(hour(vec3(.55,.52,.56)),mix(vec3(1.,.70,.26),vec3(1.,.97,.80),smoothstep(.22,.02,r)),min(1.,warm*3.)),ball);
c=mix(c,vec3(.07,.05,.10),ink*(1.-mark));c=mix(c,mix(hour(vec3(.42,.38,.42)),mix(vec3(1.,.78,.32),vec3(1.,.96,.74),smoothstep(.04,.0,abs(w))),on),mark);
c=mix(c,vec3(.06,.04,.09),rink);c=mix(c,hour(mix(vec3(.55,.32,.12),vec3(1.,.80,.42),smoothstep(-.5,.7,p.y-p.x*.3))),rim);
float body=max(glass,rink),glow=(exp(-max(0.,r-.62)*9.)*warm*.55+exp(-r*2.6)*wakes*min(1.,warm*2.5)*.95)*smoothstep(1.,.6,r);c=mix(c,vec3(1.,.97,.80),exp(-r*5.5)*wakes*min(1.,warm*3.)*.9);gl_FragColor=vec4(mix(vec3(1.,.74,.36),c,body),max(body,glow));}`,
      }),
    );
    this.group.position.set(WHEEL.x, WHEEL.y, WHEEL.z);
    this.#hub.position.z = 0.03;
    this.#hub.renderOrder = 2;
    this.group.add(this.#hub);
  }
  step() {
    const { marks, heat, lit } = this.#o;
    this.#turn.value = marks * STEP;
    this.#stands.wheel.rotation.z = -marks * STEP;
    // The further one turns, the more of the heat in the lantern wakes, and the sun on the wheel with it.
    const wakes = Math.min(1, Math.max(0, marks / 12));
    this.#stands.fire.value = (heat / 12) * lit * (0.7 + 1.1 * wakes);
    this.#stands.sunny.value = wakes;
    const u = this.#hub.material.uniforms;
    if (u.heat) u.heat.value = heat;
    if (u.lit) u.lit.value = lit;
    if (u.wakes) u.wakes.value = wakes;
  }
  dispose() {
    this.#hub.geometry.dispose();
    this.#hub.material.dispose();
  }
}

/**
 * On which ring of the wheel each hand is, where on it, and how far they go along before they let go. Whoever turns it
 * stands beside its middle, so the left holds the inner ring and the right the one around the lantern, both before the chest.
 */
const HANDS: Record<Side, { ring: number; at: number; off: number }> = {
  Left: { ring: 0.8 * WHEEL.r, at: 3.0, off: 0.5 },
  Right: { ring: 0.4 * WHEEL.r, at: 2.75, off: 0 },
};
const GOES = 0.95;
const THICK = 0.016;
/** Both hands turn the wheel: each goes along with it, lets go, and takes it again further back. */
export class Turns implements Doing {
  /** Where whoever turns it stands. */
  readonly feet = new T.Vector3();
  readonly look: [number, number] = [0, 0];
  readonly #o: Doer;
  readonly #t: Turned;
  readonly #hands: Hands;
  readonly #holds = { Left: newHold(), Right: newHold() };

  constructor(o: Doer, t: Turned) {
    this.#o = o;
    this.#t = t;
    this.#hands = new Hands(o.body, o.tall);
    o.motion.over = this;
  }
  get ease() {
    return 1 - this.#t.held;
  }
  pose(bend: Bend) {
    const { held, marks } = this.#t;
    const lean = Math.sin(marks * STEP * 1.6) * 4;
    bend("Hips", 7, lean * 0.4, 0, held);
    bend("LeftUpLeg", -16, 4, 3, held);
    bend("LeftLeg", 16, 0, 0, held);
    bend("RightUpLeg", 10, -5, -4, held);
    bend("RightLeg", 12, 0, 0, held);
    bend("Spine", 6, lean, 0, held);
    bend("Spine1", 4, lean, 0, held);
    this.look[1] = -6 * held;
  }
  hold() {
    const { held, marks } = this.#t;
    const { body, counted } = this.#o;
    body.group.getWorldPosition(this.feet);
    counted?.out(this.feet);
    if (held <= 0) return;
    for (const side of ["Left", "Right"] as const) {
      const w = side === "Left" ? 1 : -1;
      const h = this.#holds[side];
      const k = (((marks * STEP) / GOES + HANDS[side].off) % 1) + 0;
      // It goes along with the wheel for most of the time, and comes back through the air.
      const back = Math.max(0, (k - 0.78) / 0.22);
      const along = k < 0.78 ? k / 0.78 : 1 - back;
      const { ring, at } = HANDS[side];
      const a = at + GOES * 0.39 * (1 - 2 * along);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const off = 0.09 * Math.sin(Math.PI * back);
      // Seen from before the wheel, where the body looks away from us: its left is where x is less.
      h.at.set(WHEEL.x + c * ring, WHEEL.y + s * ring, WHEEL.z + off + (side === "Right" ? 0.05 : 0));
      counted?.in(h.at);
      const rod = new T.Vector3(-s, c, 0);
      if (rod.y < 0) rod.negate();
      h.palm.set(c * 0.25, s * 0.25, -1).normalize();
      // The knuckles look up and a little in, across the ring.
      h.along
        .set(w * 0.35, 0.75, -0.55)
        .addScaledVector(rod, -0.55 * rod.y)
        .normalize();
      h.elbow.set(-w * 0.95, -0.5, 0.2).normalize();
      h.from = [0.078, 0.004, 0.026];
      this.#hands.hold(side, h, held);
      const shut = held * (1 - 0.55 * Math.sin(Math.PI * back));
      for (const f of FINGERS) this.#hands.wrap(side, f, h.at, rod, THICK, shut);
      this.#hands.lay(side, [0.62, 0.36, 0.7], [0.7, -0.35, 0.62], shut);
    }
  }
  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
  }
}
