import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { flies, leaves } from "./air";
import { basin } from "./basin";
import type { Part, PlaceData } from "./data";
import type { Lab, LabOptions } from "./lab";
import { day, f, grade, KEEN, keen, unit, V } from "./light";
import { boxOf, cornersOf, ON_GROUND, reflected } from "./reflected";
import { ROUND, SWAY, SWAY_GLSL } from "./sway";
import { type Shared, WAVES, water } from "./water";

const VERT =
  "attribute float shade;varying vec3 vP;varying vec2 vU;varying float vS;void main(){vU=uv;vS=shade;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
/** From what the camera sees, -1 to 1, to a picture, 0 to 1. */
const HALF = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

/** From how many triangles on a thing is drawn by itself, and only while it is on the screen. */
const HEAVY = 2500;
/**
 * All of these parted by where they stand, until each piece is so light or is one thing alone. Cut where the triangles
 * are halved, across the longer side, so that what is behind the camera or beside the picture isn't drawn.
 */
export function pieces(all: readonly Part[], most: number): Part[][] {
  const heavy = (some: readonly Part[]) => some.reduce((n, p) => n + p.index.length / 3, 0);
  const cut = (some: Part[]): Part[][] => {
    const whole = heavy(some);
    if (whole <= most || some.length < 2) return [some];
    const at = (k: number) => (p: Part) => {
      const [x = 0, , z = 0, turn = 0] = p.spots[0] ?? [];
      const [a, b] = middles.get(p.xyz) ?? [0, 0];
      return k ? z - a * Math.sin(turn) + b * Math.cos(turn) : x + a * Math.cos(turn) + b * Math.sin(turn);
    };
    const wide = [0, 1].map((k) => {
      const v = some.map(at(k));
      return Math.max(...v) - Math.min(...v);
    }) as [number, number];
    const along = at(wide[1] > wide[0] ? 1 : 0);
    const row = [...some].sort((a, b) => along(a) - along(b));
    let n = 0;
    let i = 0;
    while (i < row.length - 1 && (i === 0 || n < whole / 2)) n += (row[i++] as Part).index.length / 3;
    return [...cut(row.slice(0, i)), ...cut(row.slice(i))];
  };
  const middles = new Map(
    all.map((p) => {
      const side = (k: number) => {
        let [low, high] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
        for (let i = k; i < p.xyz.length; i += 3) {
          low = Math.min(low, p.xyz[i] as number);
          high = Math.max(high, p.xyz[i] as number);
        }
        return (low + high) / 2;
      };
      return [p.xyz, [side(0), side(2)] as const];
    }),
  );
  return cut(all.flatMap((p) => p.spots.map((spot) => ({ ...p, spots: [spot] }))));
}
/** All of these in all their spots, as one shape. */
function shapeOf(all: readonly Part[], moves: boolean): T.BufferGeometry {
  const count = (of: (p: Part) => number) => all.reduce((s, p) => s + of(p) * p.spots.length, 0);
  const n = count((p) => p.shade.length);
  const xyz = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const shade = new Uint8Array(n);
  const index = new Uint32Array(count((p) => p.index.length));
  const sway = new Float32Array(moves ? n * 4 : 0);
  const skin = new Float32Array(moves ? n * 3 : 0);
  let v = 0;
  let k = 0;
  for (const p of all)
    for (const spot of p.spots) {
      const [x = 0, y = 0, z = 0, turn = 0] = spot;
      const c = Math.cos(turn);
      const s = Math.sin(turn);
      for (let i = 0; i < p.shade.length; i++) {
        const a = p.xyz[i * 3] ?? 0;
        const h = p.xyz[i * 3 + 1] ?? 0;
        const b = p.xyz[i * 3 + 2] ?? 0;
        xyz[(v + i) * 3] = x + a * c + b * s;
        xyz[(v + i) * 3 + 1] = y + h;
        xyz[(v + i) * 3 + 2] = z - a * s + b * c;
        if (!moves) continue;
        const o = ROUND[p.name]?.(a, h, b);
        if (o) skin.set([o[0] * c + o[2] * s, o[1], o[2] * c - o[0] * s], (v + i) * 3);
        const w = SWAY[p.name]?.(a, h, b, [x, y, z]);
        if (w)
          sway.set(
            [w[0] * c + w[2] * s, w[1], w[2] * c - w[0] * s, w[4] + (((w[3] % 1) + 1) % 1) * 0.999],
            (v + i) * 4,
          );
      }
      uv.set(p.uv, v * 2);
      shade.set(p.shade, v);
      for (const i of p.index) index[k++] = i + v;
      v += p.shade.length;
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(xyz, 3));
  g.setAttribute("uv", new T.BufferAttribute(uv, 2));
  g.setAttribute("shade", new T.BufferAttribute(shade, 1, true));
  g.setIndex(new T.BufferAttribute(index, 1));
  if (moves) {
    g.setAttribute("sway", new T.BufferAttribute(sway, 4));
    g.setAttribute("skin", new T.BufferAttribute(skin, 3));
  }
  return g;
}

