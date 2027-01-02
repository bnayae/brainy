import * as T from "three";
import { block } from "../ways/kit";
import { at, metal, one, outline, inked as painted, part } from "./ink";
import type { Hour } from "./light";
import { Line } from "./things";
import { FONT, type Word } from "./words";
import { airOf, C, DISC, LEAP, POST, SUN, type WorldId, Worlds } from "./worlds";

/** The gate stands beside the ruler, and both look at the way. */
const GATE = { x: 3.75, z: -3.25 };
/** In the other worlds the light comes from behind whoever plays. */
const AIR = { value: new T.Vector3(1, 1, 1) };
const inked: typeof painted = (now, code, { uniforms, head = "", glow = "", ...how } = {}) =>
  painted(now, code, { from: "vec3(-.66,.60,-.45)", ...how, uniforms: { ...uniforms, tint: AIR }, head: `uniform vec3 tint;${head}`, glow: `${glow}c*=tint;` }); // biome-ignore format: in a line
/** Gold as one paints it: soft bands of light that follow which way it looks. `side`: how high on its side a point is. */
const gold = (side: string) =>
  `float h_=vn(vO.xz*5.+vO.y*9.)*.6+vn(vO.xz*27.)*.4,y_=${side},k_=.62*clamp(dot(normalize(n.xz+1e-4),normalize(sun.xz)),-.4,1.)+.35*n.y+(h_-.5)*.30;c=mix(vec3(.24,.14,.07),vec3(.50,.33,.14),smoothstep(-.25,.45,k_)*smoothstep(-.1,.75,y_));c=mix(c,vec3(.92,.70,.34),.60*smoothstep(.30,.75,k_)*smoothstep(.30,.10,abs(y_-.62)));c+=vec3(.30,.25,.13)*smoothstep(.66,.95,k_)*smoothstep(.09,.02,abs(y_-.72));`;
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
  world: WorldId | null;
  /** Up to how many metres it goes, and into how many parts each of them is cut. */
  tall: number;
  parts: number;
  levels: readonly Level[];
  /** How high somebody came, as a row of dots. */
  trail?: number;
}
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

const BALL = new T.SphereGeometry(0.075, 16, 12);
const light = (c: string) =>
  new T.MeshBasicMaterial({ color: new T.Color().setStyle(c, T.LinearSRGBColorSpace), toneMapped: false });
const m4 = new T.Matrix4();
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
    const mesh = (g: T.BufferGeometry, code: string, line: number) => {
      const m = new T.Mesh(g, inked(all, code));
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
    this.#disc.add(this.#floor(all, tex), mesh(part(at(new T.CylinderGeometry(DISC + 0.05, DISC - 0.02, 0.3, 72, 1, true), C.x, -0.17, C.z)), gold("(vO.y+.32)/.3"), 0.012), mesh(part(new T.TorusGeometry(DISC + 0.02, 0.045, 8, 96).rotateX(Math.PI / 2).translate(C.x, -0.01, C.z)), gold(".55+vO.y*4."), 0.009)); // biome-ignore format: in a line
    this.group.add(this.#disc, this.#post, this.#cap, foot, this.#gate(all, view), this.worlds.group);
    for (const { line, soft, ball } of this.#levels) this.group.add(soft.mesh, line.mesh, ball);
    this.group.add(this.#trail);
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
 q=p-vec2(${GATE.x.toFixed(2)},${GATE.z.toFixed(2)});w=abs(dot(q,vec2(-s.y,s.x)));shadow=max(shadow,step(0.,-dot(q,s))*smoothstep(.72,.70,w));`,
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
    group.position.set(GATE.x, 0, GATE.z);
    group.rotation.y = -Math.PI / 2;
    return group;
  }
  set(is: Leaps | null) {
    this.#is = is;
    if (is) this.#tall.value = is.tall;
    if (is) this.#parts.value = is.parts;
    this.worlds.show(is?.world ?? null);
    AIR.value.set(...(is?.world ? airOf(is.world) : ([1, 1, 1] as const)));
  }
  step(eye: T.PerspectiveCamera, show: number, words: Word[]) {
    const is = this.#is;
    this.group.visible = !!is && show > 0;
    if (!is) return;
    const tall = this.#tall.value;
    this.#disc.visible = !!is.world;
    this.#post.scale.y = tall;
    this.#cap.position.y = tall;
    this.worlds.step(eye.position, eye.aspect < 1);
    const front = POST.x - DEEP / 2 - 0.05;
    // How much a pixel of the page is there, on a phone.
    const metre =
      (2 * (front - eye.position.x) * Math.tan((eye.fov * Math.PI) / 360)) / (eye.aspect < 1 ? 780 : 400);
    for (const { kind, line, soft, ball } of this.#levels) {
      const level = is.levels.find((l) => l.kind === kind);
      ball.visible = !!level;
      if (!level) {
        line.hide();
        soft.hide();
        continue;
      }
      // Over all of the ruler, and out to its left, where its name is. Whoever stands there would hide a low one.
      const way = level.at > 2.2 ? -1 : 1;
      to.set(front, level.at, POST.z + way * (WIDE / 2 + (way < 0 ? 0.5 : 0.14)));
      line.put(from.set(front, level.at, POST.z - (way * WIDE) / 2), to);
      soft.put(from, to, 0.28);
      ball.position.copy(to);
      if (!level.name) continue;
      // The name lies over its line, and under the line of another that is close above it.
      const close = is.levels.some((l) => l !== level && l.at > level.at && l.at - level.at < tall * 0.06);
      const half = level.name.length * 2.7 * metre;
      const at = new T.Vector3(front, level.at, to.z + (way < 0 ? -0.5 * half : half + 5 * metre));
      if (way < 0) at.y += (close ? -1 : 1) * tall * 0.032;
      words.push({ key: kind, text: level.name, at, size: 12, colour: HUES[kind] });
    }
    let n = 0;
    for (let y = 0.3; is.trail && y < is.trail - 0.1 && n < 40; y += Math.max(0.3, is.trail / 24))
      this.#trail.setMatrixAt(n++, m4.makeTranslation(LEAP.x, y, LEAP.z));
    this.#trail.count = n;
    this.#trail.visible = n > 0;
    this.#trail.instanceMatrix.needsUpdate = true;
  }
}
