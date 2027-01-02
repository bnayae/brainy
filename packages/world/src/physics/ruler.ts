import * as T from "three";
import type { View } from "../town/live";
import { block } from "../ways/kit";
import { at, metal, one, outline, inked as painted, part } from "./ink";
import type { Hour } from "./light";
import { type Offer, Planets, type Reached } from "./planets";
import { Line } from "./things";
import { Arrow } from "./water";
import { FONT, type Word } from "./words";
import { ARCH, type Around, airOf, C, DISC, LEAP, POST, SUN, Worlds } from "./worlds";

/** In the other worlds the light comes from behind whoever plays. */
const AIR = { value: new T.Vector3(1, 1, 1) };
const inked: typeof painted = (now, code, { uniforms, head = "", glow = "", ...how } = {}) =>
  painted(now, code, { from: "vec3(-.66,.60,-.45)", ...how, uniforms: { ...uniforms, tint: AIR }, head: `uniform vec3 tint;${head}`, glow: `${glow}c*=tint;` }); // biome-ignore format: in a line
/** Gold as one paints it: soft bands of light that follow which way it looks. `side`: how high on its side a point is. */
const gold = (side: string) =>
  `float h_=vn(vO.xz*5.+vO.y*9.)*.6+vn(vO.xz*27.)*.4,y_=${side},k_=.62*clamp(dot(normalize(n.xz+1e-4),normalize(sun.xz)),-.4,1.)+.35*n.y+(h_-.5)*.30;c=mix(vec3(.24,.14,.07),vec3(.50,.33,.14),smoothstep(-.25,.45,k_)*smoothstep(-.1,.75,y_));c=mix(c,vec3(.92,.70,.34),.60*smoothstep(.30,.75,k_)*smoothstep(.30,.10,abs(y_-.62)));c+=vec3(.30,.25,.13)*smoothstep(.66,.95,k_)*smoothstep(.09,.02,abs(y_-.72));`;
/** The rim of the floor goes all around, so it has no dark side of its own: what one sees of it is lit. */
const SEEN = "n";
/** How wide and deep it is. */
const WIDE = 0.66;
const DEEP = 0.24;

/** A line of light over the ruler, and a word at its end. */
export interface Level {
  at: number;
  name?: string;
  kind: "earth" | "mine" | "came";
}
/** What one sees when nothing moves. */
export interface Leaps {
  /** Null: at home, in the orchard. */
  world: Around | null;
  /** At home: those that one may go to, from right to left. */
  offers?: readonly Offer[];
  /** In the end: all of them beside the ruler. */
  reached?: readonly Reached[];
  /** How strong it pulls here, next to the earth. */
  pull?: readonly [over: number, under: number];
  /** So many of its parts one looks at, of how many that the pull of the earth has, and what they are called. */
  shares?: readonly [over: number, under: number, name: string];
  /** They are wholes at first, and then one sees them cut. */
  cuts?: boolean;
  /** Metres that stand one on the other beside it, and by how many they are shared. */
  stack?: { metres: number; by: number };
  /** Up to how many metres it goes, and into how many parts each of them is cut. */
  tall: number;
  parts: number;
  levels: readonly Level[];
  /** How high somebody came, as a row of dots. */
  trail?: number;
}
/** What is shown in the air for a point at the side. */
export type Thinks = "arrows" | "share";
const HUES = { earth: "#8fdcff", mine: "#ffd76a", came: "#6dffb0" } as const;

/** The numbers, in one picture of four by four. */
function numbers() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size * 4;
  const x = c.getContext("2d") as CanvasRenderingContext2D;
  x.textAlign = "center";
  x.textBaseline = "middle";
  const write = () => {
    x.fillStyle = "#000";
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = "#fff";
    for (let i = 0; i < 16; i++) {
      x.font = `900 ${i > 8 ? 176 : 224}px ${FONT}`;
      x.fillText(`${i + 1}`, ((i % 4) + 0.5) * size, (Math.floor(i / 4) + 0.54) * size);
    }
  };
  write();
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.NoColorSpace;
  map.anisotropy = 8;
  // Once more when the letters of the app are here.
  void document.fonts?.load('900 40px "Rubik Variable"', "1").then(
    () => {
      write();
      map.needsUpdate = true;
    },
    () => {},
  );
  return map;
}

