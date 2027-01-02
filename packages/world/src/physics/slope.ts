import * as T from "three";
import { block } from "../ways/kit";
import { OWN } from "./basin";
import { at, BOARDS, crate, Inks, inked, metal, one, outline, part, ROCK } from "./ink";
import { type Hour, paint } from "./light";
import { Moves } from "./moves";
import { Line } from "./things";
import { Arrow, COLOURS } from "./water";
import type { Word } from "./words";

/** Where the board stands, on the other side of the way, and it looks at the way too. */
export const AT = { x: 3.7, z: -10.3, turn: -Math.PI / 2 };
/** What lies on it, in the order in which the paint knows them. */
const KINDS = ["ice", "wood", "rubber", "smooth", "rough", "coarse"] as const;
export type Kind = (typeof KINDS)[number];
/** What a point at the side shows here. */
export type Thought = "rub" | "pulls" | "begin" | "layers" | "angle" | "loads";
export interface Mark {
  name: string;
  /** In degrees. */
  at: number;
  colour?: string;
}
/** What is seen when nothing moves. */
export interface Tilt {
  on: Kind;
  angle: number;
  /** The box slid down already. */
  slid?: boolean;
  /** It slid, and stopped on its way. */
  halted?: boolean;
  /** An empty one and a full one. */
  two?: boolean;
  marks?: readonly Mark[];
  /** Those that are only seen when somebody asks for them. */
  known?: readonly Mark[];
  /** The two forces are shown all the time. */
  forces?: boolean;
  idea?: Thought | null;
}

/** The hinge, how long and wide the board is, and how far the box is from the hinge, above and below. */
const HINGE = [-1.4, 0.62] as const;
const [LONG, WIDE] = [2.75, 1.3];
const [HIGH_UP, LOW_DOWN, HALFWAY] = [1.72, 0.4, 1.02];
const BOX = { wide: 0.44, tall: 0.32 };
const RAIL = 0.95;
const FRONT = WIDE / 2 + 0.19;
const [GOLD, BLUE, GREEN] = ["#ffd76a", "#8fdcff", "#7dff9a"];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (k: number) => k * k * (3 - 2 * k);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const own = { vertex: OWN, head: "varying vec3 vO;" };

const SURFACE = `vec2 q=vO.xz;float e=.006;float h=0.,hx=0.,hz=0.;ink=0.;
 if(kind<.5){float a=vn(q*2.3),b=vn(q*vec2(9.,3.)+4.);c=mix(vec3(.24,.50,.70),vec3(.62,.84,.98),clamp(a*.9+b*.5-.2,0.,1.));float k=vn(q*vec2(3.,7.)+9.);c+=.22*smoothstep(.035,.0,abs(k-.5));ink=.75*smoothstep(.014,.006,abs(k-.5))*smoothstep(.45,.6,a);c=mix(c*.86,c*1.06,smoothstep(.49,.52,b));vec3 v=normalize(cameraPosition-vP);c+=vec3(.16,.12,.14)*pow(1.-max(0.,dot(v,n)),4.);}
 else if(kind>1.5&&kind<2.5){vec2 g=vec2(q.x*9.,q.y*9.+.5*mod(floor(q.x*9.),2.));vec2 f=fract(g)-.5;float r=length(f);c=mix(vec3(.15,.16,.22),vec3(.34,.36,.47),1.-smoothstep(.28,.31,r));c*=mix(.72,1.12,smoothstep(.02,.06,dot(f,vec2(.5,.8))+.05)*step(r,.29)+.4*step(.29,r));ink=smoothstep(.045,.025,abs(r-.30));n=normalize(n+vec3(f.x,0.,f.y)*(1.-smoothstep(.22,.36,r))*1.6);}
 else{float l=floor((q.y+${(WIDE / 2).toFixed(2)})/.26),w=vn(vec2(q.x*1.6+l*7.,q.y*42.)),r=vn(q*vec2(2.1,5.)+l*3.);c=mix(vec3(.42,.25,.14),vec3(.86,.62,.38),clamp(w*.65+r*.5-.1,0.,1.));ink=max(smoothstep(.035,.018,abs(fract((q.y+${(WIDE / 2).toFixed(2)})/.26+.5)-.5)+.02*(vn(q*vec2(11.,3.))-.5)),.8*smoothstep(.73,.78,vn(vec2(q.x*1.9+l*5.,q.y*49.)))*smoothstep(.36,.54,vn(q*vec2(1.9,9.)+l)));
  float big=kind>4.5?5.5:13.,much=kind>4.5?1.5:kind>3.5?.8:0.;
  if(much>0.){h=vn(q*big)+.5*vn(q*big*2.3);hx=vn((q+vec2(e*3.,0.))*big)+.5*vn((q+vec2(e*3.,0.))*big*2.3);hz=vn((q+vec2(0.,e*3.))*big)+.5*vn((q+vec2(0.,e*3.))*big*2.3);n=normalize(n+vec3(h-hx,0.,h-hz)*much*(kind>4.5?3.2:3.8));c=mix(c,kind>4.5?mix(vec3(.38,.22,.15),vec3(1.,.72,.50),clamp(h*1.1-.25,0.,1.)):mix(vec3(.52,.32,.18),vec3(.95,.70,.44),clamp(h*.9-.15,0.,1.)),kind>4.5?.9:.55);c*=.62+.5*h;c*=mix(.74,1.10,smoothstep(.60,.66,h));ink=max(ink*.6,.8*smoothstep(.035,.012,abs(h-.60))*(kind>4.5?1.:.6));}
  else if(kind>2.5){c=mix(c,vec3(.98,.80,.55),.45);ink*=.55;}}
 open=vec2(1.);n=normalize(n+sun*.3);`;
