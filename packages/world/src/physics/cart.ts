import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { balloon, chance, clamp, soft } from "../ways/kit";
import { BOARDS, inked, metal, outline, part } from "./ink";
import type { Hour } from "./light";
import { Moves } from "./moves";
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
const PUFFS = 11;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** How much it flutters while its air runs out, and how empty it is, from 0 to 1. */
const FLUTTERS = {
  head: "uniform float flaps,empty;",
  moves:
    "{float a=atan(vO.y,vO.z),e=smoothstep(.45,-.30,vO.x);vec3 o=normalize(vec3(vO.x*.6,vO.y,vO.z)+1e-4);p+=o*(flaps*e*(.030*sin(vO.x*15.+time*46.+a*2.)+.022*sin(a*5.-time*61.))+empty*.030*e*sin(a*4.+vO.x*9.));}",
};
/** Rubber with seams that are stretched from its round end to its mouth, and folds once there is little air in it. */
const RUBBER = `float a=atan(vO.y,vO.z),r=length(vO.yz);c=mix(vec3(.66,.10,.10),vec3(.90,.20,.15),vn(vec2(a*3.,vO.x*5.)));
 float seam=abs(fract(a/6.28318*7.+.02*sin(vO.x*14.))-.5)*6.28318/7.*r;ink=.72*smoothstep(.010,.004,seam)*(.35+.65*smoothstep(-.02,.40,abs(vO.x+.02)));
 float neck=smoothstep(.30,.46,vO.x);ink=max(ink,neck*.8*smoothstep(.55,.80,abs(sin(a*9.+vO.x*6.))));c=mix(c,vec3(.52,.07,.09),neck*.6);
 ink=max(ink,smoothstep(.022,.014,abs(vO.x-.565))*.8);ink=max(ink,smoothstep(.050,.040,length(vec3(vO.x+.455,vO.yz)))*.9);
 ink=max(ink,empty*.8*smoothstep(.045,.018,abs(vn(vec2(a*2.6+vO.x*3.,vO.x*9.+3.))-.5))*smoothstep(.35,.6,vn(vec2(a*1.3,vO.x*5.+9.))));
 vec3 e=normalize(cameraPosition-vP);float shine=dot(reflect(-e,n),normalize(vec3(.42,.80,.42)))+(vn(vO.xy*13.)-.5)*.05,low=smoothstep(.12,.20,dot(n,normalize(vec3(.3,-.75,-.5)))-.15);c=mix(c,vec3(.42,.06,.13),low*.75);`;
/** A highlight as one paints it: a patch with an edge, and a short stroke beside it. */
const SHINES =
  "float cut=smoothstep(.02,.05,abs(vO.x+.13+vO.y*.25));c=mix(c,mix(vec3(1.,.86,.78),vec3(1.,.97,.93),smoothstep(.95,.98,shine)),smoothstep(.890,.905,shine)*cut*(1.-.55*empty));";
/** Old bricks with mortar between them, chipped, and a patch of plaster that is still there. */
const BRICKS = `float who=vPart.y;vec3 w_=abs(vM);vec2 q=w_.x>.6?vO.zy:w_.z>.6?vO.xy:vO.xz;
 if(vPart.x>.5){c=vec3(.63,.56,.49)*(.8+.35*vn(q*41.));ink=.5*smoothstep(.72,.78,vn(q*vec2(23.,37.)));}
 else{c=mix(vec3(.45,.17,.13),vec3(.74,.33,.22),fract(who*.618))*(.80+.34*vn(q*33.+who));c=mix(c,vec3(.34,.20,.20),step(.86,fract(who*.377)));
  float chip=vn(q*11.+who*3.)*.7+vn(q*29.+who)*.3;ink=.9*smoothstep(.030,.012,abs(chip-.745));c=mix(c,vec3(.83,.47,.33),smoothstep(.745,.765,chip));ink=max(ink,.6*smoothstep(.79,.83,vn(q*vec2(9.,47.)+who)));}
 if(w_.x>.6){float e=vn(q*2.3+4.)*.7+vn(q*9.)*.3+.10*smoothstep(-.2,.6,q.y)-.05;float on=smoothstep(.575,.585,e);c=mix(c,vec3(.80,.72,.60)*(.86+.2*vn(q*19.)),on);ink=mix(ink,.7*smoothstep(.80,.84,vn(q*vec2(5.,4.)+vn(q*7.))),on);ink=max(ink,smoothstep(.022,.008,abs(e-.58)));}`;