/** A bar of light with a line of ink around it. What fell out doesn't shine any more. */
const BAR = new T.ShaderMaterial({
  transparent: true,
  depthTest: false,
  depthWrite: false,
  vertexShader:
    "varying vec2 q;varying vec3 c;void main(){q=uv;c=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
  fragmentShader:
    "varying vec2 q;varying vec3 c;void main(){vec2 e=min(q,1.-q)/fwidth(q);float d=min(e.x,e.y),on=step(.9,c.r);vec3 v=mix(c*.82,c*1.12,q.y)+on*.16*smoothstep(.5,.0,abs(q.x-.5));gl_FragColor=vec4(mix(vec3(.16,.09,.05),v,smoothstep(1.5,2.6,d)),smoothstep(0.,1.,d));}",
});
/** A metre of glass. Of those that are shared only the lowest share shines. */
const GLASS = new T.ShaderMaterial({
  transparent: true,
  vertexShader:
    "varying vec2 q;varying vec3 c,n;void main(){q=uv;c=instanceColor;n=normal;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
  fragmentShader:
    "varying vec2 q;varying vec3 c,n;void main(){vec2 e=min(q,1.-q)/fwidth(q);float d=min(e.x,e.y),on=step(.5,c.r);vec3 v=c*(n.y>.5?1.18:n.x<-.5?mix(.78,1.1,q.y):.62);v+=on*.22*smoothstep(.06,.0,abs(q.x-.24-.12*q.y))*step(n.x,-.5);gl_FragColor=vec4(mix(vec3(.05,.10,.17),v,smoothstep(1.2,2.4,d)),mix(.72,.95,on));}",
});
const LIT = new T.Color().setRGB(0.56, 0.86, 1, T.LinearSRGBColorSpace);
const DIM = new T.Color().setRGB(0.26, 0.52, 0.76, T.LinearSRGBColorSpace);
/** How wide they are, and how long one takes to come down on the others, in seconds. */
const METRE = 0.36;
const COMES = 0.32;
const BALL = new T.SphereGeometry(0.075, 16, 12);
const light = (c: string) =>
  new T.MeshBasicMaterial({ color: new T.Color().setStyle(c, T.LinearSRGBColorSpace), toneMapped: false });
const m4 = new T.Matrix4();
const o3 = new T.Object3D();
const GOLDEN = new T.Color().setRGB(1, 0.84, 0.36, T.LinearSRGBColorSpace);
const FALLEN = new T.Color().setRGB(0.66, 0.58, 0.46, T.LinearSRGBColorSpace);
const at3 = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
/** All of the ruler, which goes up so many metres, whoever jumps beside it, and the edge of the disc under both. */
export const worldView = (tall: number, all = false): View => {
  const shot = (share: number, fov: number, base: number, least: number): View["wide"] => {
    const high = Math.max(tall, least) / share;
    const back = high / (2 * Math.tan((fov * Math.PI) / 360));
    const y = high * base;
    return { from: [POST.x - back, y, -2.05], to: [POST.x, y - back * 0.05, -2.05], fov };
  };
  const stand: [number, number, number] = [LEAP.x, LEAP.z, Math.PI / 2];
  // In the end everything is a little further, so that what stands beside it fits too.
  return { wide: shot(0.43, 41, 0.34, 4.4), tall: shot(all ? 0.5 : 0.45, 60, 0.28, 5.6), stand: { wide: stand, tall: stand } }; // biome-ignore format: in a line
};
const [from, to] = [new T.Vector3(), new T.Vector3()];