/** What carries it: cut stones, with mortar between them. */
const STONES = `vec3 w_=abs(vM);vec2 q=w_.x>.6?vO.zy:w_.z>.6?vO.xy:vO.xz;float j_=step(.5,fract((q.y+.3)*1.7));vec2 b_0=vec2((q.x+vPart.y)*2.9+j_*.5,(q.y+.3)*3.4);float m_=min(min(fract(b_0.x),1.-fract(b_0.x))/2.9,min(fract(b_0.y),1.-fract(b_0.y))/3.4)+.008*(vn(q*23.)-.5);
 c=mix(vec3(.45,.40,.40),vec3(.78,.69,.60),vn(q*7.)*.6+hash(floor(b_0))*.4);ink=max(smoothstep(.017,.009,m_),.6*smoothstep(.75,.80,vn(q*vec2(9.,31.))));`;
/** What one would see through a strong lens: both sides have bumps, and they hold one another. */
const LENS = `varying vec2 q;uniform float show,runs,time,kind;
float n1(float x){return fract(sin(floor(x)*91.7)*4375.5);}float bump(float x){float f=fract(x);f=f*f*(3.-2.*f);return mix(n1(x),n1(x+1.),f);}
void main(){float r=length(q);if(r>1.)discard;float s=runs*time*.9,high=kind<.5?.10:kind>4.5?.42:kind>2.5&&kind<3.5?.18:.30;
 float low=high*(bump(q.x*4.+3.)-.5)*1.3-.10,up=high*(bump(q.x*4.+11.+s*4.)-.5)*1.1+.02+.10*runs+high*.28;
 vec3 c=vec3(.07,.09,.16);if(q.y<low)c=(kind<.5?vec3(.55,.78,.92):kind>1.5&&kind<2.5?vec3(.24,.26,.35):vec3(.62,.42,.25))*(.75+.35*(q.y-low+.5));if(q.y>up)c=vec3(.80,.55,.32)*(.95-.25*(q.y-up));
 float hold=(1.-smoothstep(.0,.09,abs(up-low)))*(1.-smoothstep(.0,.12,abs(q.y-low)));c+=vec3(1.,.62,.25)*hold*(.9-.5*runs);
 float rim=smoothstep(.90,.94,r);c=mix(c,vec3(1.),rim);gl_FragColor=vec4(c,show);}`;

/** A board that rises at one end, until what lies on it can't hold on any more. */
export class Slope {
  readonly group = new T.Group();
  /** The ink around it. */
  readonly lines: Inks;
  readonly #board = new T.Group();
  readonly #moves = new Moves();
  readonly #kind = { value: 1 };
  readonly #boxes: T.Group[];
  readonly #load: T.Mesh;
  readonly #screw: T.Mesh;
  readonly #foot = new T.Group();
  readonly #wheel = new T.Group();
  readonly #arc: T.Mesh<T.RingGeometry, T.ShaderMaterial>;
  readonly #lens: T.Mesh<T.CircleGeometry, T.ShaderMaterial>;
  readonly #pins: { ball: T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>; line: Line }[];
  readonly #arrows = [new Arrow(), new Arrow()] as const;
  readonly #calm: boolean;
  #now: Tilt = { on: "wood", angle: 6 };
  /** In degrees, and how far the box is from the hinge, and over the board while it is put back. */
  #angle = 6;
  #s = HIGH_UP;
  #lift = 0;
  /** It slides, so that it is held less. */
  #runs = false;
  /** Somebody turns the wheel. */
  #hand = false;
  #shows: Thought | null = null;
  #much = 0;
  #time = 0;