/** Four boards on each side, with iron at the corners. Inside it is dark. */
const CRATE = `vec3 w_=abs(vM);vec2 q=w_.x>.6?vO.zy:w_.z>.6?vO.xy:vO.xz;float half_=w_.x>.6?${(BODY.deep / 2).toFixed(2)}:${(BODY.wide / 2).toFixed(2)};
 if(w_.y<.6){float y=(q.y+${(BODY.tall / 2).toFixed(2)})/${(BODY.tall / 4).toFixed(4)},i=floor(y),f=fract(y);q.x+=i*2.3+w_.x*5.;q.y+=.004*sin(q.x*11.);
  float g=vn(vec2(q.x*3.,q.y*66.)+i),r=vn(vec2(q.x*1.3,q.y*15.)+i*4.);c=mix(vec3(.40,.25,.16),vec3(.80,.56,.34),clamp(g*.45+r*.75-.1,0.,1.))*(.80+.36*hash(vec2(i,w_.x+3.)));c=mix(c,vec3(.64,.57,.51),.38*smoothstep(.55,.85,vn(q*vec2(2.4,9.)+2.)));
  ink=.85*smoothstep(.73,.78,vn(vec2(q.x*2.1,q.y*49.)+2.))*smoothstep(.34,.52,vn(q*vec2(2.,9.)+i));
  float gap=min(f,1.-f)+.05*(vn(vec2(q.x*9.,i))-.5);ink=max(ink,smoothstep(.085,.045,gap));
  float x=half_-abs(w_.x>.6?vO.z:vO.x),band=step(x,.062);vec2 nail=vec2(x-.031,(f-.5)*${(BODY.tall / 4).toFixed(4)});
  c=mix(c,mix(vec3(.20,.21,.27),vec3(.44,.45,.53),smoothstep(.45,.55,vn(vO.xy*13.+vO.z*9.))),band);ink=mix(ink,smoothstep(.016,.011,abs(length(nail)-.011)),band);c+=band*vec3(.5,.45,.4)*smoothstep(.009,.005,length(nail-vec2(.003,.004)));ink=max(ink,smoothstep(.007,.003,abs(x-.062)));}
 else{vec2 o=vec2(${(BODY.wide / 2).toFixed(2)},${(BODY.deep / 2).toFixed(2)})-abs(vO.xz);float e=min(o.x,o.y);c=e>.042?vec3(.13,.08,.07):vec3(.66,.46,.30);ink=smoothstep(.010,.004,abs(e-.042));}`;
/** The stones it is loaded with. */
const ROCK =
  "c=mix(vec3(.36,.35,.42),vec3(.66,.63,.66),vn(vO.xy*3.+vO.z*2.));ink=.6*smoothstep(.72,.78,vn(vO.xy*vec2(5.,9.)+vO.z*6.));";