export class Ruler {
  readonly group = new T.Group();
  readonly worlds: Worlds;
  readonly #now: Hour;
  readonly #tall: T.IUniform<number> = { value: 4 };
  readonly #parts: T.IUniform<number> = { value: 10 };
  readonly #map = numbers();
  readonly #post: T.Mesh;
  readonly #cap: T.Object3D;
  readonly #disc: T.Group;
  readonly #levels = (Object.keys(HUES) as Level["kind"][]).map((kind) => ({
    kind,
    line: new Line(HUES[kind], 0.016, true),
    soft: new Line(HUES[kind], 0.05, true),
    ball: new T.Mesh(BALL, light(HUES[kind])),
  }));
  readonly #trail = new T.InstancedMesh(new T.SphereGeometry(0.045, 10, 8), light("#ffffff"), 40);
  readonly planets: Planets;
  /** From where one sees it now. It is always the same object, and goes along while the ruler grows. */
  readonly view: View = worldView(7);
  /** How high somebody is now, how far the spring is pressed (or, over zero, how far it jumped up), and how dark it is. */
  up = 0;
  press = 0;
  dark = 0;
  readonly #arrows = [new Arrow(), new Arrow(), new Arrow()] as const;
  readonly #bars: T.InstancedMesh;
  readonly #stack: T.InstancedMesh;
  /** For how long each metre of it has been there. */
  readonly #born: number[] = [];
  readonly #ties = [0, 1, 2, 3, 4, 5].map(() => new Line(HUES.came, 0.03, true));
  readonly #plate: T.Object3D;
  readonly #veil: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  #goal = 4;
  #idea: Thinks | null = null;
  #since = 0;
  #is: Leaps | null = null;

  constructor(now: Hour, tex: Record<string, T.Texture>, view: T.Texture | undefined) {
    // In the other worlds the light is theirs, and it is never night over what one reads.
    this.#now = { ...now, night: { value: 0 }, dusk: { value: 0 }, sun: { value: SUN } };
    this.worlds = new Worlds(tex.globe, this.#tall, now.time);
    const all = this.#now;
    // Its face is drawn by the metre, so that it grows by pulling it up.
    const face = inked(
      all,
      `float y=vP.y,i=floor(y+1e-3),k=fract(y),odd=mod(i,2.);vec2 q=vec2(vO.z,y);bool front=vM.x<-.5;
 float w=${(WIDE / 2).toFixed(3)}-abs(vO.z),e=front?min(min(w,k),1.-k):min(${(DEEP / 2).toFixed(3)}-abs(vO.x),min(k,1.-k));
 float g=vn(vec2(q.x*9.+i*7.,y*4.))*.5+vn(vec2(q.x*34.,y*9.+i*3.))*.5;
 vec3 cream=mix(vec3(.80,.72,.58),vec3(.96,.91,.81),g),rust=mix(vec3(.50,.24,.11),vec3(.80,.44,.22),g);c=mix(cream,rust,odd);
 ink=.22*smoothstep(.79,.82,vn(vec2(q.x*57.,y*7.+i)))*smoothstep(.55,.65,vn(vec2(q.x*7.+i,y*2.)));
 // the frame of wood, and a line on both its sides
 float rim=step(e,.055);float grain=vn(vec2(y*3.+q.x*40.,q.x*50.+y))*.6+vn(vec2(y*17.,q.x*9.))*.4;c=mix(c,mix(vec3(.30,.16,.08),vec3(.62,.36,.17),grain),rim);ink=mix(ink,0.,rim);ink=max(ink,max(smoothstep(.012,.006,abs(e-.055)),smoothstep(.009,.004,e)));
 if(front){vec3 mark=mix(vec3(.16,.11,.20),vec3(.99,.95,.86),odd);
  float t=y*parts,n=floor(t+.5),d=abs(t-n)/parts,whole=step(abs(mod(n,parts)),.01)+step(abs(mod(n,parts)-parts),.01),half_=parts>9.?step(abs(mod(n,parts)-5.),.01):1.,len=parts>9.?mix(.10,.16,half_):.24;
  float from=vO.z+${(WIDE / 2 - 0.055).toFixed(3)};float tick=(1.-min(1.,whole))*smoothstep(.013,.007,d)*step(0.,from)*smoothstep(len+.006,len,from);c=mix(c,mark,tick);ink*=1.-tick;
  vec2 u=(vec2(vO.z-.065,k-.60)/vec2(.56,.56))+.5;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec2 cell=vec2(mod(i,4.),floor(i/4.));
   vec2 a_=(cell+vec2(u.x,1.-u.y))/4.;a_.y=1.-a_.y;float a=textureGrad(map,a_,vec2(dFdx(vO.z)*.45,0.),vec2(0.,dFdy(y)*.45)).r,h=max(.06,fwidth(a)*.7);a=smoothstep(.5-h,.5+h,a);c=mix(c,mark,a);ink*=1.-a;}}`,
      {
        uniforms: { parts: this.#parts, map: { value: this.#map } },
        head: "uniform float parts;uniform sampler2D map;",
      },
    );
    const body = part(new T.BoxGeometry(DEEP, 1, WIDE).translate(0, 0.5, 0), 1);
    this.#post = new T.Mesh(body, face);
    this.#post.add(outline(body, 0.011));
    this.#post.position.set(POST.x, 0, POST.z);
    const cap = gold("fract(vO.y*3.+.3)");
    const mesh = (g: T.BufferGeometry, code: string, line: number, from?: string) => {
      const m = new T.Mesh(g, inked(all, code, { from }));
      m.add(outline(g, line));
      return m;
    };
    this.#cap = new T.Group();
    this.#cap.add(
      mesh(
        one([
          part(at(block(DEEP + 0.1, 0.07, WIDE + 0.1, 0.02), 0, 0.035, 0)),
          part(at(new T.ConeGeometry(0.17, 0.2, 14), 0, 0.16, 0)),
          part(at(new T.CylinderGeometry(0.022, 0.055, 0.26, 10), 0, 0.33, 0)),
        ]),
        cap,
        0.011,
      ),
    );
    this.#cap.position.set(POST.x, 4, POST.z);
    const foot = mesh(part(at(new T.CylinderGeometry(0.56, 0.62, 0.11, 30), POST.x, 0.055, POST.z)), metal(".10,.09,.15", ".30,.28,.38"), 0.016); // biome-ignore format: in a line
    this.#disc = new T.Group();
    this.#disc.add(this.#floor(all, tex), mesh(part(at(new T.CylinderGeometry(DISC + 0.05, DISC - 0.02, 0.3, 72, 1, true), C.x, -0.17, C.z)), gold("(vO.y+.32)/.3"), 0.012, SEEN), mesh(part(new T.TorusGeometry(DISC + 0.02, 0.045, 8, 96).rotateX(Math.PI / 2).translate(C.x, -0.01, C.z)), gold(".55+vO.y*4."), 0.009, SEEN)); // biome-ignore format: in a line
    this.group.add(this.#disc, this.#post, this.#cap, foot, this.#gate(all, view), this.worlds.group);
    for (const { line, soft, ball } of this.#levels) this.group.add(soft.mesh, line.mesh, ball);
    this.group.add(this.#trail);
    this.planets = new Planets(now, tex.globe, gold("vO.y*2.2"));
    this.group.add(this.planets.group, ...this.#ties.map((t) => t.mesh), ...this.#arrows.map((a) => a.mesh));
    this.#stack = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), GLASS, 28);
    this.#stack.frustumCulled = false;
    this.#stack.setColorAt(0, LIT);
    this.group.add(this.#stack);
    this.#bars = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateY(-Math.PI / 2), BAR, 40); // biome-ignore format: in a line
    this.#bars.frustumCulled = false;
    this.#bars.renderOrder = 6;
    this.group.add(this.#bars);
    const plate = mesh(part(at(new T.CylinderGeometry(0.4, 0.43, 0.06, 40), 0, 0, 0)), metal(".16,.22,.42", ".62,.72,.95"), 0.01); // biome-ignore format: in a line
    const glow = new T.Mesh(
      new T.PlaneGeometry(1.9, 1.9).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader:
          "varying vec2 q;void main(){q=(uv-.5)*1.9;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 q;void main(){float r=length(q),w=fwidth(r),l=smoothstep(.022+w,.010,abs(r-.60))+.8*smoothstep(.014+w,.006,abs(r-.51));float a=max(l,.85*smoothstep(.66,.60,r)+.5*smoothstep(.95,.62,r)*step(.6,r)*.8);gl_FragColor=vec4(mix(vec3(.60,.36,.98),vec3(1.,.95,1.),l),a);}",
      }),
    );
    glow.position.set(LEAP.x, 0.02, LEAP.z);
    this.#plate = plate;
    plate.position.set(LEAP.x, 0.05, LEAP.z);
    this.#disc.add(plate, glow);
    this.#veil = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { dark: { value: 0 }, at: { value: new T.Vector3() }, wide: { value: 1 } },
        vertexShader: "varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}",
        // It closes around whoever jumps, as in an old film, and opens in another world.
        fragmentShader:
          "varying vec2 q;uniform float dark,wide;uniform vec3 at;void main(){float r=length((q-clamp(at.xy,-.8,.8))*vec2(wide,1.)),o=(1.-dark)*(1.-dark)*3.2,w=fwidth(r)*1.5;gl_FragColor=vec4(.035,.03,.085,smoothstep(o-w,o+w,r)*step(.001,dark));}",
      }),
    );
    this.#veil.renderOrder = 99;
    this.#veil.frustumCulled = false;
    this.#veil.visible = false;
    this.group.add(this.#veil);
    this.#trail.frustumCulled = false;
    this.group.visible = false;
  }
  /** The stones of the way, which lie on the disc as well. */
  #floor(now: Hour, tex: Record<string, T.Texture>) {
    const m = inked(
      now,
      `vec2 p=vP.xz;vec3 t=texture2D(paving,p.yx/vec2(2.3,1.556)*1.05).rgb;float l=dot(t,vec3(.33));c=mix(vec3(l*l),t*t,.62)*vec3(1.42,1.33,1.16)*(.80+.36*vn(p*.8));
 ink=.75*smoothstep(.28,.15,l);float r=length(p-vec2(${C.x.toFixed(2)},${C.z.toFixed(2)}));ink=max(ink,smoothstep(.03,.01,abs(r-${(DISC - 0.07).toFixed(2)})));
 vec2 s=normalize(vec2(${SUN.x.toFixed(3)},${SUN.z.toFixed(3)})),q=p-vec2(${POST.x.toFixed(2)},${POST.z.toFixed(2)});float w=abs(dot(q,vec2(-s.y,s.x)));shadow=step(0.,-dot(q,s))*smoothstep(.37,.35,w);
 q=p-vec2(${ARCH.x.toFixed(2)},${ARCH.z.toFixed(2)});w=abs(dot(q,vec2(-s.y,s.x)));shadow=max(shadow,step(0.,-dot(q,s))*smoothstep(.72,.70,w));`,
      {
        uniforms: { paving: { value: tex.paving } },
        head: "uniform sampler2D paving;float shadow;",
        glow: "c*=mix(vec3(1.),vec3(.34,.32,.46),shadow);",
      },
    );
    const g = part(new T.CircleGeometry(DISC, 72).rotateX(-Math.PI / 2).translate(C.x, 0.005, C.z));
    return new T.Mesh(g, m);
  }
  /** An arch of six stones that are the same, and one of them shines: a sixth. Through it one sees where it leads. */
  #gate(now: Hour, view: T.Texture | undefined) {
    const group = new T.Group();
    const [inner, outer, deep, high] = [0.62, 0.98, 0.34, 1.02];
    const stones: T.BufferGeometry[] = [];
    let bright: T.BufferGeometry | null = null;
    for (let i = 0; i < 6; i++) {
      const shape = new T.Shape();
      const [a, b] = [(i * Math.PI) / 6 + 0.018, ((i + 1) * Math.PI) / 6 - 0.018];
      shape.absarc(0, 0, outer, a, b, false);
      shape.absarc(0, 0, inner, b, a, true);
      shape.closePath();
      const g = new T.ExtrudeGeometry(shape, { depth: deep, curveSegments: 5, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 }); // biome-ignore format: in a line
      const stone = part(at(g, 0, high, -deep / 2), 0, i + 1);
      if (i === 2) bright = stone;
      else stones.push(stone);
    }
    for (const s of [-1, 1])
      for (let j = 0; j < 3; j++)
        stones.push(part(at(block(outer - inner, high / 3 - 0.02, deep + 0.03, 0.03), (s * (inner + outer)) / 2, ((j + 0.5) * high) / 3, 0), 0, 8 + j * 2 + s)); // biome-ignore format: in a line
    const code = (
      base: string,
    ) => `float h=hash(vec2(vPart.y,3.)),b=vn(vO.xy*5.+vPart.y*3.)*.6+vn(vO.xy*17.+vO.z*7.)*.4;${base}
 float v_=abs(vn(vO.xy*4.+vPart.y*5.+vO.z*3.)-.5);ink=.7*smoothstep(.016,.006,v_)*smoothstep(.58,.66,vn(vO.xy*3.+vPart.y*9.));`;
    const stone = new T.Mesh(one(stones), inked(now, code("c=mix(vec3(.40,.33,.27),vec3(.80,.69,.54),b)*(.78+.34*h);"))); // biome-ignore format: in a line
    stone.add(outline(stone.geometry, 0.01));
    const lit = new T.Mesh(bright as T.BufferGeometry, inked(now, code("c=mix(vec3(.80,.56,.10),vec3(1.,.90,.38),b*b+.2*vn(vO.xy*31.));"), { glow: "c=max(c,vec3(.90,.70,.20)*(.55+.6*b));" })); // biome-ignore format: in a line
    lit.add(outline(lit.geometry, 0.01));
    const hole = new T.Shape();
    hole.moveTo(-inner, 0);
    hole.lineTo(-inner, high);
    hole.absarc(0, high, inner, Math.PI, 0, true);
    hole.lineTo(inner, 0);
    const pane = new T.Mesh(
      new T.ShapeGeometry(hole, 16),
      new T.ShaderMaterial({
        uniforms: { view: { value: view ?? null }, has: { value: view ? 1 : 0 } },
        vertexShader:
          "varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 q;uniform sampler2D view;uniform float has;void main(){vec2 u=vec2(q.x/${(2 * inner).toFixed(2)}+.5,q.y/${(high + inner).toFixed(2)});u.x=.535+(u.x-.5)*.42;vec3 c=has>.5?texture2D(view,u).rgb:mix(vec3(.55,.45,.85),vec3(.95,.72,.80),u.y);gl_FragColor=vec4(c,1.);}`,
      }),
    );
    pane.position.z = -0.05;
    group.add(stone, lit, pane);
    group.position.set(ARCH.x, 0, ARCH.z);
    group.rotation.y = ARCH.turn;
    return group;
  }
  /** What is written at the arch, once one can go through it. */
  leads = "";
  set(is: Leaps | null) {
    this.#is = is;
    this.#idea = null;
    this.#goal = is?.tall ?? 4;
    if (is) this.#parts.value = is.parts;
    this.worlds.show(is?.world ?? null);
    this.planets.set(is?.offers ?? [], is?.reached ?? []);
    AIR.value.set(...(is?.world ? airOf(is.world) : ([1, 1, 1] as const)));
    this.pull(99);
  }
  /** What is marked there, while all the rest stays as it is. */
  mark({
    levels,
    tall,
    trail,
    stack,
    shares,
  }: Pick<Leaps, "levels" | "tall" | "trail" | "stack" | "shares">) {
    if (!this.#is) return;
    this.#is = { ...this.#is, levels, tall, trail, stack, shares };
    this.#goal = tall;
  }
  /** The ruler is pulled out, or pushed together, and the camera goes along. */
  pull(dt: number) {
    const now = Math.max(this.#goal, this.up + (this.up ? 1 : 0));
    this.#tall.value += (Math.min(16, now) - this.#tall.value) * (1 - Math.exp(-dt * 4));
    Object.assign(this.view, worldView(this.#tall.value, !!this.#is?.reached));
  }
  think(idea: Thinks | null) {
    this.#idea = idea;
    this.#since = 0;
  }
  /** The metres beside the ruler, as many as one set: each comes down on the others. Shared, they are cut into as many equal parts. */
  #stacks(dt: number, calm: boolean) {
    const it = this.#is?.stack;
    this.#stack.visible = !!it;
    if (!it) {
      this.#born.length = 0;
      return;
    }
    const { metres, by } = it;
    const cut = by > 1;
    const all = cut ? by : metres;
    const each = cut ? metres / by : 1;
    this.#born.length = Math.min(this.#born.length, all);
    for (let i = 0; i < all; i++) {
      // Those that were there when it is cut stay where they are.
      const since = calm || cut ? COMES : (this.#born[i] ?? 0) + dt;
      this.#born[i] = since;
      const left = 1 - Math.min(1, since / COMES);
      const at = POST.z + WIDE / 2 + 0.05 + METRE / 2;
      o3.position.set(POST.x, i * each + 0.9 * left * left, at);
      o3.rotation.set(0, 0, 0);
      o3.scale.set(DEEP, each - 0.02, METRE * (1 - 0.3 * left));
      o3.updateMatrix();
      this.#stack.setMatrixAt(i, o3.matrix);
      this.#stack.setColorAt(i, cut && i ? DIM : LIT);
    }
    this.#stack.count = all;
    this.#stack.instanceMatrix.needsUpdate = true;
    if (this.#stack.instanceColor) this.#stack.instanceColor.needsUpdate = true;
  }
  /** What is shown for a point at the side: the forces, or how the pull is cut into parts. */
  #thinks(dt: number, big: number, metre: number, wide: boolean, words: Word[]) {
    const [gives, pulls, home] = this.#arrows;
    for (const a of this.#arrows) a.mesh.visible = false;
    this.#bars.visible = false;
    const is = this.#is;
    if (!is?.pull || !this.#idea) return;
    this.#since += dt;
    const [over, under] = is.pull;
    const k = Math.min(1, this.#since / 0.5);
    const say = (text: string, y: number, z: number, colour: string, size = 13) =>
      words.push({ key: "idea", text, at: new T.Vector3(3, y, z), size, colour, show: k });
    if (this.#idea === "arrows") {
      // The push is as long in every world, and only the other one changes.
      const long = 0.75 * big;
      const top = Math.max((wide ? 1.5 : 2.1) * big, (long * over) / under + (wide ? 0.15 : 0.5) * big);
      // On a wide page there is room beside the gate, and on a tall one over it.
      const z = LEAP.z - (wide ? 125 * metre : 0.62 * big);
      const [second, third] = [z - Math.max(0.75 * big, 50 * metre), z - Math.max(1.3 * big, 90 * metre)];
      gives.put(at3(3, 0.12, z), 1.5 * big, HUES.earth, k);
      pulls.put(at3(3, top, second), (-long * over) / under, HUES.mine, k);
      home.put(at3(3, top, third), -long, "#cfc6b4", k * 0.8);
      for (const a of this.#arrows) a.mesh.rotation.y = -Math.PI / 2;
      for (const a of this.#arrows) a.mesh.scale.x *= 1.3 * big;
      say("הדחיפה", 1.72 * big, z, HUES.earth);
      say("המשיכה", top + 0.2 * big, second, HUES.mine);
      // Under it, so that the two words never run into one another.
      say("בארץ", top - long - 8 * metre, third, "#e6dfd0", 12);
      return;
    }
    const [there, of, name] = is.shares ?? [over, under, ""];
    // All of the pull of the earth, and under it what is there of it: the parts that are too many fall out.
    this.#bars.visible = true;
    // As large in every step.
    const all = (wide ? 2.5 : 1.98) * big;
    const long = all * Math.min(1, under / over);
    const each = long / of;
    const [mid, high] = [LEAP.z - (wide ? 168 * metre : 0.63 * big), 0.32 * big];
    const left = mid - all / 2;
    let n = 0;
    // First there are wholes, and then one sees how each of them is cut.
    const cut = is.cuts ? Math.min(1, Math.max(0, this.#since - 0.5) / 0.35) : 1;
    const put = (i: number, y: number, falls: number, lean: number, bright: number) => {
      // Until it is cut, the parts of a whole lie close together around its middle.
      const from = Math.floor(i / of) * of;
      const middle = (from + Math.min(from + of, Math.max(there, of))) / 2;
      o3.position.set(3, y - falls, left + (i + 0.5 - (1 - cut) * 0.14 * (i + 0.5 - middle)) * each);
      o3.rotation.set(lean, 0, 0);
      o3.scale.set(0.05, high, each * 0.86);
      o3.updateMatrix();
      this.#bars.setMatrixAt(n, o3.matrix);
      this.#bars.setColorAt(n++, bright ? GOLDEN : FALLEN); // biome-ignore format: in a line
    };
    const [top, low] = wide ? [1.75 * big, 0.6 * big] : [3.62 * big, 2.72 * big];
    for (let i = 0; i < of; i++) put(i, top, 0, 0, 1);
    const falls = Math.min(1, Math.max(0, this.#since - 1.2) / 0.7) ** 2;
    for (let i = 0; i < Math.max(there, of); i++) {
      // Those on the left fall, so that what is left is counted from the ruler.
      const stays = i >= of - there;
      const by = Math.abs(Math.sin(i * 12.9 + 1) * 43.7) % 1;
      put(i, low, stays ? 0 : falls * (0.16 + 0.24 * by) * big, stays ? 0 : falls * (by - 0.5) * 1.3, stays || !falls ? 1 : 0); // biome-ignore format: in a line
    }
    this.#bars.count = n;
    this.#bars.instanceMatrix.needsUpdate = true;
    if (this.#bars.instanceColor) this.#bars.instanceColor.needsUpdate = true;
    say("הכבידה של כדור הארץ", top + high * 0.95, mid, "#fff0c4");
    say(name, low + high * 0.95, mid, "#fff0c4");
  }
  step(dt: number, eye: T.PerspectiveCamera, show: number, words: Word[], calm: boolean) {
    const is = this.#is;
    this.group.visible = (!!is && show > 0) || this.dark > 0;
    const { dark, at: middle, wide } = this.#veil.material.uniforms as Record<string, T.IUniform>;
    this.#veil.visible = this.dark > 0;
    if (dark) dark.value = this.dark;
    if (wide) wide.value = eye.aspect;
    if (middle) middle.value.copy(from.set(LEAP.x, 1 + this.up, LEAP.z).project(eye));
    if (!is) return;
    this.pull(calm ? 99 : dt);
    const tall = this.#tall.value;
    this.#disc.visible = !!is.world;
    this.#post.scale.y = tall;
    this.#cap.position.y = tall;
    // The spring gives way under the feet, and throws them up.
    this.#plate.position.y = 0.05 + 0.05 * this.press;
    this.worlds.step(eye.position, eye.aspect < 1);
    const front = POST.x - DEEP / 2 - 0.05;
    // How much a pixel of the page is there, on a phone.
    const metre =
      (2 * (front - eye.position.x) * Math.tan((eye.fov * Math.PI) / 360)) / (eye.aspect < 1 ? 780 : 400);
    const big = Math.max(1, metre * (eye.aspect < 1 ? 62 : 40));
    this.#stacks(dt, calm);
    // What stands on its right side is between it and the names.
    const beside = is.stack ? METRE + 0.05 : 0;
    this.#thinks(dt, big, metre, eye.aspect > 1, words);
    const side = 26 * metre;
    this.planets.step(this.#now.time.value, show, words, { x: front, z: POST.z, side: WIDE / 2 + side, big: 14 * metre }); // biome-ignore format: in a line
    this.#ties.forEach((t, i) => {
      const r = is.reached?.[i];
      if (!r) t.hide();
      else t.put(from.set(front, r.at, POST.z - WIDE / 2), to.set(front, r.at, POST.z + WIDE / 2), show);
    });
    /** So high the last name on the right was, and each of them is a little over the one before it. */
    let under = -9;
    const all = [...is.levels].sort((a, b) => a.at - b.at);
    /** And so low the one over it on the left is, from the top down. */
    const highest = Math.max(...all.map((l) => l.at));
    for (const { kind, line, soft, ball } of this.#levels) {
      const level = all.find((l) => l.kind === kind);
      ball.visible = !!level;
      if (level) continue;
      line.hide();
      soft.hide();
    }
    for (const level of all) {
      const mine = this.#levels.find((l) => l.kind === level.kind);
      if (!mine) continue;
      const { line, soft, ball } = mine;
      // Over all of the ruler, and out to its left, where its name is. Whoever stands there would hide a low one.
      // Beside the metres it is on their side.
      const way = level.at > 2.2 && !(is.stack && level.kind === "mine") ? -1 : 1;
      to.set(front, level.at, POST.z + way * (WIDE / 2 + (way < 0 ? 24 * metre : beside + 7 * metre)));
      const thick = Math.max(0.6, metre * 62);
      line.mesh.scale.x = line.mesh.scale.z = thick;
      line.put(from.set(front, level.at, POST.z - (way * WIDE) / 2), to);
      soft.put(from, to, 0.28);
      ball.position.copy(to);
      ball.scale.setScalar(thick);
      if (!level.name) continue;
      const half = level.name.length * 2.7 * metre;
      const at = new T.Vector3(
        front,
        level.at,
        to.z + (way > 0 ? half + 6 * metre : eye.aspect > 1 ? -half - 6 * metre : -0.5 * half),
      );
      if (way < 0) {
        // On a tall page it is over its line, where there is room, and on a wide one at its end.
        if (eye.aspect < 1) at.y += 11 * metre;
        const gap = highest - level.at;
        if (gap > 0) at.y -= Math.max(0, 20 * metre - gap);
      } else {
        at.y = Math.max(at.y, under + (/\//.test(level.name) ? 27 : 19) * metre);
        under = at.y;
      }
      words.push({ key: level.kind, text: level.name, at, size: /\//.test(level.name) ? 17 : 13, colour: HUES[level.kind] }); // biome-ignore format: in a line
    }
    // Right before its feet, where nothing else is written. While one chooses the worlds stand there, so it is over it.
    if (this.leads && !is.reached) {
      const at = is.world ? new T.Vector3(ARCH.x - 0.3, -0.05 - 9 * metre, ARCH.z) : new T.Vector3(ARCH.x - 0.3, 2.08 + 9 * metre, ARCH.z); // biome-ignore format: in a line
      words.push({ key: "gate", text: this.leads, at, size: 14, colour: "#ffe08a" });
    }
    let n = 0;
    for (let y = 0.3; is.trail && y < is.trail - 0.1 && n < 40; y += Math.max(0.3, is.trail / 24))
      this.#trail.setMatrixAt(n++, m4.makeScale(big, big, big).setPosition(LEAP.x, y, LEAP.z));
    this.#trail.count = n;
    this.#trail.visible = n > 0;
    this.#trail.instanceMatrix.needsUpdate = true;
  }
}
