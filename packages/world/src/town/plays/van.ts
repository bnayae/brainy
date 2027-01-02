import * as T from "three";
import { bytes, unpack } from "../../street/load";
import { unmirrored } from "../reflected";
import { sheet } from "./capuchin";
import type { Craft } from "./craft";
import { Crowd, chance, type Paint, SUN } from "./inked";
import { Shared } from "./shared";
import { ease, upto1 } from "./steps";

// The van that sells fruit: one shape with its drawing laid around it (model/van), and a line of ink. Its side opens when
// one comes near. The upper part goes up, the lower one comes down and is a counter, and then a line of bulbs lights up.

type Pair = [number, number];
interface File3D {
  /** A third of each point. */
  positions: Int16Array;
  /** And how thick the line is there. */
  normals: Int8Array;
  /** Where the line goes, and which part it belongs to: the van, what goes up, or the counter. */
  outs: Int8Array;
  uvs: Uint16Array;
  /** Inside it is less than nothing: how much of the light of its bulbs comes there. */
  shades: Int8Array;
  index: Uint16Array;
  /** Around what both parts turn: how high, and how far to the front. */
  hinge: Pair;
  sill: Pair;
  bulbs: [x: number, y: number, z: number][];
}
export const vanFiles = {
  shape: new URL("../../../assets/town/times/van.bin", import.meta.url).href,
  coat: new URL("../../../assets/town/times/van.avif", import.meta.url).href,
};
interface Made {
  shape: T.BufferGeometry;
  coat: T.Texture;
  file: File3D;
}
/** All the vans of a street are one shape and one drawing, and each has its own colour. */
export const vans = new Shared<Made>(
  async () => {
    const [b, coat] = await Promise.all([bytes(vanFiles.shape), sheet(vanFiles.coat)]);
    const file = unpack(b) as unknown as File3D;
    const shape = new T.BufferGeometry();
    for (const [name, a] of Object.entries({
      place: new T.BufferAttribute(file.positions, 4, true),
      facing: new T.BufferAttribute(file.normals, 4, true),
      outs: new T.BufferAttribute(file.outs, 4, true),
      uv: new T.BufferAttribute(file.uvs, 2, true),
      shade: new T.BufferAttribute(file.shades, 1),
    }))
      shape.setAttribute(name, a);
    shape.setIndex(new T.BufferAttribute(file.index, 1));
    shape.boundingSphere = new T.Sphere(new T.Vector3(0, 1.5, 0), 3.4);
    return { shape, coat, file };
  },
  ({ shape, coat }) => {
    shape.dispose();
    coat.dispose();
  },
);
/** So long the upper part is, and so steep it stands once it is open. The counter lies flat then. */
export const LID = { long: 0.838, steep: 1.24 } as const;
const OPENS = { up: LID.steep + 1.3, down: 1.62 } as const;