/** Small pieces of one paint, drawn in one go. */
const one = (all: T.BufferGeometry[]) => mergeGeometries(all) as T.BufferGeometry;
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
float w=u>.72?.050*(1.-u)/.28:.016*smoothstep(0.,.3,u);p+=vec2(-d.y,d.x)*v*w;out_=smoothstep(0.,.12,a)*(1.-smoothstep(1.,1.4,head));
gl_Position=projectionMatrix*modelViewMatrix*vec4(p,.02*who,1.);}`,
      fragmentShader:
        "varying float u,v,out_;uniform float much;void main(){float line=smoothstep(.42,.58,abs(v));gl_FragColor=vec4(mix(mix(vec3(1.,.80,.36),vec3(1.,.95,.78),u*.6),vec3(.22,.13,.12),line*.85),much*out_*(.35+.6*u));}",
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

/** The wall, brick by brick around its mortar: none lies quite straight, and some are missing at the top. */
function bricks() {
  const [deep, high] = [1.9, 0.132];
  const all = [part(new T.BoxGeometry(0.17, WALL.tall - 0.12, deep - 0.06).translate(0, -0.05, 0), 1)];
  const rows = Math.round(WALL.tall / high);
  for (let j = 0, n = 0; j < rows; j++) {
    const long = 0.3;
    for (let i = -1; i < 7; i++, n++) {
      const from = Math.max(-deep / 2, -deep / 2 + (i + (j % 2 ? 0.5 : 0)) * long);
      const to = Math.min(deep / 2, -deep / 2 + (i + 1 + (j % 2 ? 0.5 : 0)) * long);
      if (to - from < 0.06 || (j > rows - 3 && chance(n, 2) < 0.34 * (j - rows + 3))) continue;
      const g = new T.BoxGeometry(0.2, high - 0.02, to - from - 0.02);
      g.rotateY(0.05 * (chance(n) - 0.5)).rotateX(0.03 * (chance(n, 4) - 0.5));
      all.push(part(g.translate(0.022 * (chance(n, 3) - 0.5), -WALL.tall / 2 + (j + 0.5) * high, (from + to) / 2), 0, n + 1)); // biome-ignore format: in a line
    }
  }
  return one(all);
}
/** The air as one draws it: small clouds with a line around them, which grow and come apart on their way. */
function puffs(now: Hour) {
  const g = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(1, 1);
  g.index = quad.index;
  g.setAttribute("position", quad.getAttribute("position"));
  g.setAttribute("who", new T.InstancedBufferAttribute(new Float32Array(PUFFS).map((_, i) => i), 1)); // biome-ignore format: in a line
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: now.time, much: { value: 0 }, stop: { value: 9 } },
      vertexShader: `attribute float who;uniform float time,stop;varying vec2 q;varying float l,w;
void main(){l=fract(time*.85+who*.618);w=who;q=position.xy*2.;float s=sin(who*2.4),a=.06+l*1.15,x=min(a,stop),over=max(0.,a-stop);
vec2 p=vec2(x,s*(.02+x*.30)+(s<0.?-1.:1.)*over*.7+.05*l*l);float big=mix(.13,.46,sqrt(l))*(.8+.35*fract(who*.37)),t=who*1.9+l*.8;
p+=mat2(cos(t),sin(t),-sin(t),cos(t))*position.xy*big;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,.05+.012*who,1.);}`,
      fragmentShader: `varying vec2 q;varying float l,w;uniform float much;