/** A hole that a way through needs (WayKind.gap): where the way stands, how it is turned, and how far the hole goes there. */
export interface Gap {
  x: number;
  z: number;
  turn: number;
  gap: readonly [x0: number, x1: number, z0: number, z1: number, high: number];
  /** It is there only once what fills it has come. */
  fills: boolean;
}
const holeOf = ({ x, z, turn, gap: [x0, x1, z0, z1, high], fills }: Gap) => {
  const f = (v: number) => v.toFixed(4);
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  return `${fills ? "if(filled>.5)" : ""}{vec2 d=vP.xz-vec2(${f(x)},${f(z)}),q=vec2(d.x*${f(c)}-d.y*${f(s)},d.x*${f(s)}+d.y*${f(c)});if(vP.y>.012&&vP.y<${f(high)}&&q.x>${f(x0)}&&q.x<${f(x1)}&&q.y>${f(z0)}&&q.y<${f(z1)})discard;}`;
};

/**
 * A painted place. The paintings already hold the light, so nothing is lit again: only graded, with wet ground, glow,
 * mist, moving water and the sun. What stands where, and at which hour, comes from its file: nothing here knows which
 * place it draws. `light` is for a phone: smaller shadows and mirrors.
 */
export class PlaceScene {
  readonly scene = new T.Scene();
  readonly #o: PlaceData;
  readonly #light: boolean;
  /** What leaves the holes out, in the code of everything that is painted. */
  readonly #gaps: string;
  /** 1 once what waits at the ways through has come, and then the holes for it open (`Gap.fills`). */
  readonly filled = { value: 0 };
  readonly #shared: Shared;
  readonly #mirror: T.WebGLRenderTarget;
  readonly #mirrorEye = new T.PerspectiveCamera();
  readonly #sharp: number;
  readonly #sky: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  /** Its programs are built only before the first picture, so until then something may be added to how it is painted. */
  readonly #ground: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  /** What throws no shadow. */
  readonly glows: T.Object3D[] = [];
  /**
   * What paints a picture of its own before the street is drawn, such as a face on a glass, and whether it did now. In
   * such a picture the water shows what it showed in the last one, so that no picture of the street costs both.
   */
  readonly paints: ((gl: T.WebGLRenderer, eye: T.PerspectiveCamera) => boolean)[] = [];
  /** The phone can't keep up, so the water shows something new only in every second picture. */
  sparing = false;
  /** 1 on a device that can't keep up: the same lines, with fewer strokes of the brush between them. */
  readonly plain = { value: 0 };
  /** The water shows something already, and it is from this very picture. */
  #mirrors = { any: false, fresh: false };
  /** How many pixels high the picture is, for the size of what glows. */
  readonly #glowHeight = { value: 1 };
  #lying: T.Mesh | null = null;
  /** The water of the place, if it has any: what lies and ripples, and what falls and leaps. */
  /** The cables and their bulbs, and the glows of all lamps with those of the bulbs at the end. */
  readonly #hang: T.Object3D[] = [];
  #glow: { points: T.BufferGeometry; without: number } | null = null;
  readonly waters: ReturnType<typeof water> | null = null;
  readonly #cast: T.IUniform<T.Texture | null> = { value: null };
  readonly #castM = { value: new T.Matrix4() };
  readonly #asDepth = { value: 0 };
  readonly #lit: T.IUniform<T.Texture | null> = { value: null };
  /** How far the power has come from where it is switched on, in metres (Mood.power). */
  readonly power = { value: 0 };
  readonly #targets: T.WebGLRenderTarget[] = [];
  /** The houses, by the painting they wear. */
  readonly #painted = new Map<string, T.Mesh<T.BufferGeometry, T.ShaderMaterial>[]>();
  /** What stands for itself, by its name. */
  readonly apart = new Map<string, T.Mesh<T.BufferGeometry, T.ShaderMaterial>>();
  /** What only the street of chemistry has. */
  readonly lab: Lab | null = null;

