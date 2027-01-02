import * as T from "three";
import type { Doing } from "../characters/strike";
import { Breaker, type Breaks } from "./breaker";
import { Far } from "./far";
import { hammer, LONG } from "./hammer";
import { at, block, chance, colour, contact, type Kit, type Look, soft } from "./kit";
import type { Blow } from "./swing";
import { Swing } from "./swing";
import type { Show, Way, WayKind } from "./way";

/**
 * To the street of the fractions: a round shop window, and a hammer that hangs beside it. Every blow takes a quarter of
 * the glass away, two eighths that lie across from each other, and the other street is behind them.
 */
const [HIGH, R, N] = [1.33, 1.14, 8];
const TURN = Math.PI * 2;
/** The parts in the order that they go, two for each blow. */
const ORDER = [0, 4, 2, 6, 1, 5, 3, 7];
const PAIR = Array.from({ length: N }, (_, i) => Math.floor(ORDER.indexOf(i) / 2));
const LATE = Array.from({ length: N }, (_, i) => 0.08 + (ORDER.indexOf(i) % 2) * 0.07);
/** The middle of each part, as an angle. */
const MIDS = Array.from({ length: N }, (_, i) => ((i + 0.5) / N) * TURN + Math.PI / 2);
const HOOK = [-1.5, 1.36, 0.245] as const;
const STAND = [-0.56, 0.74] as const;
/** From here the hand reaches the hammer. */
const TAKE = [-1.69, 0.72] as const;
/** How long one blow is, in seconds, and when in it the hammer lands. */
const [BLOW, LANDS] = [0.98, 0.56];
/** Who has a robot stands here. The robot stands there, and comes this far when it strikes. */
const ASIDE = [-0.84, 0.86] as const;
const [BOT, BOT_HITS] = [
  [0.56, 1.0],
  [0.33, 0.62],
] as const;
/** How long it takes until the robot is there, and until it is light again. */
const [BUILDS, LEAVES] = [0.5, 0.35];
/** How much quicker everything is for whoever is in a hurry. */
const QUICK = 1.6;
/** How long a part falls until it is only light. */
const FALLS = 0.95;