const PARTS = `attribute vec4 place,facing,outs;attribute float shade;uniform vec4 pins;uniform vec2 turns;
vec2 around(vec2 p,float a){return vec2(p.x*cos(a)+p.y*sin(a),p.y*cos(a)-p.x*sin(a));}
vec3 stands(out vec3 n,out vec3 o){vec3 p=place.xyz*3.;n=facing.xyz;o=outs.xyz;float w=outs.w*2.;
if(w>.5&&w<1.5){p.yz=pins.xy+around(p.yz-pins.xy,turns.x);n.yz=around(n.yz,turns.x);o.yz=around(o.yz,turns.x);}
else if(w>=1.5){p.yz=pins.zw+around(p.yz-pins.zw,-turns.y);n.yz=around(n.yz,-turns.y);o.yz=around(o.yz,-turns.y);}return p;}`;
const LIT = {
  vertexShader: `${PARTS}varying vec2 u;varying vec3 n,e;varying float s;
void main(){u=vec2(uv.x,1.-uv.y);s=shade/40.;vec3 f,o,p=stands(f,o);vec4 w=modelMatrix*vec4(p,1.);n=mat3(modelMatrix)*f;e=cameraPosition-w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform sampler2D map;uniform vec3 sun,paint;uniform float lit;varying vec2 u;varying vec3 n,e;varying float s;
void main(){vec3 c=texture2D(map,u).rgb,m=normalize(n)*(gl_FrontFacing?1.:-1.),v=normalize(e);float l=dot(m,sun)*.5+.5;
// The green of the drawing is the colour of this van, and everything else stays.
float g=dot(c,vec3(.3,.55,.15)),k=smoothstep(.10,.30,(c.g-max(c.r,c.b*.96))/max(c.g,.02));vec3 q=paint*g*3.5;q=mix(q,vec3(1.,.97,.9),smoothstep(.50,.85,g)*.32);c=mix(c,q,k);
if(s>2.){gl_FragColor=vec4(mix(c*.55,vec3(1.,.95,.78),lit),1.);return;}
if(s<0.){c*=-s*mix(vec3(.40,.38,.50),vec3(1.42,1.20,.92),lit)*(.72+.36*l);gl_FragColor=vec4(c,1.);return;}
// What its bulbs shine on has no side in the shade.
if(s>1.055){gl_FragColor=vec4(c*mix(vec3(.62,.58,.72),vec3(1.34,1.14,.90),lit)*(.86+.2*l),1.);return;}
vec3 d=c*vec3(.58,.52,.68),h=mix(c*1.06,vec3(1.,.96,.86),.12);c=mix(d,c,smoothstep(.20,.48,l));c=mix(c,h,smoothstep(.78,.97,l));
c*=s;
// The evening sky lies along its edges.
float r=1.-max(0.,dot(m,v));c+=vec3(.20,.27,.42)*smoothstep(.62,.95,r)*(.35+.4*max(m.y,0.));
gl_FragColor=vec4(c,1.);}`,
};
const LINE = {
  vertexShader: `${PARTS}uniform float thick;void main(){vec3 f,o,p=stands(f,o);vec4 w=modelMatrix*vec4(p,1.);
w.xyz+=normalize(mat3(modelMatrix)*o)*thick*facing.w*distance(cameraPosition,w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: "void main(){gl_FragColor=vec4(.16,.09,.11,1.);}",
};

/**
 * The same van behind a painting of it (stall.ts), which is seen only from its sides and from behind. It is open, and a little
 * larger. `aside` says how far to the side one looks. Gives what lets go of it.
 */
export function shell(craft: Craft, paint: string, lit: { value: number }, aside: string, back: number) {
  const { r, g, b } = new T.Color(paint).getRGB({ r: 0, g: 0, b: 0 }, T.SRGBColorSpace);
  const own: { dispose(): void }[] = [];
  const half = { value: 0 };
  const hides = (v: string) =>
    v.replace("void main(){", `${aside}void main(){if(aside()<.9){gl_Position=vec4(2.,2.,2.,1.);return;}`);
  const gives = vans.use(({ shape, coat, file }) => {
    const pins = { value: new T.Vector4(...file.hinge, ...file.sill) };
    const turns = { value: new T.Vector2(OPENS.up, OPENS.down) };
    for (const m of [
      new T.ShaderMaterial({
        vertexShader: hides(LIT.vertexShader),
        fragmentShader: LIT.fragmentShader,
        uniforms: {
          map: { value: coat },
          sun: { value: SUN },
          paint: { value: new T.Vector3(r, g, b) },
          lit: half,
          turns,
          pins,
        },
      }),
      new T.ShaderMaterial({
        vertexShader: hides(LINE.vertexShader),
        fragmentShader: LINE.fragmentShader,
        side: T.BackSide,
        uniforms: { turns, pins, thick: { value: 0.0013 } },
      }),
    ]) {
      own.push(m);
      const o = new T.Mesh(shape, m);
      o.frustumCulled = false;
      // In the painting its bulbs shine softer on the wood.
      o.onBeforeRender = () => {
        half.value = lit.value * 0.5;
      };
      o.scale.setScalar(LARGER);
      o.position.z = -back;
      craft.group.add(m.side === T.BackSide ? unmirrored(o) : o);
    }
  });
  return () => {
    for (const o of own) o.dispose();
    gives();
  };
}

/** What lies in it: how it looks, how wide each is, and how many of them lie in the trays before one gets to the next. */
export interface Goods {
  shape: T.BufferGeometry;
  skin: Paint;
  wide: number;
}
/** Where the three trays lean to the street, and the small boxes behind them (model/van/van.py). */
const TRAYS = { x: [-0.853, 0.035, 0.922], y: 1.13, z: 0.7, tilt: 0.5, wide: 0.81, deep: 0.62 } as const;
const BOXES = { x: [-0.974, -0.487, 0.035, 0.545, 1.044], y: 1.66, z: 0.16, wide: 0.39, deep: 0.2 } as const;
const MOST = 150;
/** How much larger it is behind a painting of it. */
const LARGER = 1.13;
/** Where fruit of this size lies in the trays of that one, two layers of it. */
export function* trays(wide: number) {
  const cols = Math.floor((TRAYS.wide * LARGER) / wide);
  const rows = Math.ceil((TRAYS.deep * LARGER) / wide);
  for (const x of TRAYS.x)
    for (let layer = 0; layer < 2; layer++)
      for (let r = 0; r < rows - layer; r++)
        for (let c = 0; c < cols - layer; c++) {
          const u = (c - (cols - 1 - layer) / 2) * (TRAYS.wide / cols);
          const v = ((r - (rows - 1 - layer) / 2) * TRAYS.deep) / rows;
          const up = -0.06 + (wide / LARGER) * (0.46 + layer * 0.5);
          const [s, k] = [Math.sin(TRAYS.tilt), Math.cos(TRAYS.tilt)];
          const seed = (x + 2) * 71 + layer * 31 + r * 7 + c;
          P.set(x + u, TRAYS.y + up * k - v * s, TRAYS.z + v * k + up * s).multiplyScalar(LARGER);
          Q.setFromEuler(E.set(0.3 + chance(seed), 0, chance(seed + 9) * 2 - 1));
          yield M.compose(P, Q, S.setScalar(wide));
        }
}
/** The box and the sack on the ground beside it (swing.ts): how far to the right, and to the front. */
export const BOX = [2.36, 2.3] as const;
export const SACK = [2.86, 2.2] as const;
const M = new T.Matrix4();
const P = new T.Vector3();
const Q = new T.Quaternion();
const S = new T.Vector3();
const E = new T.Euler();
/** From how near it opens, and how long that takes. */
const NEAR = 10.5;
const TAKES = 1.1;
/** So many bulbs, and how wide their light is. */
const SHINES = 0.42;

export class Van {
  /** How far it is open, from 0 to 1, and how bright its bulbs are. */
  open = 0;
  lit = 0;
  readonly #calm: boolean;
  readonly #gives: () => void;
  readonly #own: { dispose(): void }[] = [];
  readonly #turns = { value: new T.Vector2() };
  readonly #light = { value: 0 };
  /** And how many of each lie outside, where one sees them also when it is shut. */
  readonly #heaps: { crowd: Crowd; all: number; out: number }[];
  #shown = false;
  readonly #glow: T.MeshBasicMaterial;
  readonly #warm: T.MeshBasicMaterial;
  #t = 0;

  /**
   * `goods`: what lies in its trays, from left to right. `low`: nothing lies in them, because something stands there.
   * `beside`: a box and a sack of them stand next to it. `back`: so much further it stands from its box. */
  constructor(
    craft: Craft,
    calm: boolean,
    paint: string,
    goods: readonly Goods[],
    { low = false, back = 0, beside = false } = {},
  ) {
    this.#calm = calm;
    const { r, g, b } = new T.Color(paint).getRGB({ r: 0, g: 0, b: 0 }, T.SRGBColorSpace);
    const group = new T.Group();
    group.position.z = -back;
    craft.group.add(group);
    craft.own(this);
    this.#glow = craft.own(
      new T.MeshBasicMaterial({
        map: craft.own(soft([255, 186, 96])),
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        opacity: 0,
      }),
    );
    // What it throws on the stones: its shade, and before it the light that comes out of it.
    const dark = craft.own(soft([16, 10, 30], 1, 0.6));
    dark.colorSpace = T.SRGBColorSpace;
    const shade = craft.own(
      new T.MeshBasicMaterial({
        map: dark,
        transparent: true,
        depthWrite: false,
        opacity: 0.8,
      }),
    );
    const flat = craft.own(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    const under = new T.Mesh(flat, shade);
    under.scale.set(8.9, 1, 6.5);
    under.position.set(0.1, 0.018, 1.35 + back / 2);
    this.#warm = craft.own(this.#glow.clone());
    this.#warm.color.set("#ff9a50");
    const before = new T.Mesh(flat, this.#warm);
    before.scale.set(6.2, 1, 4.2);
    before.position.set(0, 0.021, 4 + back);
    for (const o of [under, before]) unmirrored(o).renderOrder = 1;
    group.add(under, before);
    this.#heaps = goods.map((it, i) => this.#heap(craft, it, i, goods.length, low, beside));
    for (const h of this.#heaps) group.add(h.crowd.group);
    this.#gives = vans.use(({ shape, coat, file }) => {
      const pins = { value: new T.Vector4(...file.hinge, ...file.sill) };
      const skin = new T.ShaderMaterial({
        ...LIT,
        uniforms: {
          map: { value: coat },
          sun: { value: SUN },
          paint: { value: new T.Vector3(r, g, b) },
          lit: this.#light,
          turns: this.#turns,
          pins,
        },
      });
      const line = new T.ShaderMaterial({
        ...LINE,
        side: T.BackSide,
        uniforms: { turns: this.#turns, pins, thick: { value: 0.0013 } },
      });
      this.#own.push(skin, line);
      for (const m of [skin, line]) {
        const o = new T.Mesh(shape, m);
        o.frustumCulled = false;
        group.add(m === line ? unmirrored(o) : o);
      }
      group.add(this.#bulbs(craft, file.bulbs));
    });
    craft.solid(0, -back + 0.15, 5.7, 1.9);
  }
  /** One after the other in the trays, and a second layer on them, as somebody who sells them lays them. */
  #heap(
    craft: Craft,
    { shape, skin, wide }: Goods,
    which: number,
    kinds: number,
    low: boolean,
    beside: boolean,
  ) {
    const all = new Crowd(craft, shape, MOST, skin);
    let n = 0;
    const lay = (x: number, y: number, z: number, size: number, seed: number) => {
      if (n >= MOST) return;
      Q.setFromEuler(E.set(chance(seed) * 1.6 - 0.5, chance(seed + 50) * 6, chance(seed + 90) * 1.4 - 0.7));
      all.set(n++, M.compose(P.set(x, y, z), Q, S.setScalar(size)));
    };
    if (beside) {
      const size = Math.min(wide, 0.16);
      for (let i = 0; i < 11; i++)
        lay(
          BOX[0] + ((i % 4) - 1.5) * size * 0.95 + 0.02 * chance(i),
          0.25 + 0.04 * chance(i + 7),
          BOX[1] + (Math.floor(i / 4) - 1) * size * 0.86,
          size,
          i + 300,
        );
      for (let i = 0; i < 5; i++) {
        const a = i * 1.57;
        const far = i < 4 ? 0.085 : 0;
        lay(SACK[0] + Math.cos(a) * far, i < 4 ? 0.38 : 0.45, SACK[1] + Math.sin(a) * far, 0.14, i + 340);
      }
    }
    const out = n;
    const mine = (i: number) => i % kinds === which;
    if (!low)
      TRAYS.x.forEach((x, i) => {
        if (!mine(i)) return;
        const cols = Math.max(2, Math.floor(TRAYS.wide / wide));
        const rows = Math.max(2, Math.floor(TRAYS.deep / wide) + 1);
        for (let layer = 0; layer < 2; layer++)
          for (let r = 0; r < rows - layer; r++)
            for (let c = 0; c < cols - layer; c++) {
              const seed = i * 71 + layer * 31 + r * 7 + c;
              if (layer && chance(seed + 5) < 0.25) continue;
              const u = (c - (cols - 1 - layer) / 2) * (TRAYS.wide / cols) + 0.03 * (chance(seed) - 0.5);
              const v = (r - (rows - 1 - layer) / 2) * (TRAYS.deep / rows);
              const up = -0.1 + wide * (0.46 + layer * 0.62);
              lay(
                x + u,
                TRAYS.y + up * Math.cos(TRAYS.tilt) - v * Math.sin(TRAYS.tilt),
                TRAYS.z + v * Math.cos(TRAYS.tilt) + up * Math.sin(TRAYS.tilt),
                wide,
                seed,
              );
            }
      });
    BOXES.x.forEach((x, i) => {
      if (!mine(i)) return;
      const size = Math.min(wide * 0.8, 0.17);
      const cols = Math.floor(BOXES.wide / size);
      for (let k = 0; k < cols * 2; k++) {
        const back = k >= cols ? 1 : 0;
        lay(
          x + ((k % cols) - (cols - 1) / 2) * size * 1.02,
          BOXES.y + back * 0.05 + 0.02 * chance(k + i),
          BOXES.z + 0.06 - back * 0.12,
          size,
          i * 13 + k,
        );
      }
    });
    all.done(out);
    return { crowd: all, all: n, out };
  }
  #bulbs(craft: Craft, at: File3D["bulbs"]) {
    const flat = craft.own(new T.PlaneGeometry(SHINES, SHINES));
    const all = craft.own(new T.InstancedMesh(flat, this.#glow, at.length));
    at.forEach(([x, y, z], i) => void all.setMatrixAt(i, M.makeTranslation(x, y, z + 0.05)));
    all.frustumCulled = false;
    all.renderOrder = 7;
    return unmirrored(all);
  }
  /** Its edge, where something may hang from it, once it is open. */
  edge(x: number, to = new T.Vector3()) {
    const a = T.MathUtils.lerp(-1.31, LID.steep, this.#up);
    return to.set(x, 2.31 + Math.sin(a) * LID.long, 0.832 + Math.cos(a) * LID.long);
  }
  /** Where that is when it is open. */
  hook(x: number) {
    return new T.Vector3(x, 2.31 + Math.sin(LID.steep) * LID.long, 0.832 + Math.cos(LID.steep) * LID.long);
  }
  /** It goes a little too far, and comes back. */
  get #up() {
    const k = upto1(this.open / 0.72);
    return this.#calm
      ? k
      : k + 0.07 * Math.sin(Math.PI * upto1((this.open - 0.55) / 0.45)) * Math.sin(this.open * 9);
  }
  /** `me`: where whoever plays is, as it sees it, or null when nobody is in this street. */
  step(dt: number, me: readonly [x: number, z: number] | null) {
    this.#t += dt;
    const near = !!me && Math.hypot(me[0], me[1] - 3) < NEAR;
    const by = this.#calm ? 1 : dt / TAKES;
    this.open = Math.min(1, Math.max(0, this.open + (near ? by : -by)));
    this.#turns.value.set(
      ease(Math.min(1, this.#up)) * OPENS.up + Math.max(0, this.#up - 1) * 2,
      ease(upto1((this.open - 0.15) / 0.7)) * OPENS.down,
    );
    // The bulbs come on with a flicker, as old ones do.
    const on = upto1((this.open - 0.6) / 0.4);
    const t = this.#t * 23;
    const waves = this.#calm ? 1 : on < 1 && on > 0 ? (Math.sin(t) * Math.sin(t * 2.7) > -0.1 ? 1 : 0.35) : 1;
    this.lit = on * waves;
    this.#light.value = this.lit;
    this.#glow.opacity = 0.42 * this.lit;
    this.#warm.opacity = 0.5 * this.lit;
    for (const m of [this.#glow, this.#warm]) m.visible = this.lit > 0;
    const shows = this.open > 0.12;
    if (shows === this.#shown) return;
    this.#shown = shows;
    for (const h of this.#heaps) h.crowd.done(shows ? h.all : h.out);
  }
  dispose() {
    for (const o of this.#own) o.dispose();
    this.#gives();
  }
}
/** A spot with a soft edge. */
function soft([r, g, b]: readonly [number, number, number], middle = 0.66, edge = 0.22) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  if (c) {
    const s = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [
      [0, 1],
      [0.35, middle],
      [0.7, edge],
      [1, 0],
    ] as const)
      s.addColorStop(at, `rgba(${r}, ${g}, ${b}, ${a})`);
    c.fillStyle = s;
    c.fillRect(0, 0, 128, 128);
  }
  return new T.CanvasTexture(canvas);
}