  /**
   * `spare`: one more lamp, for something that lights up while one is there (`shine`).
   * `inked`: the same place as a drawing on paper.
   */
  constructor(
    o: PlaceData,
    parts: readonly Part[],
    tex: Record<string, T.Texture>,
    light: boolean,
    spare = false,
    /** The code of what only that street has, when this is the one. */
    Made?: typeof Lab,
    says?: Pick<LabOptions, "onTask" | "onSound" | "over" | "compile">,
    readonly inked = false,
    /** Holes in what is painted, for what stands there instead and moves (ways/). */
    gaps: readonly Gap[] = [],
  ) {
    this.#o = o;
    this.#gaps = gaps.map(holeOf).join("");
    this.#light = light;
    this.#sharp = light ? 3072 : 4096;
    this.#mirror = new T.WebGLRenderTarget(8, 8, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    this.#targets.push(this.#mirror);
    // By day no lamp gives light. At night each one has a colour of its own.
    const lit = o.lit ?? (o.mood.day ? [[0, -99, 0]] : [...o.lamps, ...o.lights, ...(o.glows ?? [])]);
    const lamps: number[][] = spare ? [...lit, [0, -99, 0, 0, 0, 0]] : lit;
    const M = { ...o.mood, sharp: this.#sharp, inked };
    this.#shared = {
      HEAD: `precision highp float;\n#define NL ${lamps.length}\nuniform vec3 L[NL];uniform vec3 LC[NL];varying vec3 vP;varying vec2 vU;varying float vS;uniform sampler2D map;uniform float low,plain;\n${grade(M)}${KEEN}`,
      VERT,
      light: {
        plain: this.plain,
        L: { value: lamps.map(([x, y, z]) => new T.Vector3(x, y, z)) },
        LC: { value: lamps.map(([, , , r = 1, g = 0.58, b = 0.24]) => new T.Vector3(r, g, b)) },
        ...(o.mood.sun?.cast ? { shadeMap: this.#cast, castM: this.#castM, asDepth: this.#asDepth } : {}),
        ...(o.mood.power ? { power: this.power } : {}),
      },
      low: { value: -1e3 },
      time: { value: 0 },
      mirror: { value: this.#mirror.texture },
      mirrored: { value: new T.Matrix4() },
    };
    this.#houses(parts, tex);
    this.#behind(tex);
    this.#trees(tex);
    this.#numbers(tex);
    this.#towers(tex);
    this.#sky = this.#dome(tex);
    this.#cables();
    this.#ground = this.#floor(tex);
    if (o.water) {
      this.waters = water(o.water, o.floor, this.#shared);
      const { lies, pours } = this.waters;
      this.#lying = lies;
      this.scene.add(lies, pours);
    }
    for (const air of [
      o.flies && flies(o.flies, this.time, this.#glowHeight),
      o.leaves && leaves(o.leaves, this.time),
    ])
      if (air) {
        this.glows.push(air);
        this.scene.add(air);
      }
    if (Made && o.lab && says) {
      const lab = new Made({
        ...this.#shared,
        ...says,
        data: o.lab,
        scene: this.scene,
        houses: this.#painted,
        mist: o.mood.mist,
        light,
      });
      this.lab = lab;
      for (const { mesh } of lab.names) {
        this.glows.push(mesh);
        this.scene.add(mesh);
      }
    }
  }
  get time() {
    return this.#shared.time;
  }
  /** Everything that wears this painting. */
  wears(sheet: string): readonly T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] {
    return this.#painted.get(sheet) ?? [];
  }
  /** The houses and what else stands there, by the painting they wear. */
  get houses(): ReadonlyMap<string, T.Mesh<T.BufferGeometry, T.ShaderMaterial>[]> {
    return this.#painted;
  }
  /** The sky, for a place that has the same one at another hour. */
  get sky() {
    return this.#sky;
  }
  get ground() {
    return this.#ground;
  }

  /** The material of everything that wears a painting. `tint` is another colour for it, such as `vec3(1.,.9,.6)`. */
  painted(map: T.Texture | undefined, { holes = false, moves = false, single = false, tint = "" } = {}) {
    const { HEAD, light, low, time } = this.#shared;
    const { leaf } = this.#o.mood;
    const vertexShader = moves
      ? VERT.replace(
          "void main(){",
          `attribute vec4 sway;attribute vec3 skin;varying vec3 vN;uniform float time;${SWAY_GLSL}void main(){vN=skin;`,
        ).replace("vec4(position,1.)", "vec4(swayed(position,sway,time),1.)")
      : VERT;
    const cut = `if(t.a<.5)discard;${leaf ? `if(t.g>t.r*.98)t.rgb*=${V(leaf)};` : ""}`;
    const m = new T.ShaderMaterial({
      uniforms: { ...light, map: { value: map }, low, time, filled: this.filled },
      vertexShader,
      side: single ? T.FrontSide : T.DoubleSide,
      fragmentShader: `${HEAD}${moves ? "varying vec3 vN;" : ""}uniform float filled;void main(){if(vP.y<low)discard;${this.#gaps}vec4 t=texture2D(map,vU);${holes ? cut : ""}${tint ? `t.rgb*=${tint};` : ""}vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));${moves ? "if(dot(vN,vN)>.01)n=normalize(vN);" : ""}gl_FragColor=vec4(mist(sunny(lamps(grade(t.rgb,vS),vP,n),vP,n),vP),1.);${this.#end}}`,
    });
    // What is cut out keeps the edge that it was cut along.
    const near = holes
      ? "t=texture2D(map,vU);{vec4 k=keen(map,vU);if(k.a>.5)t.rgb=k.rgb;}"
      : "t=keen(map,vU);";
    // Only now, because whoever makes a thing of its own out of this may read the painting in another way.
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("t=texture2D(map,vU);", near);
    };
    return m;
  }
  /** While the shadows are worked out a thing doesn't give its colour, but how far it is from the sun. */
  get #end() {
    return this.#o.mood.sun?.cast ? "if(asDepth>.5)gl_FragColor=split(gl_FragCoord.z);" : "";
  }

  // What shares a painting becomes one mesh, so the phone draws it in one go. But what is heavy stands for itself, once for
  // each spot, so that the phone doesn't draw what is behind the player: of eight gates one sees one or two.
  #houses(parts: readonly Part[], tex: Record<string, T.Texture>) {
    const sheets = new Map<string, Part[]>();
    const alone: Part[] = [];
    const still = new Map<string, T.ShaderMaterial>();
    const wears = (sheet: string) => {
      const m = still.get(sheet) ?? this.painted(tex[sheet]);
      still.set(sheet, m);
      const steps = parts.find((p) => p.sheet === sheet && p.name === "fountain-ring")?.spots[0];
      if (steps) m.fragmentShader = basin(m.fragmentShader, [steps[0] ?? 0, steps[2] ?? 0]);
      return m;
    };
    const stands = (sheet: string, shape: T.BufferGeometry, m: T.ShaderMaterial) => {
      const mesh = new T.Mesh(shape, m);
      this.#painted.set(sheet, [...(this.#painted.get(sheet) ?? []), mesh]);
      this.scene.add(mesh);
      return mesh;
    };
    for (const p of parts) {
      if (p.live) continue;
      if (p.apart) {
        this.apart.set(p.name, stands(p.sheet, shapeOf([p], false), wears(p.sheet)));
        continue;
      }
      if (p.single) {
        stands(p.sheet, shapeOf([p], false), this.painted(tex[p.sheet], { single: true }));
        continue;
      }
      // What sways may reach out of its own bounds, and a round thing is lit with the rest of its painting.
      if (p.index.length / 3 < HEAVY || SWAY[p.name] || ROUND[p.name])
        sheets.set(p.sheet, [...(sheets.get(p.sheet) ?? []), p]);
      else for (const spot of p.spots) alone.push({ ...p, spots: [spot] });
    }
    for (const p of alone) stands(p.sheet, shapeOf([p], false), wears(p.sheet));
    for (const [sheet, all] of sheets) {
      const moves = all.some((p) => SWAY[p.name]);
      if (moves) stands(sheet, shapeOf(all, moves), this.painted(tex[sheet], { moves }));
      else
        for (const some of this.#o.pieces ? pieces(all, this.#o.pieces) : [all])
          stands(sheet, shapeOf(some, false), wears(sheet));
    }
  }

  // What rises far behind the houses: painted, cut out, and standing still.
  #behind(tex: Record<string, T.Texture>) {
    const sheets = new Map<string, T.BufferGeometry[]>();
    for (const [sheet, u0, v0, u1, v1, x, z, turn, wide, high] of this.#o.flats ?? []) {
      const g = new T.PlaneGeometry(wide, high)
        .translate(0, high / 2, 0)
        .rotateY(turn)
        .translate(x, 0, z);
      const uv = g.getAttribute("uv");
      for (let i = 0; i < 4; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
      g.setAttribute("shade", new T.Float32BufferAttribute([1, 1, 1, 1], 1));
      sheets.set(sheet, [...(sheets.get(sheet) ?? []), g]);
    }
    for (const [sheet, all] of sheets)
      this.scene.add(new T.Mesh(mergeGeometries(all), this.painted(tex[sheet], { holes: true })));
  }

  // Trees and tables, cut out of one painting, always facing the player.
  #trees(tex: Record<string, T.Texture>) {
    const at: number[] = [];
    const corner: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (const [name, x, z, high, y = 0] of this.#o.cards) {
      const [u0, v0, u1, v1, wide] = this.#o.boxes[name] ?? [0, 0, 1, 1, 1];
      const n = at.length / 3;
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ] as const) {
        at.push(x, y, z);
        corner.push((a - 0.5) * high * wide, b * high);
        uv.push(a ? u1 : u0, b ? v1 : v0);
      }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    if (!index.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setAttribute("corner", new T.Float32BufferAttribute(corner, 2));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("shade", new T.Float32BufferAttribute(new Float32Array(at.length / 3).fill(1), 1));
    g.setIndex(index);
    const m = this.painted(tex.props, { holes: true });
    m.vertexShader =
      "attribute float shade;attribute vec2 corner;uniform float time;varying vec3 vP;varying vec2 vU;varying float vS;void main(){vU=uv;vS=shade;vec2 d=normalize(cameraPosition.xz-position.xz+vec2(1e-4));float x=corner.x+corner.y*(.011*sin(time*.9+position.x)+.005*sin(time*2.3+position.z));vP=position+vec3(d.y*x,corner.y,-d.x*x);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}";
    // A flat tree turns with whoever looks, and the one that throws the shadow faces the sun. So the light on it is asked
    // at its trunk, a step towards the sun, or half of it would lie in the shadow of the other half.
    const [dx, , dz] = this.#o.mood.sun ? unit(this.#o.mood.sun.dir) : [0, 0, 0];
    m.vertexShader = m.vertexShader
      .replace("varying vec3 vP;", "varying vec3 vP,vT;")
      .replace(
        "gl_Position=",
        `vT=vec3(position.x,vP.y,position.z)+${V([(dx ?? 0) * 0.5, 0, (dz ?? 0) * 0.5])};gl_Position=`,
      );
    m.fragmentShader = m.fragmentShader
      .replace("void main(){", "varying vec3 vT;void main(){")
      .replace("vP,n),vP,n)", "vP,n),vT,n)");
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    this.scene.add(o);
  }

  // Round house numbers, on both sides, and what they hang from.
  #numbers(tex: Record<string, T.Texture>) {
    const { numbers } = this.#o;
    if (!numbers.length) return;
    const discs: T.BufferGeometry[] = [];
    const bars: T.BufferGeometry[] = [];
    for (const [i, x, y, z] of numbers) {
      for (const turn of [0, Math.PI]) {
        const g = new T.CircleGeometry(0.72, 40);
        const uv = g.getAttribute("uv");
        for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) / 8);
        g.setAttribute("shade", new T.Float32BufferAttribute(new Float32Array(uv.count).fill(1), 1));
        discs.push(g.rotateY(turn).translate(x, y, z + (turn ? -0.03 : 0.03)));
      }
      bars.push(new T.BoxGeometry(1.3, 0.06, 0.06).translate(x + Math.sign(x) * 0.1, y + 0.78, z));
    }
    this.scene.add(
      new T.Mesh(mergeGeometries(discs), this.painted(tex.numbers)),
      new T.Mesh(mergeGeometries(bars), new T.MeshBasicMaterial({ color: "#14141f" })),
    );
  }

  // The glass towers behind the houses. A tower may turn a little on every floor.
  #towers(tex: Record<string, T.Texture>) {
    const all = (this.#o.towers ?? []).map(([x, z, wide, high, twist = 0]) => {
      const g = new T.BoxGeometry(wide, high, wide, 1, twist ? 20 : 1, 1);
      const [at, n, uv] = [g.getAttribute("position"), g.getAttribute("normal"), g.getAttribute("uv")];
      for (let i = 0; i < at.count; i++) {
        const t = (at.getY(i) / high + 0.5) * twist;
        const [a, b] = [at.getX(i), at.getZ(i)];
        at.setXYZ(i, a * Math.cos(t) - b * Math.sin(t), at.getY(i), a * Math.sin(t) + b * Math.cos(t));
        // The painting is 26 metres wide and 92 high. A roof is one dark dot of it.
        if (n.getY(i)) uv.setXY(i, 0.01, 0.001);
        else uv.setXY(i, (uv.getX(i) * wide) / 26, (uv.getY(i) * high) / 92);
      }
      g.setAttribute("shade", new T.Float32BufferAttribute(new Float32Array(uv.count).fill(1), 1));
      return g.translate(x, high / 2, z);
    });
    if (all.length) this.scene.add(new T.Mesh(mergeGeometries(all), this.painted(tex.tower)));
  }

  // The sky and the far city, twice around. Where the painting meets its mirror image other clouds are laid over it,
  // or it looks like an ink blot.
  #dome(tex: Record<string, T.Texture>) {
    const M = this.#o.mood;
    // It goes with the camera, and what one sees of it depends only on the way one looks, so a box is as good as a ball.
    const dome = new T.Mesh(
      new T.BoxGeometry(438, 438, 438),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: { map: { value: tex.sky } },
        vertexShader:
          "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 d;uniform sampler2D map;void main(){vec3 n=normalize(d);float a=atan(n.x,-n.z)/3.14159265+${f(0.5 + (M.turn ?? 0))},m=abs(mod(a+1.,2.)-1.);float e=asin(n.y)/3.14159*180.;float v=(e+5.)/${f(M.tall ?? 62)};vec3 c=texture2D(map,vec2(m,clamp(v,.004,.996))).rgb;float s=min(m,1.-m);c=mix(c,texture2D(map,vec2(abs(mod(a+1.37,2.)-1.),clamp(v,.004,.996))).rgb,(1.-smoothstep(.11,.21,s))*smoothstep(.17,.25,v));c=mix(c,${V(M.top)},smoothstep(.86,1.05,v));gl_FragColor=vec4(${this.inked ? "mix(vec3(1.),vec3(dot(c,vec3(.3,.59,.11))),.28)" : "pow(c,vec3(1.12))*vec3(.96,.96,1.05)"},1.);}`,
      }),
    );
    dome.renderOrder = -1;
    dome.frustumCulled = false;
    // A place with a sky of its own draws only that one.
    dome.visible = !!tex.sky;
    this.scene.add(dome);
    return dome;
  }

  // Cables with small lamps over the street, and the glow of every lamp, all of it in one draw.
  #cables() {
    const { cables, lamps, lights, mood, glows = [] } = this.#o;
    const bulbs: T.Vector3[] = [];
    const ropes: T.BufferGeometry[] = [];
    for (const [a, b, sag, n] of cables) {
      const [A, B] = [new T.Vector3(...a), new T.Vector3(...b)];
      const at = (t: number) =>
        A.clone()
          .lerp(B, t)
          .add(new T.Vector3(0, -sag * 4 * t * (1 - t), 0));
      const line = new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12)));
      ropes.push(new T.TubeGeometry(line, 24, 0.02, 3));
      for (let i = 1; i < n; i++) bulbs.push(at(i / n).add(new T.Vector3(0, -0.1, 0)));
    }
    if (ropes.length) {
      const m = new T.Mesh(mergeGeometries(ropes), new T.MeshBasicMaterial({ color: "#15151f" }));
      this.#hang.push(m);
      this.scene.add(m);
    }
    if (bulbs.length) {
      const m = new T.InstancedMesh(
        new T.SphereGeometry(0.075, 8, 6),
        new T.MeshBasicMaterial({ color: "#ffd9a0" }),
        bulbs.length,
      );
      bulbs.forEach((p, i) => {
        m.setMatrixAt(i, new T.Matrix4().makeTranslation(p));
      });
      m.frustumCulled = false;
      this.#hang.push(m);
      this.scene.add(m);
    }
    if (mood.day) return;
    const at = [
      ...lamps,
      ...lights,
      ...glows.map((p) => p.slice(0, 3)),
      ...bulbs.map((p) => p.toArray()),
    ].flat();
    const colour = [
      ...lamps.map(() => [0.62, 0.38, 0.16, 2.3]),
      ...lights.map(() => [0.34, 0.19, 0.07, 2.6]),
      ...glows.map(([, , , r, g, b, far]) => [r * 0.55, g * 0.55, b * 0.55, far]),
      ...bulbs.map(() => [0.75, 0.46, 0.18, 0.42]),
    ].flat();
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    g.setAttribute("col", new T.Float32BufferAttribute(colour, 4));
    const m = new T.Points(
      g,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { h: this.#glowHeight },
        vertexShader:
          "uniform float h;attribute vec4 col;varying vec3 c;void main(){c=col.rgb;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(h*projectionMatrix[1][1]*col.a/max(.1,-p.z),h*.8);p.z+=min(.3,-p.z*.05);gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-r),2.8),1.);}",
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    this.glows.push(m);
    this.scene.add(m);
    // The bulbs are the last of them.
    this.#glow = { points: g, without: at.length / 3 - bulbs.length };
  }
  /** The cables over the street, for a camera that would look through them. */
  cables(seen: boolean) {
    if (this.#hang.every((m) => m.visible === seen)) return;
    for (const m of this.#hang) m.visible = seen;
    this.#glow?.points.setDrawRange(0, seen ? Number.POSITIVE_INFINITY : this.#glow.without);
  }

  // The ground: paving, what is laid in it, puddles, and the street upside down in them.
  #floor(tex: Record<string, T.Texture>) {
    const { floor: F, mood } = this.#o;
    const { HEAD, light, mirror, mirrored } = this.#shared;
    const sun = mood.sun?.cast ? mood.sun : null;
    const END = this.#end;
    const lie = (z = 0, y = 0, wide = F.side, deep = F.side) =>
      new T.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).translate(0, y, z);
    const [edge, rise] = F.step ?? [0, 0];
    const ground = new T.Mesh(
      F.step
        ? mergeGeometries([
            lie(100 + edge, 0, 400, 200),
            lie(edge - 100, rise, 400, 200),
            new T.PlaneGeometry(400, rise).translate(0, rise / 2, edge),
          ])
        : lie(),
      new T.ShaderMaterial({
        uniforms: {
          ...light,
          ...(F.dry ? { litMap: this.#lit } : {}),
          low: { value: 0 },
          map: { value: tex[F.map] },
          table: { value: tex[F.table ?? F.map] },
          mir: mirror,
          mv: mirrored,
          wet: { value: this.#light ? 0.85 : 1 },
        },
        vertexShader:
          "varying vec3 vP;varying vec2 vU;varying float vS;void main(){vS=1.;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vU=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}",
        fragmentShader: `${HEAD}uniform sampler2D table,mir;uniform mat4 mv;uniform float wet;${F.dry ? "uniform sampler2D litMap;" : ""}
 void main(){float on=0.,t2,soak=wet,pool=0.,gloss=1.;vec3 beam=vec3(0.);vec2 u=vP.xz;${keen(F.paint)}c=mix(marked(c,u),c,on);
 ${
   F.dry && sun
     ? `vec3 up=normalize(cross(dFdx(vP),dFdy(vP)));c=grade(c,1.);vec2 q=(u-${V([sun.middle[0], sun.middle[2]])})/${f(2 * sun.wide)}+.5;float lit=q.x<0.||q.x>1.||q.y<0.||q.y>1.?1.:texture2D(litMap,q).r;c=up.y>.5?mix(c*${V(sun.shade)},c*${V(sun.colour)},lit):sunny(c,vP,up);gl_FragColor=vec4(mist(c,vP),1.);${END}}`
     : F.dry
       ? "c=lamps(grade(c,1.),vP,vec3(0.,1.,0.))+beam;gl_FragColor=vec4(mist(c,vP),1.);}"
       : ` c=grade(c,1.)*mix(.80,1.,on);c=lamps(c,vP,vec3(0.,1.,0.));
 float n=vn(u*.42+4.)*.6+vn(u*1.3)*.28+vn(u*4.5)*.12,pud=smoothstep(.56,.60,n)*soak,edge=smoothstep(.535,.56,n)*(1.-pud)*soak;pud=max(pud,pool);edge*=1.-pool;
 vec4 m=mv*vec4(vP,1.);vec2 s=m.xy/m.w;s+=(vec2(vn(u*7.),vn(u*7.+31.))-.5)*mix(.020,.003,pud);vec3 r=vec3(0.);for(int k=0;k<5;k++)if(plain<.5||k==2)r+=texture2D(mir,s+vec2(0.,(float(k)-2.)*mix(.020,.0006,pud))).rgb;r/=plain<.5?5.:1.;
 float f=pow(1.-max(0.,normalize(cameraPosition-vP).y),2.2);c*=1.-.40*pud-.16*edge;c=mix(c,r*vec3(.92,.94,1.05),clamp((.10+.62*f)*mix(.46,1.,pud)*soak+.16*pud+.22*pool,0.,.88)*(1.-.45*on)*mix(gloss,1.,pud))+beam;gl_FragColor=vec4(mist(c,vP),1.);}`
 }`,
      }),
    );
    this.scene.add(ground);
    return ground;
  }

  // The shadows of a day, once. The ground fills most of the screen, so its light is a picture of its own with soft
  // edges, and one look at it is enough later.
  #shadows(
    gl: T.WebGLRenderer,
    sun: Extract<PlaceData["mood"]["sun"], { cast: true }>,
    hidden: T.Object3D[],
  ) {
    const { dir, middle, wide } = sun;
    const M = { sharp: this.#sharp };
    const eye = new T.OrthographicCamera(-wide, wide, wide, -wide, 1, 400);
    const [dx = 0, dy = 1, dz = 0] = unit(dir);
    eye.position.set(...middle).addScaledVector(new T.Vector3(dx, dy, dz), 180);
    eye.lookAt(...middle);
    eye.updateMatrixWorld(true);
    eye.updateProjectionMatrix();
    const depths = new T.WebGLRenderTarget(M.sharp, M.sharp, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    });
    this.#without([...hidden, this.#sky, ...this.glows], () => {
      this.#asDepth.value = 1;
      gl.setClearColor(0xffffff, 1);
      gl.setRenderTarget(depths);
      gl.clear();
      gl.render(this.scene, eye);
      gl.setRenderTarget(null);
      gl.setClearColor(0, 1);
      this.#asDepth.value = 0;
    });
    this.#castM.value.copy(HALF).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    this.#cast.value = depths.texture;
    const lit = new T.WebGLRenderTarget(2048, 2048, {
      minFilter: T.LinearMipmapLinearFilter,
      magFilter: T.LinearFilter,
      generateMipmaps: true,
    });
    const quad = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: { shadeMap: this.#cast, castM: this.#castM },
        depthTest: false,
        vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: `precision highp float;varying vec2 q;${day(sun, M.sharp).replace("uniform float asDepth;", "")}
 void main(){vec2 u=(q-.5)*${f(2 * wide)}+${V([middle[0], middle[2]])};vec4 w=castM*vec4(u.x,.03,u.y,1.);float s=0.;for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++)s+=seen(w.xy+vec2(i,j)*${f(1.1 / M.sharp)},w.z-.0009);gl_FragColor=vec4(vec3(smoothstep(.12,.88,s/49.)),1.);}`,
      }),
    );
    quad.frustumCulled = false;
    gl.setRenderTarget(lit);
    gl.render(new T.Scene().add(quad), eye);
    gl.setRenderTarget(null);
    quad.geometry.dispose();
    quad.material.dispose();
    this.#lit.value = lit.texture;
    this.#targets.push(depths, lit);
  }
  #without(hidden: T.Object3D[], draw: () => void) {
    const off = hidden.filter((o) => o.visible);
    for (const o of off) o.visible = false;
    draw();
    for (const o of off) o.visible = true;
  }

  /** The picture that the wet ground reflects, and how a point of the place gets onto it. */
  get wet() {
    const { mirror, mirrored } = this.#shared;
    return { mirror, mirrored };
  }
  /** What lies flat on the ground and shows the mirror itself: the mirror doesn't see it. */
  readonly flat: T.Object3D[] = [];
  /**
   * What stands in the street and no water shows from here, so that it isn't drawn twice. Wet ground shows everything. The
   * houses are always there: each holds a good part of the street.
   */
  #unseen(eye: T.PerspectiveCamera): T.Object3D[] {
    if (!this.#o.floor.dry || !this.#lying) return [];
    const { elements: m } = eye.matrixWorld;
    const [x, z] = [m[8] ?? 0, m[10] ?? 0];
    const long = Math.hypot(x, z);
    if (long < 0.2) return [];
    const from = {
      at: new T.Vector3().setFromMatrixPosition(eye.matrixWorld),
      to: { x: -x / long, z: -z / long },
    };
    const high = Math.tan(T.MathUtils.degToRad(eye.fov / 2));
    const wets = [this.#lying, ...this.flat].flatMap((w) => {
      if (!(w instanceof T.Mesh) || !w.visible) return [];
      const corners = cornersOf(w);
      const up = high * (corners.some((c) => c.y > 0) ? WAVES.pool : WAVES.dry);
      return [{ corners, wave: { side: up * eye.aspect, up } }];
    });
    const unseen: T.Object3D[] = [];
    for (const g of this.glows)
      g.traverseVisible((o) => {
        if (!(o instanceof T.Mesh)) return;
        const box = boxOf(o);
        if (box && !wets.some((w) => reflected(w, box, from))) unseen.push(o);
      });
    return unseen;
  }
  /** What is worked out once, before the first picture. `hidden` throws no shadow. */
  ready(gl: T.WebGLRenderer, hidden: T.Object3D[] = []) {
    const { sun } = this.#o.mood;
    if (sun?.cast && !this.#cast.value) this.#shadows(gl, sun, hidden);
  }
  /** The sky goes along with whoever looks. */
  follow(eye: T.Camera) {
    this.#sky.position.setFromMatrixPosition(eye.matrixWorld);
  }
  /**
   * One picture: the mirror first, then the place. `hidden` isn't seen in the mirror and throws no shadow. `away` stands
   * where one doesn't look now, so it isn't drawn in the place either.
   */
  draw(gl: T.WebGLRenderer, eye: T.PerspectiveCamera, hidden: T.Object3D[] = [], away: T.Object3D[] = []) {
    const { floor, water: wet } = this.#o;
    const { low, mirrored } = this.#shared;
    const { width, height } = gl.getDrawingBufferSize(new T.Vector2());
    if (this.#glowHeight) this.#glowHeight.value = height;
    this.ready(gl, hidden);
    eye.updateMatrixWorld(true);
    this.follow(eye);
    // All of them paint, also when the first one did.
    const painted = this.paints.filter((paint) => paint(gl, eye)).length > 0;
    const k = this.#light ? 0.5 : 0.75;
    const [wide, high] = [Math.round(width * k), Math.round(height * k)];
    const same = this.#mirror.width === wide && this.#mirror.height === high;
    const stays = (painted || this.sparing) && same && this.#mirrors.any && this.#mirrors.fresh;
    this.#mirrors = { any: true, fresh: !stays };
    if ((!floor.dry || wet) && !stays) {
      this.#mirror.setSize(wide, high);
      const m = this.#mirrorEye;
      m.projectionMatrix.copy(eye.projectionMatrix);
      m.projectionMatrixInverse.copy(eye.projectionMatrixInverse);
      // Turned upside down twice, so the triangles keep facing the right way. The picture is turned back on the ground.
      const down = new T.Matrix4().makeScale(1, -1, 1);
      m.matrixAutoUpdate = false;
      m.matrixWorldAutoUpdate = false;
      m.matrix.multiplyMatrices(down, eye.matrixWorld).multiply(down);
      m.matrixWorld.copy(m.matrix);
      m.matrixWorldInverse.copy(m.matrixWorld).invert();
      mirrored.value.copy(HALF).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
      // Under the ground there is a canal, but a puddle doesn't show it.
      const show = [
        ...this.flat,
        this.#ground,
        ...(this.#lying ? [this.#lying] : []),
        ...(this.lab?.shows ?? []),
      ];
      this.#without([...hidden, ...show, ...this.#unseen(eye)], () => {
        low.value = 0;
        gl.setRenderTarget(this.#mirror);
        gl.clear();
        gl.render(this.scene, m);
        gl.setRenderTarget(null);
        low.value = -1e3;
      });
    }
    eye.layers.enable(ON_GROUND);
    this.#without(away, () => gl.render(this.scene, eye));
    this.lab?.draw(gl, eye);
  }

  /** The spare lamp (constructor): where it is, its colour, and how strong it is. */
  shine(at: T.Vector3, colour: T.Color, much: number) {
    const { L, LC } = this.#shared.light as Record<"L" | "LC", T.IUniform<T.Vector3[]>>;
    L.value.at(-1)?.copy(at);
    LC.value.at(-1)?.set(colour.r, colour.g, colour.b).multiplyScalar(much);
  }
  /** How much light one of the lamps of the place gives now, and in which colour. */
  lamp(i: number, r: number, g: number, b: number) {
    const { LC } = this.#shared.light as Record<"LC", T.IUniform<T.Vector3[]>>;
    LC.value[i]?.set(r, g, b);
  }
  /** Lets go of all of it but these, which are still drawn. */
  empty(keep: readonly T.Object3D[]) {
    for (const t of this.#targets) t.dispose();
    for (const o of this.scene.children) if (!keep.includes(o)) this.#drop(o);
  }
  dispose() {
    this.lab?.dispose();
    for (const t of this.#targets) t.dispose();
    this.#drop(this.scene);
  }
  #drop(all: T.Object3D) {
    all.traverse((o) => {
      if (!(o instanceof T.Mesh || o instanceof T.Points)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
    });
  }
}