class Window implements Way {
  readonly group = new T.Group();
  readonly #hammer: T.Mesh;
  readonly #glows = { value: 0 };
  readonly #warm = { value: 0 };
  readonly #cracked = { value: -0.2 };
  readonly #parts: T.IUniform<T.Matrix4[]> = {
    value: Array.from({ length: N }, () => new T.Matrix4()),
  };
  readonly #gone: T.IUniform<number[]> = { value: Array(N).fill(0) };
  readonly #pegs: T.IUniform<number[]> = { value: Array(N).fill(0) };
  readonly #open = { value: 0 };
  readonly #lit = { value: 0 };
  readonly #spill;
  readonly #dust;
  readonly #last;
  /** When each blow landed. */
  #struck: number[] = [];
  /** 0: the hammer hangs there. 1: it is being taken. 2: it is carried. 3: it has turned to light. */
  #at: 0 | 1 | 2 | 3 = 0;
  #since = 0;
  /** How far the blow is, in seconds. Less than 0: none. */
  #blows = -1;
  #mends = 0;
  #t = 0;
  readonly #left = new T.Vector3();
  readonly #blow: Blow & Breaks = {
    hangs: new T.Vector3(),
    lands: new T.Vector3(),
    there: 0,
    shut: 0,
    hook: 1,
    up: 0,
    fall: 0,
    back: 0,
    stands: new T.Vector3(),
    strikes: new T.Vector3(),
    built: 0,
    gone: 0,
    blow: 0,
  };
  #swing: Swing | null = null;
  /** Who has a robot takes no hammer. */
  #robot: Breaker | null = null;

  constructor(kit: Kit, far: Far) {
    const teal: Look = { map: kit.picture("plank"), size: [2.4, 2.4], tint: "#3c6470" };
    const stone: Look = { map: kit.picture("cream"), size: [2.9, 0.235], tint: "#a79f9c" };
    const brass: Look = { tint: "#7a4f30", metal: 0.8 };
    const front = new T.Shape(
      [
        [-1.56, 0.02],
        [1.56, 0.02],
        [1.56, 2.72],
        [-1.56, 2.72],
      ].map(([a, b]) => new T.Vector2(a, b)),
    );
    const round = new T.Path();
    round.absarc(0, HIGH, R + 0.05, 0, TURN, true);
    front.holes.push(round);
    const it = kit.solid();
    it.add(
      new T.ExtrudeGeometry(front, { depth: 0.16, bevelEnabled: false, curveSegments: 32 }),
      teal,
      [0, 0, -0.1],
      0.008,
    );
    for (const x of [-1.5, 1.5]) it.add(block(0.2, 2.62, 0.16, 0.025), teal, [x, 1.33, 0.09]);
    for (const y of [2.62, 0.12]) it.add(block(2.8, 0.05, 0.05, 0.015), teal, [0, y, 0.09], 0.006);
    it.add(block(3.3, 0.14, 0.34, 0.03), stone, [0, 0.07, 0.06]);
    it.add(new T.TorusGeometry(R + 0.05, 0.062, 10, 72), brass, [0, HIGH, 0.07], 0.01);
    // The hammer hangs by its head on two pegs of the post, as high as a hand.
    it.add(block(0.2, 0.3, 0.03, 0.02), brass, [HOOK[0], HOOK[1] - 0.05, HOOK[2] - 0.075], 0.006);
    for (const x of [-0.05, 0.05])
      it.add(
        new T.CylinderGeometry(0.011, 0.011, 0.17, 8).rotateX(Math.PI / 2),
        brass,
        [HOOK[0] + x, HOOK[1] - 0.082, HOOK[2] - 0.02],
        0.004,
      );
    // Eight pegs on the ring, one where each part ends. They light up as the parts go.
    const peg: Look = {
      tint: "#7a4f30",
      metal: 0.8,
      uniforms: { pegs: this.#pegs },
      more: "own+=vec3(1.,.70,.35)*pegs[int(floor(vU.x+.5))];",
    };
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TURN + Math.PI / 2;
      const g = new T.SphereGeometry(0.05, 12, 8);
      const uv = g.getAttribute("uv");
      for (let k = 0; k < uv.count; k++) uv.setX(k, i);
      it.add(g, peg, [Math.cos(a) * (R + 0.05), HIGH + Math.sin(a) * (R + 0.05), 0.125], 0.008);
    }
    this.group.add(it.build(), at(contact(3.5, 0.9), 0, 0.012, 0.35));

    this.group.add(this.#glass(kit));
    // The other street is always behind it. The wall around it is lit from there.
    this.group.add(
      at(
        kit.pane(
          new T.CircleGeometry(R + 0.02, 48),
          `${Far.glsl}void main(){float r=length(vO.xy)/${R.toFixed(3)};gl_FragColor=vec4(see(vec2(0.))+glow*smoothstep(.72,1.,r)*.30*(1.-open*.5),1.);}`,
          { ...far.uniforms, glow: { value: colour("#ffd9a0") }, open: this.#open },
        ),
        0,
        HIGH,
        -0.02,
      ),
    );
    const deep = kit
      .solid()
      .add(
        new T.CylinderGeometry(R + 0.03, R + 0.03, 0.2, 48, 1, true),
        { map: kit.picture("plank"), tint: "#8b7a70", glow: "#7a5a3a", glows: this.#lit },
        [0, HIGH, 0, Math.PI / 2],
        0,
      );
    this.#spill = kit.spill(1.05, 4.2, "#ffc27a");
    this.#spill.mesh.position.z = 0.25;
    // What a part turns into: light that rises. And so does the hammer, in the end.
    this.#dust = kit.sparks(150, this.#rises, "#ffcf8a", 0.06);
    this.#last = kit.sparks(70, this.#leaves, "#ffcf8a", 0.05);
    this.#hammer = hammer(kit, this.#glows);
    this.group.add(deep.build(), this.#spill.mesh, this.#dust.mesh, this.#last.mesh, this.#hammer);
    this.#hang();
  }

  /** The glass: eight parts, all of one shape, drawn in one go. */
  #glass(kit: Kit) {
    const at: number[] = [];
    const part: number[] = [];
    const index: number[] = [];
    const STEPS = 10;
    for (let i = 0; i < N; i++) {
      const first = at.length / 3;
      at.push(0, 0, 0);
      part.push(i);
      for (let k = 0; k <= STEPS; k++) {
        const a = ((i + k / STEPS) / N) * TURN + Math.PI / 2;
        at.push(Math.cos(a) * R, Math.sin(a) * R, 0);
        part.push(i);
        if (k) index.push(first, first + k, first + k + 1);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setAttribute("part", new T.Float32BufferAttribute(part, 1));
    g.setIndex(index);
    const mesh = kit.pane(
      g,
      `varying float vG;void main(){if(vG>.995)discard;vec2 q=vO.xy/${R.toFixed(3)};vec3 c=texture2D(inside,q*.46+.5).rgb;c*=vec3(.92,.74,.66)*(.62+.25*warm);
 float g1=smoothstep(.03,.0,abs(fract(q.x*.55+q.y*.42+.12)-.5)-.13)*.5+smoothstep(.02,.0,abs(fract(q.x*.55+q.y*.42+.40)-.5)-.035)*.5;c=mix(c,vec3(.62,.70,.88),.10+.20*g1);
 float r=length(q),a=atan(q.y,q.x),k=(a-1.5707963)/6.2831853*8.,d=abs(fract(k+.5)-.5)*r*.785;
 float runs=smoothstep(cracked+.02,cracked-.02,r+.06*(vn(vec2(floor(k+.5)*3.,1.))-.5)),w=.006+.010*(1.-r),line=smoothstep(w,w*.25,d)*runs;
 c=mix(c,mix(vec3(1.),glow,.35)*1.25,line);c+=glow*exp(-d*34.)*runs*.55*(.8+.2*sin(time*7.+r*9.));c=mix(c,vec3(.09,.06,.12),smoothstep(.965,.985,r));
 float br=smoothstep(vG*1.35-.35,vG*1.35,vn(q*7.+3.));vec3 light=mix(glow,vec3(1.),.35);float edge=smoothstep(.06,.0,min(d,min(1.-r,1.)));
 c=mix(c,mix(c,light,.55)+light*edge*.9,smoothstep(0.,.22,vG));if(vG>.02&&br<.02)discard;
 gl_FragColor=vec4(c,mix(1.,.62,smoothstep(0.,.25,vG))*(1.-smoothstep(.6,1.,vG)));}`,
      {
        inside: { value: kit.picture("shelves") },
        glow: { value: colour("#ffb866") },
        warm: this.#warm,
        cracked: this.#cracked,
        parts: this.#parts,
        gone: this.#gone,
      },
      {
        transparent: true,
        depthWrite: false,
        vertexShader: `attribute float part;uniform mat4 parts[${N}];uniform float gone[${N}];varying float vG;varying vec3 vP,vO,vN;varying vec2 vU;void main(){int i=int(part+.5);vO=position;vU=position.xy;vN=vec3(0.,0.,1.);vG=gone[i];vec4 w=modelMatrix*parts[i]*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      },
    );
    mesh.position.set(0, HIGH, 0.05);
    mesh.renderOrder = 4;
    // The parts fall out of its bounds.
    mesh.frustumCulled = false;
    return mesh;
  }
  /** For how long a part has been falling. Less than 0: it hasn't. */
  #falling(i: number, t: number) {
    const from = this.#struck[PAIR[i] ?? 0];
    return from === undefined ? -1 : t - from - (LATE[i] ?? 0);
  }
  #rises = (i: number, t: number): [number, number, number, number] => {
    const k = i % N;
    const q = this.#falling(k, t) - 0.12;
    if (q < 0 || q > 1.8) return [0, -9, 0, 0];
    const r = Math.sqrt(chance(i, 2)) * R * 0.9;
    const m = (MIDS[k] ?? 0) + (chance(i, 3) - 0.5) * 0.7;
    return [
      Math.cos(m) * r + (chance(i, 4) - 0.5) * 0.5 * q,
      HIGH + Math.sin(m) * r - 0.35 * q + 0.3 * q * q * (0.6 + chance(i, 5)),
      0.12 + q * (0.25 + 0.35 * chance(i, 6)),
      soft(0, 0.15, q) * soft(1.75, 0.5, q),
    ];
  };
  #leaves = (i: number, t: number): [number, number, number, number] => {
    const q = t - this.#since - 0.15 - chance(i, 4) * 0.12;
    if (this.#at !== 3 || q < 0 || q > 1) return [0, -9, 0, 0];
    const wide = 0.2 + 0.5 * q;
    const { x, y, z } = this.#left;
    return [
      x + (chance(i) - 0.5) * wide,
      y + (chance(i, 2) - 0.4) * 0.3 + 0.5 * q * q,
      z + (chance(i, 3) - 0.5) * wide,
      soft(0, 0.1, q) * (1 - q),
    ];
  };

  act(o: Parameters<NonNullable<Way["act"]>>[0]) {
    const { helper } = o;
    this.#robot = helper ? new Breaker({ ...o, helper }, this.#blow) : null;
    this.#swing = helper ? null : new Swing(o, this.#blow);
    return (this.#robot ?? this.#swing) as Doing;
  }
  lead(s: Show) {
    if (this.#robot) return ASIDE;
    if (this.#struck.length === 4 || s.hurry) return STAND;
    return this.#at === 2 ? STAND : this.#at === 3 ? null : TAKE;
  }
  ready() {
    return this.#struck.length === 4 && this.#t - (this.#struck[3] ?? 0) > 0.55;
  }
  #go(to: 0 | 1 | 2 | 3) {
    this.#at = to;
    this.#since = this.#t;
  }
  #hang() {
    this.#hammer.position.set(HOOK[0], HOOK[1] - LONG, HOOK[2]);
    this.#hammer.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI);
    this.#hammer.scale.setScalar(1);
  }

  /** What the player does with the hammer now. */
  #play(s: Show) {
    const b = this.#blow;
    const { t, who } = s;
    const near = (p: readonly [number, number]) => Math.hypot(who.x - p[0], who.z - p[1]) < 0.09;
    const done = this.#struck.length === 4;
    if (this.#at === 0 && s.acts && !done && !s.hurry && near(TAKE)) this.#go(1);
    if (this.#at === 1 && t - this.#since > 0.62) this.#go(2);
    // Someone took over, or it is all done: the hammer turns to light, as the parts do.
    const over = !s.acts || (s.hurry && this.#at === 1) || (done && t - (this.#struck[3] ?? 0) > 0.75);
    if ((this.#at === 1 || this.#at === 2) && over && this.#blows < 0) this.#go(3);
    // It hangs there again once nobody looks for it.
    if (this.#at === 3 && t - this.#since > 1.3 && !done && !s.hurry) this.#go(0);
    if (this.#at === 0 && !this.#swing) return;

    const q = t - this.#since;
    if (this.#at === 2 && this.#blows < 0 && !done && s.acts && near(STAND))
      if (s.load >= (this.#struck.length + 1) / 4 - 0.002)
        // A blow for each quarter that has come.
        this.#blows = 0;
    this.#strikes(s);
    b.there =
      this.#at === 1 ? soft(0, 0.42, q) : this.#at === 2 ? 1 : this.#at === 3 ? 1 - soft(0.25, 0.8, q) : 0;
    b.shut = this.#at === 1 ? soft(0.38, 0.55, q) : 1;
    b.hook = this.#at === 1 ? 1 : this.#at === 2 ? 1 - soft(0, 0.45, q) : 0;
    this.group.localToWorld(b.hangs.set(...HOOK));
    this.group.localToWorld(b.lands.set(0, HIGH, 0.055));
  }
  /** One blow, if there is one now. */
  #strikes(s: Show) {
    const b = this.#blow;
    if (this.#blows >= 0) {
      const was = this.#blows;
      this.#blows += s.dt * (s.hurry ? QUICK : 1);
      if (was < LANDS && this.#blows >= LANDS) {
        // For whoever is in a hurry one blow takes all that is left.
        const left = s.hurry ? 4 - this.#struck.length : 1;
        for (let i = 0; i < left; i++) this.#struck.push(s.t + i * 0.05);
      }
      if (this.#blows > BLOW) this.#blows = -1;
    }
    const a = this.#blows < 0 ? -9 : this.#blows - LANDS;
    b.up = a < -LANDS ? 0 : soft(-LANDS, -0.18, a);
    b.fall = a < -0.15 ? 0 : Math.min(1, ((a + 0.15) / 0.15) ** 1.7);
    b.back = soft(0.07, BLOW - LANDS, a);
  }
  /** What his robot does, which needs nobody to hold anything. 1: it is being built. 2: it is there. 3: it is light again. */
  #sends(s: Show) {
    const b = this.#blow;
    const { t, who } = s;
    const done = this.#struck.length === 4;
    const q = t - this.#since;
    const wanted = !!this.#robot?.free && (s.acts || s.hurry) && !done;
    if ((this.#at === 0 || (this.#at === 3 && q > 0.5)) && wanted) {
      if (s.hurry || Math.hypot(who.x - ASIDE[0], who.z - ASIDE[1]) < 0.5) this.#go(1);
    } else if (this.#at === 1 && q > BUILDS / (s.hurry ? QUICK : 1)) this.#go(2);
    if (this.#blows < 0) {
      if ((this.#at === 1 || this.#at === 2) && !wanted) this.#go(3);
      if (this.#at === 2 && s.load >= (this.#struck.length + 1) / 4 - 0.002) {
        this.#blows = 0;
        b.blow = this.#struck.length;
      }
    }
    this.#strikes(s);
    const now = t - this.#since;
    b.built = this.#at === 0 ? 0 : this.#at === 1 ? now / (BUILDS / (s.hurry ? QUICK : 1)) : 1;
    b.gone = this.#at === 3 ? Math.min(1, now / LEAVES) : 0;
    this.group.localToWorld(b.lands.set(0, HIGH, 0.055));
    this.group.localToWorld(b.stands.set(BOT[0], 0, BOT[1]));
    this.group.localToWorld(b.strikes.set(BOT_HITS[0], 0, BOT_HITS[1]));
  }
  step(s: Show) {
    const { t, near, open, calm } = s;
    this.#t = t;
    // Nobody is there any more: the glass is whole again, and the hammer waits for the next one.
    if (near < 0.02 && (this.#struck.length || this.#at)) {
      this.#struck = [];
      this.#blows = -1;
      this.#mends = 1;
      this.#go(0);
    }
    if (this.#robot) this.#sends(s);
    else this.#play(s);
    // Whoever is in a hurry and has nothing in the hand: what is left breaks by itself, all of it at once.
    if (s.hurry && this.#struck.length < 4 && this.#blows < 0 && !this.#robot && !(this.#at === 2 && s.acts))
      while (this.#struck.length < 4) this.#struck.push(t + (this.#struck.length % 4) * 0.05);

    this.#warm.value = 0.5 + 0.075 * Math.sin(t * 1.7) * near;
    this.#open.value = open;
    const blows = this.#struck.length;
    this.#lit.value = blows / 4;
    this.#cracked.value = blows
      ? 1.1
      : near < 0.02
        ? -0.2
        : 0.16 * soft(0.5, 1, near) + 0.05 * Math.sin(t * 3) * near;
    this.#mends = Math.max(0, this.#mends - s.dt * 1.4);
    for (let i = 0; i < N; i++) {
      const k = Math.max(0, this.#falling(i, t));
      const m = MIDS[i] ?? 0;
      this.#gone.value[i] = Math.max(Math.min(1, k / FALLS), this.#mends);
      const out = 0.1 * soft(0, 0.2, k);
      const fall = calm ? 0 : k;
      where.set(Math.cos(m) * out, Math.sin(m) * out - 0.95 * fall * fall, 0.32 * fall);
      tilt.setFromEuler(turn.set(0.5 * fall, 0.25 * Math.cos(m) * fall, 0.25 * (i % 2 ? 1 : -1) * fall));
      this.#parts.value[i]?.compose(where, tilt, ONE);
      const mine = this.#falling(ORDER[i] ?? 0, t);
      this.#pegs.value[ORDER[i] ?? 0] = 0.18 * near + 1.1 * soft(0.1, 0.6, mine);
    }
    this.#spill.power = 0.1 * near + (0.62 * blows) / 4 + 0.1 * open;
    const last = this.#struck.at(-1);
    this.#dust.step(t, s.pixels, !calm && last !== undefined && t - last < 2.2);
    this.#last.step(t, s.pixels, !calm && !this.#robot && this.#at === 3 && t - this.#since < 1.4);
    this.#hold(t);
  }
  /** The hammer: on its hook, in the hand, or turning to light. */
  #hold(t: number) {
    const h = this.#hammer;
    const q = t - this.#since;
    const mine = this.#at === 0 || this.#robot ? 0 : this.#at === 1 ? soft(0.42, 0.6, q) : 1;
    const leaves = this.#at === 3 && !this.#robot;
    this.#glows.value = leaves ? 1.6 * soft(0, 0.2, q) : 0;
    if (leaves && q > 0.35) return h.scale.setScalar(0.001);
    this.#hang();
    if (mine > 0 && this.#swing) {
      const grip = this.group.worldToLocal(this.#swing.grip.clone());
      const turned = this.group.getWorldQuaternion(new T.Quaternion()).invert().multiply(this.#swing.turn);
      h.position.lerp(grip, mine);
      h.quaternion.slerp(turned, mine);
    }
    if (leaves) {
      h.scale.setScalar(Math.max(0.001, 1 - soft(0.15, 0.33, q)));
      this.#left.copy(h.position).y += 0.12;
    }
  }
}
const where = new T.Vector3();
const turn = new T.Euler();
const tilt = new T.Quaternion();
const ONE = new T.Vector3(1, 1, 1);

export const kind: WayKind = {
  pictures: ["plank", "cream", "shelves"],
  light: "#ffc98a",
  hole: [HIGH, R],
  stand: STAND,
  tall: { from: [-0.14, 1.9, 5.55], to: [0, 1.42, -0.5], fov: 60 },
  wide: { from: [-0.35, 1.75, 4.6], to: [0, 1.42, -0.5], fov: 44 },
  beyond: 3.2,
  // The blows themselves take their time.
  least: 0.3,
  stops: [[0, -0.02, 1.62, 0.22, 2.7]],
  // The hammer that hangs beside it, and the glass that it breaks.
  tool: {
    name: "לשבור את החלון",
    drawing:
      "M11.700 3.100l7.400 7.400-3.600 3.600-7.400-7.400zM10.900 9.500l-7.300 7.300a1.900 1.900 0 0 0 2.700 2.700l7.300-7.300M19.500 14.700l2 1.200M17.400 16.800l.900 2.300",
  },
  sign: [0, 0, 0.55],
  step: (k, [x, z]) => {
    const far = z + (-3.2 - z) * k;
    return {
      x: x * (1 - soft(0, 0.45, k)),
      // Over the stone at its foot.
      y: 0.16 * soft(0.5, 0.25, far) * soft(-0.9, -0.3, far),
      z: far,
    };
  },
  build: (kit, far) => new Window(kit, far),
};