  constructor(now: Hour, calm: boolean) {
    this.#calm = calm;
    const { group } = this;
    const wood = inked(now, BOARDS);
    const brass = inked(now, metal(".30,.17,.09", ".93,.64,.30"));
    const iron = inked(now, metal(".13,.13,.18", ".46,.47,.56"));
    /** A thing with the ink around it. */
    const add = (to: T.Object3D, g: T.BufferGeometry, m: T.Material, line = 0.012) => {
      const mesh = new T.Mesh(g, m);
      if (line) mesh.add(outline(g, line));
      to.add(mesh);
      return mesh;
    };
    const both = [-1, 1];
    // The board: a frame, the surface that lies in it, and a stop at its lower end.
    this.#board.position.set(HINGE[0], HINGE[1], 0);
    add(
      this.#board,
      one([
        part(at(block(LONG + 0.14, 0.1, WIDE + 0.14, 0.02), LONG / 2, -0.065, 0), 0, 4),
        part(at(block(0.07, 0.17, WIDE, 0.015), 0.05, 0.06, 0), 2, 9),
      ]),
      wood,
      0.014,
    );
    add(
      this.#board,
      one(both.map((s) => part(at(block(LONG + 0.14, 0.09, 0.05, 0.012), LONG / 2, 0, s * (WIDE / 2 + 0.045))))), // biome-ignore format: in a line
      brass,
    );
    const surface = paint(now, SURFACE, {
      ...own,
      head: "varying vec3 vO;uniform float kind;float ink;",
      uniforms: { kind: this.#kind },
      after: "c=mix(c,vec3(.055,.040,.085),clamp(ink,0.,1.)*.85);",
    });
    add(
      this.#board,
      at(new T.PlaneGeometry(LONG, WIDE).rotateX(-Math.PI / 2), LONG / 2, 0.004, 0),
      surface,
      0,
    );
    // What carries it: two feet of stone with the hinge, and a screw with a wheel at the other end.
    add(
      group,
      one(both.map((s) => part(at(block(0.58, 0.58, 0.18, 0.02), HINGE[0], 0.29, s * (WIDE / 2 + 0.15)), 0, 2 + s))), // biome-ignore format: in a line
      inked(now, STONES),
      0.014,
    );
    add(group, part(at(new T.CylinderGeometry(0.035, 0.035, WIDE + 0.5, 10).rotateX(Math.PI / 2), HINGE[0], HINGE[1] - 0.05, 0)), iron); // biome-ignore format: in a line
    const profile = [[0.34, 0], [0.32, 0.07], [0.2, 0.12], [0.16, 0.3], [0.12, 0.34], [0.12, 0.4], [0.001, 0.4]]; // biome-ignore format: in a line
    add(this.#foot, part(new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), 20)), iron, 0.014); // biome-ignore format: in a line
    this.#screw = add(
      this.#foot,
      part(new T.CylinderGeometry(0.06, 0.06, 1, 12).translate(0, 0.5, 0)),
      inked(now, `${metal(".30,.17,.09", ".93,.64,.30")}ink=max(ink,smoothstep(.16,.09,abs(fract(vP.y*16.+atan(vO.z,vO.x)/6.283)-.5)));`), // biome-ignore format: in a line
    );
    add(
      this.#wheel,
      one([
        part(new T.TorusGeometry(0.27, 0.024, 7, 26).rotateX(Math.PI / 2)),
        ...[0, 1].map(
          (i) =>
          part(new T.CylinderGeometry(0.014, 0.014, 0.54, 6).rotateX(Math.PI / 2).rotateY((i * Math.PI) / 2)), // biome-ignore format: in a line
        ),
      ]),
      brass,
      0.01,
    );
    this.#wheel.position.y = 0.44;
    this.#foot.add(this.#wheel);
    // The rail that says how steep it is, without any number.
    add(
      group,
      one([
        part(at(new T.TorusGeometry(RAIL, 0.014, 6, 32, (52 * Math.PI) / 180), HINGE[0], HINGE[1], FRONT)),
        ...[0, 10, 20, 30, 40, 50].map((d) => {
          const a = (d * Math.PI) / 180;
          const tick = new T.BoxGeometry(0.09, 0.014, 0.014).rotateZ(a);
          return part(at(tick, HINGE[0] + RAIL * Math.cos(a), HINGE[1] + RAIL * Math.sin(a), FRONT));
        }),
        part(at(new T.BoxGeometry(RAIL + 0.1, 0.016, 0.016), HINGE[0] + RAIL / 2 + 0.05, HINGE[1], FRONT)),
      ]),
      brass,
      0.007,
    );
    const arc = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { to: { value: 0 }, beat: { value: 0 } },
      vertexShader:
        "varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 q;uniform float to,beat;void main(){float a=atan(q.y,q.x),r=length(q),w=.022+.014*beat;if(a<0.||a>to)discard;float k=1.-smoothstep(w*.6,w,abs(r-.72)),g=(1.-smoothstep(w,.085,abs(r-.72)))*.35;gl_FragColor=vec4(mix(vec3(.30,1.,.50),vec3(.9,1.,.92),k*.5),max(k,g));}",
    });
    this.#arc = new T.Mesh(new T.RingGeometry(0.6, 0.84, 40, 1, 0, 1), arc);
    this.#arc.position.set(HINGE[0], HINGE[1], FRONT + 0.02);
    this.#arc.renderOrder = 4;
    this.#pins = Array.from({ length: 5 }, () => ({
      ball: new T.Mesh(new T.SphereGeometry(0.045, 12, 8), new T.MeshBasicMaterial()),
      line: new Line(GOLD, 0.007, true),
    }));
    // The boxes, and what makes one of them heavy.
    const box = inked(now, crate(BOX.wide, BOX.tall, BOX.wide));
    const where = [[-0.11, 0.02, -0.1, 0.1], [0.1, 0.03, -0.09, 0.11], [-0.09, 0.03, 0.11, 0.11], [0.11, 0.01, 0.1, 0.1], [0, 0.1, 0, 0.12], [0.02, 0.06, 0.15, 0.07]]; // biome-ignore format: in a line
    const heap = where.map(([x = 0, y = 0, z = 0, r = 0], i) =>
      part(at(new T.DodecahedronGeometry(r).rotateY(i * 1.7).scale(1, 0.85, 1), x, y, z)),
    );
    this.#load = add(group, one(heap), inked(now, ROCK), 0.01);
    this.#boxes = [0, 1].map(() => {
      const g = new T.Group();
      add(g, part(at(new T.BoxGeometry(BOX.wide, BOX.tall, BOX.wide), 0, 0, 0)), box).position.y =
        BOX.tall / 2;
      this.#board.add(g);
      return g;
    });
    this.#load.position.y = BOX.tall;
    this.#lens = new T.Mesh(
      new T.CircleGeometry(0.4, 48),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: { show: { value: 0 }, runs: { value: 0 }, time: now.time, kind: this.#kind },
        vertexShader:
          "varying vec2 q;void main(){q=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: LENS,
      }),
    );
    this.#lens.renderOrder = 7;
    for (const a of this.#arrows) this.#board.add(a.mesh);
    group.add(this.#board, this.#foot, this.#arc, this.#lens);
    for (const p of this.#pins) group.add(p.ball, p.line.mesh);
    group.position.set(AT.x, 0, AT.z);
    group.rotation.y = AT.turn;
    this.lines = new Inks(group);
    this.set(this.#now);
  }

  /** At once. */
  set(now: Tilt | null) {
    this.#moves.halt();
    this.#now = now ?? { on: "wood", angle: 6 };
    this.#kind.value = KINDS.indexOf(this.#now.on);
    this.#angle = this.#now.angle;
    this.#s = this.#now.halted ? HALFWAY : this.#now.slid ? LOW_DOWN : HIGH_UP;
    this.#lift = 0;
    this.#runs = false;
    this.#hand = false;
  }
  think(idea: Thought | null) {
    this.#now = { ...this.#now, idea };
  }
  /** The marks that are seen from now on, and whether the two forces are. */
  pin({ marks, known, forces }: Tilt) {
    this.#now = { ...this.#now, marks, known, forces };
  }
  /** Turned by hand. */
  turn(angle: number) {
    this.#hand = true;
    this.#now = { ...this.#now, angle, slid: false, halted: false };
  }
  /** Back up with the box, on another surface if it is another one. */
  async #back(on: Kind, two: boolean, low: number) {
    const was = { angle: this.#angle, s: this.#s };
    if (this.#now.on === on && !!this.#now.two === two && was.s > HIGH_UP - 0.01 && was.angle <= low) return;
    await this.#moves.add(0.95, (k) => {
      const e = ease(k);
      this.#angle = mix(was.angle, Math.min(was.angle, low), e);
      this.#s = mix(was.s, HIGH_UP, e);
      this.#lift = 0.34 * Math.sin(Math.PI * k);
      if (k > 0.5) this.#kind.value = KINDS.indexOf(on);
    });
    this.#lift = 0;
  }
  /** The board goes up until the box can't hold on. `to`: in degrees. */
  async raise(on: Kind, to: number, two = false, from = 2) {
    const turned = this.#hand;
    this.#hand = false;
    this.#now = { ...this.#now, on, two, slid: false, halted: false, idea: null };
    if (!turned) await this.#back(on, two, from);
    this.#kind.value = KINDS.indexOf(on);
    const was = this.#angle;
    await this.#moves.add(Math.max(0.4, Math.min(2.8, Math.abs(to - was) / 14)), (k) => {
      this.#angle = mix(was, to, k);
    });
    this.#now = { ...this.#now, angle: to };
  }
  /** It slides down to the stop. `to`: meanwhile the board is lowered. `halts`: so far that it comes to rest on its way. */
  async slide(to?: number, halts = false) {
    this.#runs = true;
    const was = this.#angle;
    await this.#moves.add(to === undefined ? 0.95 : 1.9, (k) => {
      const e = to === undefined ? k * k : halts ? 1 - (1 - k) ** 2.2 : 0.35 * k * k + 0.65 * k;
      this.#s = mix(HIGH_UP, halts ? HALFWAY : LOW_DOWN, e);
      if (to !== undefined) this.#angle = mix(was, to, ease(clamp(k * 2.2 - (halts ? 0 : 0.25))));
    });
    this.#runs = false;
    this.#now = { ...this.#now, slid: !halts, halted: halts, angle: this.#angle };
  }

  step(dt: number, show: number, words: Word[], big: number) {
    this.#time += dt;
    this.#moves.step(dt, this.#calm);
    const now = this.#now;
    // While somebody turns the wheel, the board follows softly.
    if (this.#hand) this.#angle += (now.angle - this.#angle) * (this.#calm ? 1 : 1 - Math.exp(-dt * 9));
    const wants = now.idea ?? null;
    const on = wants && (wants === this.#shows || this.#much < 0.02) ? 1 : 0;
    if (on) this.#shows = wants;
    this.#much = this.#calm ? on : clamp(this.#much + (on ? dt : -dt) * 3.4);
    const k = ease(this.#much) * show;
    const idea = this.#shows;

    const a = (this.#angle * Math.PI) / 180;
    this.#board.rotation.z = a;
    const [x, y] = [HINGE[0] + Math.cos(a) * (LONG - 0.2) + Math.sin(a) * 0.1, HINGE[1] + Math.sin(a) * (LONG - 0.2) - Math.cos(a) * 0.1]; // biome-ignore format: in a line
    this.#foot.position.set(x, 0, 0);
    this.#screw.scale.y = Math.max(0.3, y);
    this.#wheel.rotation.y = this.#angle * 0.35;
    const { to, beat } = this.#arc.material.uniforms as Record<"to" | "beat", T.IUniform<number>>;
    to.value = a;
    beat.value = idea === "angle" ? k * (this.#calm ? 1 : 0.6 + 0.4 * Math.sin(this.#time * 5)) : 0;
    this.#boxes.forEach((b, i) => {
      b.visible = i === 0 || !!now.two;
      b.position.set(this.#s, 0.012 + this.#lift, now.two ? (i ? -0.33 : 0.33) : 0);
    });
    // The heavy one is the one further away, so that both are seen.
    const full = now.two ? this.#boxes[1] : this.#boxes[0];
    if (this.#load.parent !== full) full?.add(this.#load);
    const loaded = now.two ? 1 : idea === "loads" ? k : 0;
    this.#load.visible = loaded > 0.02;
    this.#load.scale.setScalar(Math.max(0.01, loaded));

    const say = (text: string, p: T.Vector3, size: number, colour: string | undefined, much: number) =>
      words.push({ key: "slope", text, colour, size: size * big, at: this.group.localToWorld(p), show: much }); // biome-ignore format: in a line
    const on_ = (s: number, up: number, z: number) =>
      new T.Vector3(HINGE[0] + Math.cos(a) * s - Math.sin(a) * up, HINGE[1] + Math.sin(a) * s + Math.cos(a) * up, z); // biome-ignore format: in a line
    this.#forces(a, Math.max(now.forces ? show : 0, idea === "pulls" ? k : 0), say, on_);
    this.#marks(idea === "layers" ? k : 0, show, say);
    // Wood and rubber are made of many things, and ice of one.
    if (this.#kind.value === 0) say("H₂O", on_(1.15, 0.3, 0), 16, COLOURS.h2o, show);
    if (now.two) {
      say("ריק", on_(this.#s + 0.45, BOX.tall / 2, 0.5), 15, undefined, show);
      say("מלא", on_(this.#s + 0.5, BOX.tall + 0.14, -0.33), 15, undefined, show);
    }
    const lens = idea === "rub" || idea === "begin" ? k : 0;
    this.#lens.visible = lens > 0.02;
    if (!this.#lens.visible) return;
    this.#lens.position.copy(on_(this.#s + 0.08, 0.95, 0.4));
    this.#lens.scale.setScalar(Math.max(0.01, 0.6 + 0.4 * lens));
    const u = this.#lens.material.uniforms as Record<string, T.IUniform<number>>;
    if (u.show) u.show.value = lens;
    if (u.runs)
      u.runs.value =
        idea === "begin" && !this.#calm ? ease(clamp(Math.sin(this.#time * 0.9) * 1.6 + 0.4)) : 0;
  }
  /** What pulls it down, and what holds it: as strong as one another, as long as it stands. */
  #forces(
    a: number,
    much: number,
    say: (t: string, p: T.Vector3, s: number, c: string, m: number) => void,
    on: (s: number, up: number, z: number) => T.Vector3,
  ) {
    const pull = 0.16 + 0.95 * Math.sin(a);
    const hold = this.#runs ? 0.16 + 0.58 * Math.sin(a) : pull;
    const z = (this.#now.two ? 0.33 : 0) + BOX.wide / 2 + 0.05;
    const up = BOX.tall / 2;
    const [down, back] = this.#arrows;
    down.put(new T.Vector3(this.#s - BOX.wide / 2 - 0.02, up, z), pull, GOLD, much, Math.PI / 2);
    back.put(new T.Vector3(this.#s + BOX.wide / 2 + 0.02, up, z), hold, BLUE, much, -Math.PI / 2);
    if (much < 0.02) return;
    say("המשיכה", on(this.#s - BOX.wide / 2 - 0.35, up + 0.4, z), 15, GOLD, much);
    say("החיכוך", on(this.#s + BOX.wide / 2 + 0.1, up + 0.44, z), 15, BLUE, much);
  }
  /** How far each of them held, or what somebody thought. */
  #marks(
    asked: number,
    show: number,
    say: (t: string, p: T.Vector3, s: number, c: string | undefined, m: number) => void,
  ) {
    const all = [
      ...(this.#now.marks ?? []).map((m) => ({ ...m, much: show, known: false })),
      ...(this.#now.known ?? []).map((m) => ({ ...m, much: asked, known: true })),
    ];
    this.#pins.forEach(({ ball, line }, i) => {
      const m = all[i];
      ball.visible = !!m && m.much > 0.02;
      if (!m) {
        line.hide();
        return;
      }
      const a = (m.at * Math.PI) / 180;
      const at = (r: number) => new T.Vector3(HINGE[0] + Math.cos(a) * r, HINGE[1] + Math.sin(a) * r, FRONT + 0.03); // biome-ignore format: in a line
      const colour = m.colour === "green" ? GREEN : (m.colour ?? "#ffe7a8");
      // Many of them at once need more room between their names.
      const far = m.known || (this.#now.marks?.length ?? 0) > 1 ? 1.36 : RAIL + 0.13;
      ball.position.copy(at(far));
      ball.scale.setScalar(Math.max(0.01, m.much));
      ball.material.color.setStyle(colour, T.LinearSRGBColorSpace);
      line.put(at(0.16), at(far), m.much * 0.75);
      // While the two forces are there the name stays out of their way.
      const word = at(far + 0.07 + 0.032 * m.name.length);
      if (this.#now.forces && m.at > 20) word.set(at(far).x - 0.42, at(far).y + 0.12, FRONT + 0.03);
      say(m.name, word, 15, colour, m.much);
    });
  }
}
