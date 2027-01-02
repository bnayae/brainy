import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { balloon, block, chance, clamp, soft } from "../ways/kit";
import { BRASS, OWN, WOOD } from "./basin";
import { type Hour, paint } from "./light";
import { Moves } from "./moves";
import { crate } from "./slope";
import { Line } from "./things";
import { Arrow, dots } from "./water";
import type { Word } from "./words";

/** Where the rails are: across from the board, a little to the left of it, so that the air has room to the right. */
export const AT = { x: -3.7, z: -10.05, turn: Math.PI / 2 };
/** What a point at the side shows here. */
export type Push = "pair" | "gas" | "moves" | "aim" | "brick" | "mass";
export interface Flag {
  name: string;
  /** In metres, from where it began. */
  far: number;
}
/** What is seen when nothing moves. */
export interface Rails {
  /** How far the cart is from where it began, in metres. */
  far: number;
  /** How full the balloon is, from 0 to 1. */
  full: number;
  /** One moment of it, held: the air comes out, and both forces are there. */
  blows?: boolean;
  wall?: boolean;
  stones?: boolean;
  flags?: readonly Flag[];
  /** One has seen already what comes back, so a point may show both of the two. */
  knows?: boolean;
  idea?: Push | null;
}
/** How it goes: how far it is after so many seconds, until when the air comes out, and when it stands still again. */
export interface Way {
  lasts: number;
  stops: number;
  at(seconds: number): number;
}

const START = 0;
/** The cart's own middle, how high the rails are, and where the mouth is on it. */
const RAIL = 0.41;
const BODY = { wide: 0.76, tall: 0.38, deep: 0.5 };
const MOUTH = { x: 0.65, y: 0.915 };
const BIG = 1.12;
/** The wall: where the side is that the air meets, and how high it is. */
const WALL = { x: 1.54, tall: 1.72 };
/** As long as one another, whatever is pushed. */
const LONG = 0.72;
const [GOLD, BLUE] = ["#ffd76a", "#8fdcff"];
const AIR = "N₂ + O₂";
const REST: Rails = { far: 0, full: 1 };
const STREAKS = 9;
const own = { vertex: OWN, head: "varying vec3 vO;" };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

const RUBBER = `vec3 e=normalize(cameraPosition-vP);float q=max(0.,dot(reflect(-e,n),normalize(vec3(.55,.75,.35))));
 c=mix(vec3(.62,.07,.08),vec3(1.02,.26,.20),.5+.5*n.y);c+=vec3(1.,.75,.6)*smoothstep(.90,.97,q)*.7+vec3(.9,.35,.25)*pow(1.-max(0.,dot(e,n)),3.)*.5;c*=.86;n=normalize(n+sun*.25);`;
const BRICK = `vec3 w=abs(n);vec2 q=w.x>.6?vO.zy:w.z>.6?vO.xy:vO.xz;float row=floor(q.y/.15);vec2 b=vec2(q.x/.62+.5*mod(row,2.),q.y/.15),f=fract(b);float who=hash(vec2(floor(b.x),row)+3.),join=min(min(f.x,1.-f.x)*4.,min(f.y,1.-f.y));
 c=mix(vec3(.64,.31,.21),vec3(.80,.43,.29),who)*(.86+.28*vn(q*31.));c=mix(vec3(.80,.72,.64),c,smoothstep(.05,.11,join));n=normalize(n+sun*.5+vec3(.25,0.,0.));`;

/** Small pieces of one paint, drawn in one go. */
const one = (all: T.BufferGeometry[]) =>
  mergeGeometries(all.map((g) => (g.index ? g.toNonIndexed() : g))) as T.BufferGeometry;
const at = (g: T.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);