float blob(vec2 p){float d=9.;for(int i=0;i<6;i++){float a=float(i)*1.047+w;d=min(d,length(p-vec2(cos(a),sin(a))*.46)-.34-.07*sin(float(i)*2.7+w*3.));}return min(d,length(p)-.5);}
void main(){float d=blob(q),gone=smoothstep(.45,1.,l)*.55;d+=gone*(1.2-length(q-vec2(.25,.2)));float edge=mix(.13,.07,l),in_=1.-smoothstep(-.02,.02,d);if(in_<.02)discard;
float line=smoothstep(-edge-.03,-edge,d),low=smoothstep(.02,.10,blob(q*1.12+vec2(.16,-.22))+.02);vec3 c=mix(vec3(1.,.96,.84),vec3(.90,.74,.56),low);c=mix(c,vec3(.20,.13,.16),line);gl_FragColor=vec4(c,in_*much*(1.-smoothstep(.86,1.,l))*mix(.94,.82,l));}`,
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
  readonly #wheels: T.Object3D[];
  readonly #wall: T.Mesh;
  readonly #stones: T.Mesh;
  readonly #flaps = { value: 0 };
  readonly #empty = { value: 0 };
  readonly #puffs: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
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
    const both = [-1, 1];
    /** A thing with the ink around it. */
    const add = (to: T.Object3D, g: T.BufferGeometry, m: T.Material, line = 0.014) => {
      const mesh = new T.Mesh(g, m);
      mesh.add(outline(g, line));
      to.add(mesh);
      return mesh;
    };
    const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d);
    const boards = inked(now, BOARDS);
    const brass = inked(now, metal(".30,.17,.09", ".93,.64,.30"));
    const iron = inked(now, metal(".13,.13,.18", ".46,.47,.56"));
    // The rails, what they lie on, and a stop at either end. No two of the boards are cut alike.
    const lies = [-1.42, -0.72, 0, 0.72, 1.42];
    add(
      group,
      one([
        ...both.map((s) => part(at(box(3.2, 0.15, 0.12), 0, 0.3, s * 0.23), 0, 3 + s)),
        ...lies.map(
          (x, i) =>
          part(at(box(0.15 + 0.02 * chance(i), 0.22, 0.74 + 0.07 * chance(i, 3)).rotateY(0.08 * (chance(i, 5) - 0.5)), x, 0.11, 0.01 * i), 2, 7 + i), // biome-ignore format: in a line
        ),
        ...both.map((s) => part(at(box(0.1, 0.34, 0.7), s * 1.56, 0.42, 0), 2, 20 + s)),
      ]),
      boards,
    );
    add(
      group,
      one([
        ...both.map((s) => part(at(box(3.2, 0.04, 0.055), 0, 0.395, s * 0.23))),
        // What holds the rails down on each board.
        ...lies.flatMap((x) => both.map((s) => part(at(box(0.07, 0.03, 0.13), x, 0.385, s * 0.23)))),
      ]),
      iron,
      0.01,
    );
    add(
      group,
      one(both.flatMap((x) => both.map((z) => part(at(new T.SphereGeometry(0.05, 10, 7), x * 1.56, 0.64, z * 0.22))))), // biome-ignore format: in a line
      brass,
      0.012,
    );
    const shade = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 q;void main(){vec2 a=abs(q);gl_FragColor=vec4(.10,.05,.16,smoothstep(1.,.62,a.x)*smoothstep(1.,.2,a.y)*.6);}",
    });
    const dark = new T.Mesh(new T.PlaneGeometry(4, 1.7).rotateX(-Math.PI / 2), shade);
    dark.position.y = 0.03;
    group.add(dark);
    // The cart: a crate on four wheels, and a hoop that holds the balloon.
    const c = this.#cart;
    add(c, part(box(BODY.wide, BODY.tall, BODY.deep)), inked(now, CRATE)).position.y = 0.3;
    // Wooden wheels with an iron rim, and spokes, so that one sees them turn.
    const rim = (z: number) => {
      const edge = [[0.1, -0.022], [0.132, -0.022], [0.132, 0.022], [0.1, 0.022], [0.1, -0.022]] as const; // biome-ignore format: in a line
      return [
        part(at(new T.LatheGeometry(edge.map(([x, y]) => new T.Vector2(x, y)), 18).rotateX(Math.PI / 2), 0, 0, z * 0.285)), // biome-ignore format: in a line
        part(at(new T.CylinderGeometry(0.03, 0.036, 0.07, 9).rotateX((z * Math.PI) / 2), 0, 0, z * 0.3)),
      ];
    };
    const spokes = (z: number) =>
      [0, 1, 2].map((i) => part(at(box(0.215, 0.032, 0.03), 0, 0, 0).rotateZ((i * Math.PI) / 3).translate(0, 0, z * 0.285), 0, 30 + i)); // biome-ignore format: in a line
    this.#wheels = both.map((s) => {
      const wheel = new T.Group();
      add(wheel, one(both.flatMap(spokes)), boards, 0.009);
      add(wheel, one(both.flatMap(rim)), iron, 0.012);
      wheel.position.set(s * 0.25, 0.115, 0);
      c.add(wheel);
      return wheel;
    });
    add(
      c,
      one([
        part(at(new T.TorusGeometry(0.418, 0.02, 5, 28).rotateY(Math.PI / 2), -0.02, MOUTH.y, 0)),
        ...both.map((s) => part(at(new T.CylinderGeometry(0.022, 0.03, 0.16, 8), -0.02, 0.5, s * 0.16))),
        part(at(new T.TorusGeometry(0.085, 0.02, 5, 14).rotateY(Math.PI / 2), 0.61, MOUTH.y, 0)),
        // What holds its mouth, so that it always looks the same way.
        part(at(new T.CylinderGeometry(0.015, 0.02, 0.52, 7).rotateZ(-0.62), 0.47, 0.64, 0)),
      ]),
      brass,
      0.012,
    );
    const uniforms = { time: now.time, flaps: this.#flaps, empty: this.#empty };
    const skin = part(balloon());
    this.#rubber = new T.Mesh(
      skin,
      inked(now, RUBBER, { uniforms: { flaps: this.#flaps, empty: this.#empty }, ...FLUTTERS, glow: SHINES }), // biome-ignore format: in a line
    );
    // The string around its neck, with both of its ends hanging.
    const string = (points: readonly (readonly number[])[]) =>
      part(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(([x = 0, y = 0, z = 0]) => new T.Vector3(x, y, z))), 7, 0.0085, 5)); // biome-ignore format: in a line
    add(
      this.#rubber,
      one([
        ...[0.452, 0.468, 0.482].map((x) => part(at(new T.TorusGeometry(0.066, 0.0095, 5, 12).rotateY(Math.PI / 2 + 0.1), x, 0, 0))), // biome-ignore format: in a line
        string([
          [0.47, -0.05, 0.05],
          [0.44, -0.1, 0.1],
          [0.47, -0.17, 0.09],
          [0.45, -0.22, 0.1],
        ]),
        string([
          [0.47, -0.05, 0.05],
          [0.51, -0.09, 0.09],
          [0.5, -0.14, 0.11],
        ]),
      ]),
      inked(now, "c=mix(vec3(.62,.50,.36),vec3(.93,.84,.64),step(.45,fract(vO.y*60.+vO.z*60.+vO.x*30.)));"),
      0.008,
    );
    this.#rubber.add(outline(skin, 0.016, { uniforms, ...FLUTTERS }));
    c.add(this.#rubber);
    this.#stones = add(
      c,
      one(
        Array.from({ length: 11 }, (_, i) => {
          const r = 0.085 + 0.035 * chance(i, 3);
          const x = ((i % 6) / 5 - 0.5) * 0.56 + (i > 5 ? 0.05 : 0);
          return part(new T.DodecahedronGeometry(r).rotateY(i * 1.7).scale(1, 0.85, 1).translate(x, 0.03 * chance(i), i > 5 ? -0.14 : 0.15)); // biome-ignore format: in a line
        }),
      ),
      inked(now, ROCK),
      0.011,
    );
    this.#stones.position.y = 0.3 + BODY.tall / 2;
    group.add(c);
    this.#wall = add(group, bricks(), inked(now, BRICKS), 0.011);
    this.#air = streaks(now);
    this.#air.position.set(MOUTH.x + 0.04, MOUTH.y, 0);
    this.#puffs = puffs(now);
    this.#puffs.position.copy(this.#air.position);
    c.add(this.#air, this.#puffs);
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
    group.traverse((o) => {
      if (o.name === "ink") this.#lines.push(o);
    });
    this.set(null);
  }
  readonly #lines: T.Object3D[] = [];
  /** Whether its lines are drawn. */
  set inked(on: boolean) {
    for (const line of this.#lines) line.visible = on;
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
    this.#flaps.value = this.#calm ? 0 : this.#blows * (0.35 + 0.65 * (1 - this.#full));
    this.#empty.value = soft(0.15, 1, 1 - this.#full);
    this.#rubber.scale.set(long, size, size);
    this.#rubber.rotation.z = leans;
    this.#rubber.position.set(MOUTH.x - 0.56 * long * Math.cos(leans), MOUTH.y - 0.56 * long * Math.sin(leans), 0); // biome-ignore format: in a line
    const wall = Math.max(this.#stands, idea === "brick" ? k : 0);
    this.#wall.visible = wall > 0.01;
    this.#wall.position.set(WALL.x + 0.1, WALL.tall / 2 - (1 - wall) * (WALL.tall + 0.1), -0.55);
    const loaded = Math.max(this.#loaded, idea === "mass" ? k : 0);
    this.#stones.visible = loaded > 0.02;
    this.#stones.scale.setScalar(Math.max(0.01, loaded));
    type Told = Record<"much" | "stop", T.IUniform<number>>;
    const { much, stop } = this.#air.material.uniforms as Told;
    much.value = this.#blows;
    stop.value = wall > 0.5 ? WALL.x - x - MOUTH.x - 0.08 : 9;
    this.#air.visible = this.#blows > 0.01;
    this.#puffs.visible = this.#air.visible;
    const cloud = this.#puffs.material.uniforms as Told;
    cloud.much.value = much.value;
    cloud.stop.value = stop.value;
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
      say(f.name, Math.max(fx, now.flags?.[1] ? -1.3 : -1.12), -0.06 - under, 15, "#ffe7a8", show);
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
      say("האוויר", x + 0.98, high + 0.58, 17, GOLD, m);
      say(AIR, x + 0.98, high + 0.38, 15, GOLD, m);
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