/** Air that runs out of the mouth, as thin arrows of light. All of them in one go. */
function streaks(now: Hour) {
  const place: number[] = [];
  const who: number[] = [];
  const index: number[] = [];
  const LONG_ = 9;
  for (let i = 0; i < STREAKS; i++) {
    const from = place.length / 3;
    // Two points for each step along it, and its head at the end.
    for (let j = 0; j <= LONG_; j++)
      for (const side of [-1, 1]) {
        place.push(j / LONG_, side, 0);
        who.push(i);
      }
    for (let j = 0; j < LONG_; j++) {
      const a = from + j * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(place, 3));
  g.setAttribute("who", new T.Float32BufferAttribute(who, 1));
  g.setIndex(index);
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { time: now.time, much: { value: 0 }, stop: { value: 9 } },
      vertexShader: `attribute float who;uniform float time,stop;varying float u,v,out_;
float side(float i){return (i/${(STREAKS - 1).toFixed(1)}-.5)*2.;}
vec2 way(float a,float i){float s=side(i),x=min(a,stop),over=max(0.,a-stop);return vec2(x,s*(.05+x*.34)+(s<0.?-1.:1.)*over*.8);}
void main(){u=position.x;v=position.y;float head=.25+fract(time*.9+who*.37)*1.15,a=max(0.,head-.62*(1.-u)),e=.02;vec2 p=way(a,who),d=normalize(way(a+e,who)-way(a-e,who)+vec2(1e-5,0.));
float w=u>.72?.046*(1.-u)/.28:.010*smoothstep(0.,.3,u);p+=vec2(-d.y,d.x)*v*w;out_=smoothstep(0.,.12,a)*(1.-smoothstep(1.,1.4,head));
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,.02*who,1.);}`,
      fragmentShader:
        "varying float u,v,out_;uniform float much;void main(){gl_FragColor=vec4(mix(vec3(1.,.78,.34),vec3(1.,.95,.78),u*.6),much*out_*(.25+.65*u));}",
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

/** A cart on rails with a balloon on it. Its air goes to one side, and the cart to the other. */
export class Cart {
  readonly group = new T.Group();
  readonly #cart = new T.Group();
  readonly #moves = new Moves();
  readonly #rubber: T.Mesh;
  readonly #wheels: T.Mesh[];
  readonly #wall: T.Mesh;
  readonly #stones: T.InstancedMesh;
  readonly #air: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #inside: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  readonly #arrows = [new Arrow(), new Arrow()] as const;
  readonly #flags = [0, 1].map(() => new Line("#ffe7a8", 0.009, true));
  readonly #calm: boolean;
  #now: Rails = REST;
  // What is seen now, on its way from one to the other.
  #far = 0;
  #full = 1;
  #stands = 0;
  #loaded = 0;
  /** The air comes out, from 0 to 1. */
  #blows = 0;
  #shows: Push | null = null;
  #much = 0;
  #time = 0;

  constructor(now: Hour, calm: boolean) {
    this.#calm = calm;
    const { group } = this;
    const wood = paint(now, WOOD, own);
    const brass = paint(now, BRASS);
    const add = (to: T.Object3D, g: T.BufferGeometry, m: T.Material) => {
      const mesh = new T.Mesh(g, m);
      to.add(mesh);
      return mesh;
    };
    const both = [-1, 1];
    // The rails, what they lie on, and a stop at either end.
    add(
      group,
      one([
        ...both.map((s) => at(new T.BoxGeometry(3.2, 0.16, 0.12), 0, 0.3, s * 0.23)),
        ...[-1.42, -0.72, 0, 0.72, 1.42].map((x) => at(new T.BoxGeometry(0.15, 0.24, 0.74), x, 0.12, 0)),
        ...both.map((s) => at(block(0.1, 0.34, 0.7, 0.02), s * 1.56, 0.42, 0)),
      ]),
      wood,
    );
    const ball = () => new T.SphereGeometry(0.05, 10, 7);
    add(
      group,
      one([
        ...both.map((s) => at(new T.BoxGeometry(3.2, 0.035, 0.05), 0, 0.395, s * 0.23)),
        ...both.flatMap((x) => both.map((z) => at(ball(), x * 1.56, 0.64, z * 0.22))),
      ]),
      brass,
    );
    const shade = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 q;void main(){vec2 a=abs(q);gl_FragColor=vec4(.10,.05,.16,smoothstep(1.,.62,a.x)*smoothstep(1.,.2,a.y)*.55);}",
    });
    add(group, new T.PlaneGeometry(4, 1.7).rotateX(-Math.PI / 2), shade).position.y = 0.03;
    // The cart: a crate on four wheels, and a hoop that holds the balloon.
    const c = this.#cart;
    add(
      c,
      at(block(BODY.wide, BODY.tall, BODY.deep, 0.02), 0, 0, 0),
      paint(now, crate(BODY.wide, BODY.tall, 1.02), own),
    ).position.y = 0.3;
    const axles = both.map((s) => s * 0.25);
    add(
      c,
      one(
        axles.flatMap(
          (x) =>
          both.map((z) => at(new T.CylinderGeometry(0.095, 0.095, 0.03, 14).rotateX(Math.PI / 2), x, 0.115, z * 0.265)), // biome-ignore format: in a line
        ),
      ),
      wood,
    );
    const wheel = (z: number) => [
      at(new T.TorusGeometry(0.105, 0.028, 6, 18), 0, 0, z * 0.27),
      at(new T.CylinderGeometry(0.03, 0.03, 0.07, 10).rotateX(Math.PI / 2), 0, 0, z * 0.28),
      // Spokes, so that one sees it turn.
      ...[0, 1, 2].map((i) =>
        at(new T.BoxGeometry(0.2, 0.014, 0.012).rotateZ((i * Math.PI) / 3), 0, 0, z * 0.284),
      ),
    ];
    this.#wheels = axles.map((x) => {
      const mesh = add(c, one(both.flatMap(wheel)), brass);
      mesh.position.set(x, 0.115, 0);
      return mesh;
    });
    add(
      c,
      one([
        at(new T.TorusGeometry(0.418, 0.018, 6, 30).rotateY(Math.PI / 2), -0.02, MOUTH.y, 0),
        ...both.map((s) => at(new T.CylinderGeometry(0.02, 0.026, 0.16, 10), -0.02, 0.5, s * 0.16)),
        at(new T.TorusGeometry(0.085, 0.018, 6, 16).rotateY(Math.PI / 2), 0.61, MOUTH.y, 0),
        // What holds its mouth, so that it always looks the same way.
        at(new T.CylinderGeometry(0.014, 0.018, 0.52, 8).rotateZ(-0.62), 0.47, 0.64, 0),
      ]),
      brass,
    );
    this.#rubber = add(c, balloon(), paint(now, RUBBER));
    const rocks = paint(
      now,
      "c=mix(vec3(.40,.41,.46),vec3(.78,.76,.78),vn(vP.xy*9.+vP.z*7.));n=normalize(n+sun*.3);",
      {
        vertex:
          "varying vec2 vU;varying vec3 vP,vN;void main(){vU=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}",
      },
    );
    this.#stones = new T.InstancedMesh(new T.DodecahedronGeometry(1), rocks, 11);
    for (let i = 0; i < 11; i++) {
      const r = 0.085 + 0.035 * chance(i, 3);
      const x = ((i % 6) / 5 - 0.5) * 0.56 + (i > 5 ? 0.05 : 0);
      const m = new T.Matrix4().makeRotationY(i * 1.7).scale(new T.Vector3(r, r * 0.85, r));
      this.#stones.setMatrixAt(i, m.setPosition(x, 0.03 * chance(i), i > 5 ? -0.14 : 0.15));
    }
    this.#stones.frustumCulled = false;
    this.#stones.position.y = 0.3 + BODY.tall / 2;
    c.add(this.#stones);
    group.add(c);
    this.#wall = add(group, block(0.2, WALL.tall, 1.9, 0.02), paint(now, BRICK, own));
    this.#air = streaks(now);
    this.#air.position.set(MOUTH.x + 0.04, MOUTH.y, 0);
    c.add(this.#air);
    // What is pressed together in it.
    this.#inside = dots(54, (i) => {
      const a = i * 2.4;
      const r = Math.sqrt((i + 0.5) / 54);
      return [Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.34, 0.42, 0.5 + chance(i, 5) * 0.7];
    });
    this.#inside.position.set(0, MOUTH.y, 0);
    c.add(this.#inside);
    group.add(...this.#arrows.map((a) => a.mesh), ...this.#flags.map((f) => f.mesh));
    group.position.set(AT.x, 0, AT.z);
    group.rotation.y = AT.turn;
    this.set(null);
  }

  /** At once. */
  set(now: Rails | null) {
    this.#moves.halt();
    this.#now = now ?? REST;
    const { far, full, blows, wall, stones } = this.#now;
    this.#far = far;
    this.#full = full;
    this.#stands = Number(!!wall);
    this.#loaded = Number(!!stones);
    this.#blows = Number(!!blows);
  }
  think(idea: Push | null) {
    this.#now = { ...this.#now, idea };
  }
  pin({ flags, knows }: Rails) {
    this.#now = { ...this.#now, flags, knows };
  }
  /** From what is seen now to what is seen next. Its time runs back, when it was somewhere already. */
  async go(next: Rails) {
    const was = { far: this.#far, full: this.#full, wall: this.#stands, stones: this.#loaded, blows: this.#blows }; // biome-ignore format: in a line
    const same = Math.abs(was.far - next.far) < 0.01 && Math.abs(was.full - next.full) < 0.01;
    this.#now = { ...next, idea: null, blows: false };
    await this.#moves.add(same ? 0.45 : 1.15, (k) => {
      const e = soft(0, 1, k);
      this.#far = mix(was.far, next.far, e);
      this.#full = mix(was.full, next.full, e);
      this.#stands = mix(was.wall, Number(!!next.wall), e);
      this.#loaded = mix(was.stones, Number(!!next.stones), e);
      this.#blows = was.blows * (1 - soft(0, 0.3, k));
    });
    this.#now = { ...next };
    if (next.blows) await this.#moves.add(0.35, (k) => (this.#blows = k));
  }
  /** Its mouth opens. It is over when it stands still again. */
  async puff(way: Way) {
    this.#now = { ...this.#now, idea: null };
    await this.#moves.add(way.stops + 0.15, (k) => {
      const t = Math.min(way.stops, k * (way.stops + 0.15));
      this.#far = way.at(t);
      this.#full = 1 - clamp(t / way.lasts);
      this.#blows = soft(0, 0.12, t) * (1 - soft(way.lasts - 0.12, way.lasts, t));
    });
    this.#now = { ...this.#now, far: this.#far, full: 0 };
  }

  step(dt: number, show: number, words: Word[], big: number) {
    this.#time += dt;
    this.#moves.step(dt, this.#calm);
    const now = this.#now;
    const wants = now.idea ?? null;
    const on = wants && (wants === this.#shows || this.#much < 0.02) ? 1 : 0;
    if (on) this.#shows = wants;
    this.#much = this.#calm ? on : clamp(this.#much + (on ? dt : -dt) * 3.4);
    const k = soft(0, 1, this.#much) * show;
    const idea = this.#shows;
    const beat = this.#calm ? 0.5 : (this.#time * 0.55) % 1;

    const shaken = idea === "moves" && !this.#calm ? 0.07 * Math.sin(this.#time * 2.2) * k : 0;
    const x = START - this.#far + shaken;
    this.#cart.position.set(x, RAIL, 0);
    for (const w of this.#wheels) w.rotation.z = -x / 0.13;
    // Less air: it gets smaller, and its mouth stays in the ring.
    const size = BIG * mix(0.6, 1, this.#full);
    const long = BIG * mix(0.74, 1, this.#full);
    // With little air in it it leans on the crate.
    const leans = 0.3 * (1 - this.#full) ** 2;
    const trembles = this.#calm ? 0 : 0.012 * Math.sin(this.#time * 41) * this.#blows;
    this.#rubber.scale.set(long, size + trembles, size - trembles);
    this.#rubber.rotation.z = leans;
    this.#rubber.position.set(MOUTH.x - 0.56 * long * Math.cos(leans), MOUTH.y - 0.56 * long * Math.sin(leans), 0); // biome-ignore format: in a line
    const wall = Math.max(this.#stands, idea === "brick" ? k : 0);
    this.#wall.visible = wall > 0.01;
    this.#wall.position.set(WALL.x + 0.1, WALL.tall / 2 - (1 - wall) * (WALL.tall + 0.1), -0.55);
    const loaded = Math.max(this.#loaded, idea === "mass" ? k : 0);
    this.#stones.visible = loaded > 0.02;
    this.#stones.scale.setScalar(Math.max(0.01, loaded));
    const { much, stop } = this.#air.material.uniforms as Record<"much" | "stop", T.IUniform<number>>;
    much.value = this.#blows;
    stop.value = wall > 0.5 ? WALL.x - x - MOUTH.x - 0.08 : 9;
    this.#air.visible = this.#blows > 0.01;
    this.#inside.visible = idea === "gas" && k > 0.02;
    (this.#inside.material.uniforms.show as T.IUniform<number>).value = k;

    const say = (text: string, px: number, y: number, size_: number, colour: string | undefined, m: number) =>
      words.push({ key: "cart", text, colour, size: size_ * big, at: this.group.localToWorld(new T.Vector3(px, y, 0.3)), show: m }); // biome-ignore format: in a line
    this.#pushes(x, idea, k, beat, show, say);
    if (idea === "gas") say(AIR, x - 0.03, MOUTH.y + RAIL + 0.56, 16, GOLD, k);
    // How far it came. Two that came equally far have their names under one another.
    this.#flags.forEach((line, i) => {
      const f = now.flags?.[i];
      if (!f || show < 0.02) {
        line.hide();
        return;
      }
      const fx = START - f.far - BODY.wide / 2;
      line.put(new T.Vector3(fx, 0.02, 0.44), new T.Vector3(fx, 0.62, 0.44), show * 0.95);
      const under = i && Math.abs(f.far - (now.flags?.[0]?.far ?? 0)) < 0.2 ? 0.2 : 0;
      say(f.name, Math.max(fx, -1.3), -0.06 - under, 15, "#ffe7a8", show);
    });
  }
  /** What the balloon does to the air, and what the air does to it: as strong as one another, on two different things. */
  #pushes(
    x: number,
    idea: Push | null,
    k: number,
    beat: number,
    show: number,
    say: (t: string, x: number, y: number, s: number, c: string | undefined, m: number) => void,
  ) {
    const [air, back] = this.#arrows;
    const put = (a: Arrow, px: number, y: number, z: number, long: number, right: boolean, m: number) => {
      a.put(new T.Vector3(px, y, z), long, right ? GOLD : BLUE, m, right ? -Math.PI / 2 : Math.PI / 2);
      a.mesh.scale.x = 1.5;
    };
    const high = MOUTH.y + RAIL;
    const live = this.#blows * show;
    air.mesh.visible = false;
    back.mesh.visible = false;
    if (live > 0.02 || idea === "pair") {
      const asked = idea === "pair" && live < 0.02;
      const m = asked ? k : live;
      const both = !asked || this.#now.knows;
      put(air, x + 0.8, high, 0.2, LONG, true, m);
      say("האוויר", x + 0.98, high + 0.44, 17, GOLD, m);
      say(AIR, x + 0.98, high + 0.24, 15, GOLD, m);
      if (both) {
        put(back, x - 0.46, 0.74, 0.32, LONG, false, m);
        say("העגלה", x - 0.84, 0.99, 17, BLUE, m);
      } else say("?", x - 0.7, 0.8, 30, BLUE, m);
    } else if (idea === "aim") {
      put(air, x + 0.72 + 0.1 * beat, high, 0.2, 0.36, true, k * (1 - 0.6 * beat));
    } else if (idea === "brick") {
      if (this.#now.wall) {
        // A little of the air, on its way.
        const from = x + MOUTH.x + 0.02;
        put(air, mix(from, WALL.x - 0.26, soft(0, 0.8, beat)), high, 0.2, 0.24, true, k);
        return;
      }
      put(air, WALL.x - 0.62, high, 0.2, 0.56, true, k);
      put(back, WALL.x - 0.04, high - 0.3, 0.2, 0.56, false, k);
      say("דוחפים", WALL.x - 0.4, high + 0.2, 15, GOLD, k);
      say("הקיר", WALL.x - 0.4, high - 0.52, 15, BLUE, k);
    }
  }
}
