import * as T from "three";
import {
  beam,
  Country,
  type Crop,
  cropped,
  ease,
  type Flat,
  framed,
  ledgeOf,
  picture,
  type Sheet,
  type Spot,
  type Stand,
  texture,
} from "../country";
import type { Lit, Ways } from "../inside";
import type { Look } from "../solid";
import {
  blowsOf,
  CARD,
  type Card,
  COLOURS,
  card,
  type Edge,
  hangs,
  LARGE,
  piece,
  pile,
  SHEET,
  type SheetLook,
  spotOf,
  strikes,
  TRY,
} from "./paper";

export type { Card, Cut, Edge } from "./paper";

const files = {
  tall: picture("mexico/far-tall"),
  wide: picture("mexico/far-wide"),
  floor: picture("mexico/floor"),
  left: picture("mexico/left"),
  right: picture("mexico/right"),
  who: picture("mexico/who"),
  planks: picture("sea/floor"),
  petals: picture("mexico/petals"),
} as const;

/** What one sees in the yard now. */
export interface YardSight {
  /** One looks at the table of the feast, and the board with the paper still stands aside. */
  table?: boolean;
  /** One goes to the table now, to see it. */
  goes?: boolean;
  /** A path of petals leads to the table. */
  petals?: boolean;
  /** What one sees of the table from near, by day or in the evening. */
  near?: "day" | "evening" | null;
  sheet: SheetLook;
  /** The chisels that lie ready. */
  tools: readonly Edge[];
  /** He strikes: with which chisel, and how often. `tries`: on the sheet for trying, and not on the pile. */
  blows?: { edge: Edge; many: number; tries: boolean } | null;
  card?: Card | null;
  /** All the sheets hang on their strings. */
  hang?: boolean;
}
const places = {
  far: {
    tall: { at: [0, 3.45, -12], wide: 9.6 },
    wide: { at: [0, 3.5, -12], wide: 25.6 },
  },
  left: {
    tall: { at: [-3.1, -0.5, -4.2], high: 4.6 },
    wide: { at: [-4.1, -0.42, -2.6], high: 4 },
  },
  right: {
    tall: { at: [1.42, -0.42, -3.3], high: 4.3 },
    wide: { at: [4.3, -0.5, -2.4], high: 4.5 },
  },
  who: {
    tall: { at: [-1.22, 0, -0.86], high: 1.83 },
    wide: { at: [-2.25, 0, -0.86], high: 1.83 },
  },
  ground: { color: "#f4e6dc", times: [6.4, 3.4] },
} as const;
/** The board with the paper: the middle of the sheet, how wide it is, and how far it leans back. */
const BOARD: Ways<{ at: Spot; wide: number }> = {
  tall: { at: [0.18, 2, -1.05], wide: 1.8 },
  wide: { at: [0.25, 1.95, -1.05], wide: 1.72 },
};
const LEANS = -0.1;
/** There it stands behind the man, as long as nobody works at it. */
const ASIDE: Ways<Spot> = { tall: [-1.6, 2, -2.5], wide: [-2.7, 1.95, -2.2] };
/** And there it is carried in the evening, out of the picture. */
const OUT: Ways<Spot> = { tall: [-4.2, 2, -2.5], wide: [-7.4, 1.95, -2.2] };
/** Where one stands to look at the table, and what one looks at from there. */
const LOOKS: Ways<{ at: Flat; to: Flat }> = {
  tall: { at: [0.5, -0.5], to: [1.2, -3.2] },
  wide: { at: [2.1, -0.5], to: [3.4, -2.6] },
};
/** From where the petals come, and where they end: at the table. */
const PATH: Ways<readonly Flat[]> = {
  tall: [[-1.5, 0.15], [-0.6, 0.22], [0.1, -0.12], [0.55, -0.8], [0.95, -1.5], [1.15, -2.3]], // biome-ignore format: one after the other
  wide: [[-3.4, 0.1], [-1.2, 0.05], [0.9, -0.15], [2, -0.55], [2.7, -1.2], [3.1, -1.8]], // biome-ignore format: one after the other
};
/** His own block, beside him: how far from his middle, how high and how wide. */
const BLOCK = { x: 0.322, top: 0.9, wide: 0.36 } as const;
/** So many bits of paper jump up from under his chisel. */
const CHIPS = 6;
const PETALS = 190;
/** One looks at the floor from far, so what lies on it is made longer. */
const LONG = 1.7;
/** Where the candles on the table burn, in the painting: from its left, and from above. */
const FLAMES = [[0.349, 0.57], [0.53, 0.608], [0.64, 0.613]] as const; // biome-ignore format: three candles
/** Seconds of the blows, as the logic counts them (games/neighbours/src/logic/paper.ts). */
export const STRIKES = { begins: 2.3, each: 0.62 } as const;
/** Before that one walks to the board, takes both tools off the ledge, and puts the chisel where it belongs. */
const TAKES = { from: 1.15, has: 1.5 } as const;
/** So long the tools go back to the ledge, and then the hands let go of them. */
const BACK = { lays: 0.55, lets: 0.35 } as const;
/** How large the tools are, next to the sheet. */
const TOOL = 0.84;
const SHEETS = 50;
const ROWS = 5;
const WOOD: Look = { color: "#f0c9a0", shade: "#8f7aa0", shine: 0 };
const STEEL: Look = { color: "#c9d1de", shade: "#77809c", shine: 0.6 };
const HANDLE: Look = { color: "#c56a31", shade: "#8b5a6c", shine: 0.12 };

/** The table from near: where it is in the painting. */
const TABLE: Crop = { x: 0.045, y: 0.475, of: 0.72 };
const close = (painting: T.Texture, evening: boolean) =>
  framed((c, wide, high) => {
    const sky = c.createLinearGradient(0, 0, 0, high);
    sky.addColorStop(0, "#9ec3dd");
    sky.addColorStop(0.55, "#e2c79a");
    sky.addColorStop(1, "#cba374");
    c.fillStyle = sky;
    c.fillRect(0, 0, wide, high);
    const on = cropped(c, painting, TABLE);
    if (!evening) return;
    c.globalCompositeOperation = "multiply";
    c.fillStyle = "#5b4a86";
    c.fillRect(0, 0, wide, high);
    c.globalCompositeOperation = "lighter";
    for (const [x, y] of FLAMES) {
      const [a, b] = on(x, y);
      const g = c.createRadialGradient(a, b, 0, a, b, 330);
      g.addColorStop(0, "rgba(255,206,120,.95)");
      g.addColorStop(0.16, "rgba(255,160,70,.5)");
      g.addColorStop(1, "rgba(255,120,40,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, wide, high);
    }
  });

const sheetVertex =
  "varying vec2 v;varying vec3 tint;uniform float time;void main(){v=uv;tint=instanceColor;vec3 p=position;float k=1.-uv.y;vec4 q=instanceMatrix*vec4(p,1.);float s=instanceMatrix[3].x*3.+instanceMatrix[3].y*5.;q.z+=k*k*.05*sin(time*1.6+s+uv.x*2.);q.x+=k*.012*sin(time*1.1+s);gl_Position=projectionMatrix*modelViewMatrix*q;}";
// The paper is white and its ink is dark, so that one picture is enough for every colour.
const sheetFragment = `uniform sampler2D map;varying vec2 v;varying vec3 tint;void main(){vec4 t=texture2D(map,v);if(t.a<.02)discard;float k=smoothstep(.12,.9,t.g);gl_FragColor=vec4(mix(vec3(.023,.007,.014),tint*(.9+.2*v.y),k),t.a);
 #include <colorspace_fragment>
}`;
/** So near one stands at the board. */
const REACH = -0.7;
/** How high the tools lie on the ledge under the sheet, in the measure of the board. */
const LIES = ledgeOf(SHEET.high / SHEET.wide) + 0.045;
/** How high the sheet for trying lies on the board. */
const CARDS = 0.02;
const UP = new T.Vector3(0, 1, 0);
/** How the chisel stands on the paper, from its edge to its end: to whoever holds it, and a little up. */
const ALONG = new T.Vector3(0.2, 0.3, 0.93).normalize();
const DAY: Lit = { sun: "#fff3dc", shade: "#a08cc0", edge: "#fff0c8", from: [-0.45, 0.8, 0.5] };
/** In the evening only the candles shine. */
const EVENING = { sun: "#c98f78", shade: "#4c4272", edge: "#ffb765" } as const;
/**
 * The yard of a man who cuts paper, in Mexico. The pile of paper is nailed on a board, and one finds out which chisel makes
 * a form, how many blows it takes, and through how many sheets one blow goes.
 */
export class Yard extends Country<typeof files> {
  readonly behind = "#7fc0ec";
  readonly light: Lit = { ...DAY };
  /** All that stands or falls with the board. */
  readonly #board = new T.Group();
  #pile: Sheet | null = null;
  #card: Sheet | null = null;
  #piece: Sheet | null = null;
  #hang: { sheets: T.InstancedMesh; strings: T.LineSegments | T.InstancedMesh } | null = null;
  readonly #chisels = new Map<Edge, T.Group>();
  readonly #mallet = new T.Group();
  #sight: YardSight | null = null;
  #keys = { pile: "", card: "", piece: "", hang: "" };
  /** How long he strikes already, in seconds, and so many blows one sees. */
  #gone = 0;
  #struck = 0;
  #shake = 0;
  /** How far the sheet for trying came, and how far the others are on their way to the strings: from 0 to 1. */
  #shown = 0;
  #flown = 0;
  /** How far the board came from behind the man, and how dark it is: from 0 to 1. */
  #came = 1;
  #dusk = 0;
  readonly #block = new T.Group();
  /** His own pile, and what jumps out of it. */
  readonly #own = new T.Group();
  readonly #chips: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = [];
  #petals: { mesh: T.InstancedMesh; at: { x: number; z: number; turn: number; size: number }[] } | null =
    null;
  /** For how long the petals come already, in seconds. */
  #strewn = 0;
  readonly #flames: Sheet[] = [];
  /** What falls: for how long already. */
  #falls = 9;

  constructor(signal: AbortSignal, calm: boolean) {
    super(signal, calm, files, places);
  }
  static files = () => Object.values(files);
  protected readonly who = "craftsman";
  /** He cuts at his own block. While somebody else strikes he looks on, and in the evening the work is done. */
  protected around() {
    const s = this.#sight;
    return { works: !s?.blows && !s?.hang && !s?.goes, to: "child" } as const;
  }
  /** Where one goes to now, and what one looks at there. Null: wherever one likes. */
  override stand(tall: boolean): Stand | null {
    const s = this.#sight;
    const now = tall ? "tall" : "wide";
    if (s?.goes) return LOOKS[now];
    if (!s?.blows) return null;
    const { at, wide } = BOARD[now];
    const x = at[0] + this.#target(0).x * wide + 0.08;
    return { at: [x, REACH], to: [x - 0.1, at[2]] };
  }
  show(sight: YardSight) {
    const was = this.#sight;
    this.#sight = sight;
    const key = (s: YardSight | null) => JSON.stringify(s?.blows ?? null);
    if (key(was) !== key(sight)) {
      this.#gone = this.#struck = 0;
      if (!sight.blows) this.#shake = 0;
    }
    if (was && !was.sheet.open && sight.sheet.open && this.#falls > 2) this.#falls = 0;
    // Whoever finds this place again in the middle finds all as it was.
    if (!was) {
      this.#came = sight.table ? 0 : 1;
      if (sight.petals && !sight.table) this.#strewn = 99;
    }
    if (this.tall !== null) this.#draws();
  }

  protected furnish() {
    this.#bench();
    this.#papers();
    this.#tools();
    this.#feast();
  }
  protected settle(tall: boolean) {
    const now = tall ? "tall" : "wide";
    const [x, , z] = places.who[now].at;
    this.#block.position.set(x + BLOCK.x, 0, z);
    this.#board.scale.setScalar(BOARD[now].wide);
    this.#strings();
    this.#keys.hang = "";
    this.#strews(now);
    const { at, high } = places.right[now];
    const size = (this.tex.right?.image ?? { width: 1, height: 1 }) as { width: number; height: number };
    const wide = (high * size.width) / size.height;
    this.#flames.forEach((m, i) => {
      const [x, y] = FLAMES[i] as readonly [number, number];
      m.position.set(at[0] + (x - 0.5) * wide, at[1] + (1 - y) * high, at[2] + 0.02);
    });
    this.#draws();
  }
  /** What he cuts on himself: a slab of wood on three legs, and on it his own pile, under his chisel. */
  #bench() {
    const wood = this.own((this.tex.planks as T.Texture).clone());
    wood.wrapS = T.RepeatWrapping;
    wood.wrapT = T.MirroredRepeatWrapping;
    wood.needsUpdate = true;
    const { top, wide } = BLOCK;
    const add = (g: T.BufferGeometry, look: Look, at: readonly Spot[], thick = 0.009) =>
      this.solids.add(this.#block, g, look, at, thick);
    const slab = new T.CylinderGeometry(wide / 2, wide / 2 - 0.012, 0.09, 40);
    add(slab, { color: "#c98f5e", shade: "#7c5a78", shine: 0, map: wood }, [[0, top - 0.045, 0]]);
    for (const a of [0.5, 2.6, 4.7]) {
      const leg = beam(0.045, top - 0.08, 0.045).translate(0, -(top - 0.08) / 2, 0);
      leg
        .rotateZ(0.13)
        .rotateY(a)
        .translate(Math.cos(a) * wide * 0.27, top - 0.085, -Math.sin(a) * wide * 0.27);
      add(leg, { color: "#b98d6e", shade: "#8a78a4", shine: 0, map: wood }, [[0, 0, 0]]);
    }
    // No sheet lies quite as the one under it.
    for (let i = 0; i < 5; i++) {
      const sheet = new T.BoxGeometry(0.23, 0.0075, 0.19).rotateY(0.35 + Math.sin(i * 7.3) * 0.1);
      const color = COLOURS[(i * 2 + 1) % COLOURS.length] as string;
      this.solids.add(
        this.#own,
        sheet,
        { color, shade: color, shine: 0.1 },
        [[0, 0.004 + i * 0.0075, 0]],
        0.0035,
      );
    }
    this.#own.position.y = top;
    this.#block.add(this.#own);
    const chip = this.own(new T.PlaneGeometry(0.022, 0.03));
    for (let i = 0; i < CHIPS; i++) {
      const color = COLOURS[i % COLOURS.length] as string;
      const paint = this.own(new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
      const m = new T.Mesh(chip, paint);
      m.renderOrder = 9;
      m.visible = false;
      this.#chips.push(m);
      this.#block.add(m);
    }
    const shade = this.shadow(0, 0.03, 0.62, 0.34);
    this.#block.add(shade);
    this.group.add(this.#block);
  }
  /** Each blow shakes his pile and lets bits of paper jump out. Between two rounds he turns it. */
  #cuts() {
    const { since, round } = this.work;
    const t = Math.min(since, 9);
    this.#own.rotation.y = round * 0.55;
    this.#own.scale.y = 1 - 0.16 * Math.exp(-t * 22);
    this.#chips.forEach((m, i) => {
      const a = i * 2.4 + round * 1.7;
      const far = (0.16 + 0.07 * Math.sin(i * 5.1)) * t;
      const y = (0.75 + 0.3 * Math.sin(i * 3.7)) * t - 2.1 * t * t;
      m.visible = t < 0.9 && BLOCK.top + y > 0.02;
      m.position.set(Math.cos(a) * far, BLOCK.top + 0.045 + y, 0.06 + Math.abs(Math.sin(a)) * far);
      m.rotation.set(t * 9 + i, t * 6 + i * 2, t * 4);
      m.material.color.set(COLOURS[i % COLOURS.length] as string).multiply(this.solids.dim);
    });
  }
  /** The petals, the light of the candles, and the picture of the table from near. */
  #feast() {
    const g = this.own(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    const which = new Float32Array(PETALS);
    for (let i = 0; i < PETALS; i++) which[i] = i % 9 === 4 ? 3 : i % 3;
    g.setAttribute("which", new T.InstancedBufferAttribute(which, 1));
    const map = this.tex.petals as T.Texture;
    const mat = this.own(
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { map: { value: map }, dim: { value: new T.Color(1, 1, 1) } },
        vertexShader:
          "attribute float which;varying vec2 v;void main(){v=vec2((uv.x*.96+.02+which)*.25,uv.y);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
        fragmentShader: `uniform sampler2D map;uniform vec3 dim;varying vec2 v;void main(){vec4 t=texture2D(map,v);if(t.a<.02)discard;gl_FragColor=vec4(t.rgb*dim,t.a);
 #include <colorspace_fragment>
}`,
      }),
    );
    const mesh = this.own(new T.InstancedMesh(g, mat, PETALS));
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = -4;
    this.#petals = { mesh, at: [] };
    this.group.add(mesh);
    const el = document.createElement("canvas");
    el.width = el.height = 256;
    const c = el.getContext("2d") as CanvasRenderingContext2D;
    const light = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    light.addColorStop(0, "rgba(255,226,150,1)");
    light.addColorStop(0.12, "rgba(255,180,84,.62)");
    light.addColorStop(0.45, "rgba(255,132,44,.2)");
    light.addColorStop(1, "rgba(255,110,30,0)");
    c.fillStyle = light;
    c.fillRect(0, 0, 256, 256);
    const shine = this.own(texture(el));
    for (const _ of FLAMES) {
      const m = this.sheet(1, 1, -3);
      m.material.map = shine;
      m.material.blending = T.AdditiveBlending;
      m.visible = false;
      this.#flames.push(m);
      this.group.add(m);
    }
  }
  /** Where each petal lies along the path: never twice the same way, and always as it was. */
  #strews(now: "tall" | "wide") {
    const p = this.#petals;
    if (!p) return;
    const line = new T.CatmullRomCurve3(PATH[now].map(([x, z]) => new T.Vector3(x, 0, z)));
    const roll = (i: number, k: number) => {
      const a = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
      return a - Math.floor(a);
    };
    p.at = Array.from({ length: PETALS }, (_, i) => {
      const k = (i + 0.5) / PETALS;
      const on = line.getPointAt(k);
      const way = line.getTangentAt(k);
      const off = (roll(i, 1) + roll(i, 2) - 1) * 0.24;
      return {
        x: on.x - way.z * off,
        z: on.z + way.x * off,
        turn: roll(i, 3) * 6.3,
        size: (i % 9 === 4 ? 0.23 : 0.155) * (0.85 + roll(i, 4) * 0.35),
      };
    });
  }
  /** The board and its two legs, the pile on it, the sheet for trying, and what falls out. */
  #papers() {
    const b = this.#board;
    b.rotation.x = LEANS;
    const high = SHEET.high / SHEET.wide;
    this.easel(b, high, this.tex.planks as T.Texture, 1.14);
    this.#pile = this.sheet(1, high, 2);
    this.#pile.position.z = -0.006;
    this.solids.add(
      b,
      new T.SphereGeometry(0.0115, 12, 8),
      STEEL,
      [-1, 1].flatMap((x): Spot[] => [[x * 0.462, high / 2 - 0.037, 0.004], [x * 0.462, -0.21, 0.004]]), // biome-ignore format: two and two
      0.0035,
    );
    this.#card = this.sheet(1.02, (1.02 * CARD.high) / CARD.wide, 4);
    this.#card.visible = false;
    this.#piece = this.sheet(180 / SHEET.wide, 180 / SHEET.wide, 6);
    this.#piece.visible = false;
    b.add(this.#pile, this.#card, this.#piece);
    this.group.add(b);
  }
  #tools() {
    const add = (to: T.Object3D, g: T.BufferGeometry, look: Look, at: Spot = [0, 0, 0]) =>
      this.solids.add(to, g, look, [at], 0.0045);
    // Each stands with its edge at nought, and goes up from there.
    const heads: Record<Edge, () => T.BufferGeometry> = {
      ring: () => new T.CylinderGeometry(0.02, 0.028, 0.1, 18),
      gouge: () => new T.CylinderGeometry(0.019, 0.05, 0.1, 18, 1, false, 0, Math.PI),
      flat: () => new T.BoxGeometry(0.085, 0.1, 0.012),
      corner: () => new T.CylinderGeometry(0.018, 0.046, 0.1, 4),
    };
    for (const [edge, head] of Object.entries(heads) as [Edge, () => T.BufferGeometry][]) {
      const g = new T.Group();
      add(g, head(), STEEL, [0, 0.05, 0]);
      add(g, new T.CylinderGeometry(0.02, 0.02, 0.025, 14), STEEL, [0, 0.11, 0]);
      add(g, new T.CylinderGeometry(0.021, 0.017, 0.13, 14), HANDLE, [0, 0.185, 0]);
      g.visible = false;
      this.#chisels.set(edge, g);
      this.#board.add(g);
    }
    // The head of the mallet strikes along its own height, and its handle goes out to the right.
    add(this.#mallet, new T.CylinderGeometry(0.05, 0.05, 0.14, 20), HANDLE);
    add(
      this.#mallet,
      new T.CylinderGeometry(0.014, 0.017, 0.26, 12).rotateZ(Math.PI / 2),
      WOOD,
      [0.16, 0, 0],
    );
    this.#board.add(this.#mallet);
    for (const g of [...this.#chisels.values(), this.#mallet]) g.scale.setScalar(TOOL);
  }

  /** Where each sheet hangs: five strings, one behind the other, with ten on each. */
  #place(i: number): { at: T.Vector3; size: number; lean: number } {
    const tall = this.tall ?? true;
    const row = Math.floor(i / (SHEETS / ROWS));
    const k = ((i % (SHEETS / ROWS)) + 0.5) / (SHEETS / ROWS);
    const [half, top, step, size] = tall ? [1.66, 3.28, 0.34, 0.315] : [2.9, 2.86, 0.3, 0.38];
    const x = (k - 0.5) * 2;
    const z = -0.95 - row * 0.16;
    const sag = (1 - x * x) * (tall ? 0.16 : 0.22);
    return {
      at: new T.Vector3(x * half, top - row * step - sag, z),
      size,
      lean: x * (tall ? 0.19 : 0.17),
    };
  }
  #strings() {
    const old = this.#hang;
    if (old)
      for (const m of [old.sheets, old.strings]) {
        m.removeFromParent();
        m.geometry.dispose();
        (m.material as T.Material).dispose();
      }
    const high = SHEET.high / SHEET.wide;
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { map: { value: null }, time: { value: 0 } },
      vertexShader: sheetVertex,
      fragmentShader: sheetFragment,
    });
    const sheets = new T.InstancedMesh(new T.PlaneGeometry(1, high, 1, 5), mat, SHEETS);
    const c = new T.Color();
    for (let i = 0; i < SHEETS; i++)
      sheets.setColorAt(i, c.set(COLOURS[(i * 3 + Math.floor(i / 10)) % COLOURS.length] as string));
    sheets.frustumCulled = false;
    sheets.renderOrder = 7;
    sheets.visible = false;
    const points: number[] = [];
    for (let row = 0; row < ROWS; row++)
      for (let i = 0; i < 24; i++)
        for (const k of [i, i + 1]) {
          const x = (k / 24 - 0.5) * 2;
          const tall = this.tall ?? true;
          const [half, top, step, size] = tall ? [1.66, 3.28, 0.34, 0.315] : [2.9, 2.86, 0.3, 0.38];
          points.push(
            x * half * 1.35,
            top - row * step - (1 - (x * 1.35) ** 2) * (tall ? 0.16 : 0.22) + (size * high) / 2 - 0.006,
            -0.955 - row * 0.16,
          );
        }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    const strings = new T.LineSegments(
      g,
      new T.LineBasicMaterial({ color: "#3a2430", transparent: true, opacity: 0, depthWrite: false }),
    );
    strings.frustumCulled = false;
    strings.renderOrder = 7;
    this.#hang = { sheets, strings };
    this.group.add(strings, sheets);
  }

  /** Draws the paper again, if anything on it changed. */
  #draws() {
    const s = this.#sight;
    if (!s) return;
    const put = (
      name: "pile" | "card" | "piece",
      m: Sheet | null,
      key: string,
      draw: () => HTMLCanvasElement,
    ) => {
      if (!m || this.#keys[name] === key) return;
      this.#keys[name] = key;
      this.paints(m, draw());
    };
    const { blows, sheet } = s;
    const all = blowsOf(sheet.cut);
    const done = blows && !blows.tries ? this.#struck : sheet.done;
    const open = sheet.open || (!!blows && !blows.tries && done >= all);
    const look: SheetLook = { ...sheet, done, open };
    put("pile", this.#pile, JSON.stringify(look), () => pile(look));
    put("piece", this.#piece, `${sheet.cut} ${sheet.colour}`, () => piece(sheet.cut, sheet.colour));
    const on = s.card;
    if (on) {
      const now: Card = on.kind === "trace" ? { ...on, done: on.done || this.#struck > 0 } : on;
      put("card", this.#card, JSON.stringify(now), () => card(now));
    }
    const h = this.#hang;
    const hung = `${sheet.cut}`;
    if (h && s.hang && this.#keys.hang !== hung) {
      this.#keys.hang = hung;
      const mat = h.sheets.material as T.ShaderMaterial;
      (mat.uniforms.map?.value as T.Texture | null)?.dispose();
      const map = this.own(texture(hangs(sheet)));
      mat.uniforms.map = { value: map };
    }
  }

  protected goes(dt: number, time: number) {
    this.#cuts();
    this.#comes(dt);
    this.#cards(dt);
    this.#strike(dt);
    this.#fall(dt);
    this.#flies(dt, time);
    this.#darkens(dt, time);
    this.#paths(dt);
    this.#shake = Math.max(0, this.#shake - dt * 5);
    this.#board.rotation.z = this.calm ? 0 : Math.sin(this.#shake * 14) * this.#shake * 0.006;
  }
  /** The board comes from behind the man when it is needed, and is carried back while the sheets go up. */
  #comes(dt: number) {
    const s = this.#sight;
    const now = this.tall ? "tall" : "wide";
    const on = !s?.table && !s?.hang;
    const k = this.calm ? 1 : dt / 1.5;
    this.#came = Math.min(1, Math.max(0, this.#came + (on ? k : -k)));
    const c = ease(this.#came);
    this.#board.position.set(...(s?.hang ? OUT : ASIDE)[now]).lerp(new T.Vector3(...BOARD[now].at), c);
    this.#board.position.y += Math.sin(c * Math.PI) * 0.06;
    this.#board.rotation.y = (1 - c) * 0.42;
  }
  /** After the sheets hang it gets dark, and only the candles are left. */
  #darkens(dt: number, time: number) {
    const to = this.#sight?.hang && this.#flown > 0.8 ? 1 : 0;
    const k = this.calm ? 1 : dt / (to ? 1.7 : 0.7);
    const was = this.#dusk;
    this.#dusk += Math.max(-k, Math.min(k, to - this.#dusk));
    const d = ease(this.#dusk);
    this.#flames.forEach((m, i) => {
      m.visible = d > 0;
      const flicker = this.calm
        ? 1
        : 1 + 0.07 * Math.sin(time * 9 + i * 2.1) + 0.05 * Math.sin(time * 23 + i);
      m.scale.setScalar((1.5 + (i % 2) * 0.35) * flicker);
      m.material.opacity = d * 0.85;
    });
    if (was === this.#dusk) return;
    this.darkens(d);
    for (const key of ["sun", "shade", "edge"] as const)
      this.light[key] = `#${new T.Color(DAY[key]).lerp(new T.Color(EVENING[key]), d).getHexString()}`;
    const petals = this.#petals?.mesh.material as T.ShaderMaterial | undefined;
    if (petals)
      petals.uniforms.dim = {
        value: new T.Color(1, 1, 1).lerp(new T.Color(0.78, 0.5, 0.42), d),
      };
  }
  /** One petal after the other falls on the path, from where one comes to the table. */
  #paths(dt: number) {
    const p = this.#petals;
    if (!p) return;
    this.#strewn = this.#sight?.petals ? this.#strewn + (this.calm ? 9 : dt) : 0;
    p.mesh.visible = this.#strewn > 0;
    if (!p.mesh.visible) return;
    const m = new T.Matrix4();
    const q = new T.Quaternion();
    const up = new T.Vector3(0, 1, 0);
    p.at.forEach(({ x, z, turn, size }, i) => {
      const k = Math.min(1, Math.max(0, (this.#strewn - 0.5 - (i / PETALS) * 1.3) / 0.42));
      q.setFromAxisAngle(up, turn + (1 - k) * 2.4);
      const big = size * Math.min(1, k * 4);
      m.compose(new T.Vector3(0, 0, 0), q, new T.Vector3(big, big, big));
      // It is turned first and made longer then, so that each looks as it does in the painting.
      m.premultiply(new T.Matrix4().makeScale(1, 1, LONG));
      m.setPosition(x + (1 - k) * 0.07, 0.012 + (1 - k) ** 2 * 0.5, z);
      p.mesh.setMatrixAt(i, m);
    });
    p.mesh.instanceMatrix.needsUpdate = true;
  }
  #cards(dt: number) {
    const m = this.#card;
    if (!m) return;
    const to = this.#sight?.card ? 1 : 0;
    const k = this.calm ? 1 : dt / 0.45;
    this.#shown += Math.max(-k, Math.min(k, to - this.#shown));
    m.visible = this.#shown > 0.01;
    const s = ease(this.#shown);
    m.position.set(0, CARDS - (1 - s) * 0.16, 0.03);
    m.material.opacity = s;
    m.rotation.z = -0.02;
    const near = this.#sight?.near ?? null;
    this.glimpse(dt, near, () => close(this.tex.right as T.Texture, near === "evening"));
  }
  /** Where the chisel stands now, on the board. */
  #target(i: number): { x: number; y: number; turn: number } {
    const s = this.#sight as YardSight;
    const size = SHEET.wide;
    if (s.blows?.tries)
      return {
        x: ((TRY.x - CARD.wide / 2) / CARD.wide) * 1.02,
        y: CARDS - ((TRY.y - CARD.high / 2) / CARD.wide) * 1.02,
        turn: 0,
      };
    const spot = spotOf(s.sheet.spot ?? 0);
    const on = strikes(s.sheet.cut, i);
    const [a, b] = [Math.cos(spot.turn), Math.sin(spot.turn)];
    const k = LARGE;
    const x = spot.x + (on.x * a - on.y * b) * k;
    const y = spot.y + (on.x * b + on.y * a) * k;
    return { x: (x - size / 2) / size, y: -(y - SHEET.high / 2) / size, turn: -(spot.turn + on.turn) };
  }
  /** Where a tool lies on the ledge: the chisels one beside the other, and the mallet at the right. */
  #ledge(i: number): { at: T.Vector3; turn: T.Quaternion } {
    const mallet = i < 0;
    return {
      at: new T.Vector3(mallet ? 0.27 : -0.5 + i * 0.235, LIES + (mallet ? 0.024 : 0), 0.045),
      turn: mallet
        ? new T.Quaternion().setFromUnitVectors(UP, new T.Vector3(0, 0, 1))
        : new T.Quaternion().setFromUnitVectors(UP, new T.Vector3(1, 0, 0)),
    };
  }
  #strike(dt: number) {
    const s = this.#sight;
    if (!s) return;
    const lie = s.tools;
    for (const [edge, g] of this.#chisels) {
      const i = lie.indexOf(edge);
      g.visible = i >= 0 && !s.hang;
      const { at, turn } = this.#ledge(Math.max(0, i));
      g.position.copy(at);
      g.quaternion.copy(turn);
    }
    const rest = this.#ledge(-1);
    this.#mallet.visible = !s.hang && lie.length > 0;
    this.#mallet.position.copy(rest.at);
    this.#mallet.quaternion.copy(rest.turn);
    const g = s.blows && this.#chisels.get(s.blows.edge);
    if (!s.blows || !g) return this.lets(dt);
    const stood = { at: g.position.clone(), turn: g.quaternion.clone() };
    // Whoever still walks there has nothing in their hands yet.
    this.#gone += dt;
    if (this.#gone > TAKES.from && !this.there) this.#gone = TAKES.from;
    const { many } = s.blows;
    const t = this.#gone - STRIKES.begins;
    const i = Math.min(many - 1, Math.max(0, Math.floor(t / STRIKES.each)));
    // In each beat the mallet goes back, and comes down at six tenths of it.
    const beat = t < 0 ? 0 : t / STRIKES.each - i;
    const hits = Math.min(many, t < 0 ? 0 : i + (beat >= 0.6 ? 1 : 0));
    if (hits > this.#struck) {
      this.#struck = hits;
      this.#shake = 1;
      if (!s.blows.tries && hits === blowsOf(s.sheet.cut) && !s.sheet.open) this.#falls = 0;
      this.#draws();
    }
    const over = t - many * STRIKES.each;
    const last = over > 0;
    /** 0: it lies on the ledge. 1: it is at its work. */
    const work = last
      ? 1 - ease(over / BACK.lays)
      : ease((this.#gone - TAKES.has) / (STRIKES.begins - TAKES.has));
    const holds = last
      ? 1 - ease((over - BACK.lays) / BACK.lets)
      : ease((this.#gone - TAKES.from) / (TAKES.has - TAKES.from));
    const now = this.#target(i);
    const next = this.#target(Math.min(many - 1, i + 1));
    const go = ease((beat - 0.72) / 0.28);
    const mix = (a: number, b: number) => a + (b - a) * (i < many - 1 ? go : 0);
    let turn = next.turn - now.turn;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const lift = i < many - 1 ? Math.sin(go * Math.PI) * 0.03 : 0;
    // It stands on the paper and leans to whoever holds it, so that one sees its edge and what it does.
    g.position.set(mix(now.x, next.x), mix(now.y, next.y), (s.blows.tries ? 0.034 : 0.005) + lift);
    g.quaternion
      .setFromUnitVectors(UP, ALONG)
      .multiply(new T.Quaternion().setFromAxisAngle(UP, now.turn + (i < many - 1 ? turn * go : 0)));
    const swing =
      t < 0 || last ? 0.1 : beat < 0.42 ? 0.17 * ease(beat / 0.42) : 0.17 * (1 - ease((beat - 0.42) / 0.18));
    const back = last || t < 0 ? 0.1 : beat > 0.6 ? 0.07 * ease((beat - 0.6) / 0.4) : swing;
    this.#mallet.position.copy(g.position).addScaledVector(ALONG, (0.25 + 0.07) * TOOL + back);
    // Its head strikes along the chisel, and its handle goes to the right hand.
    const side = new T.Vector3(0.72, -0.62, 0).addScaledVector(ALONG, 0);
    side.addScaledVector(ALONG, -side.dot(ALONG)).normalize();
    this.#mallet.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(side, ALONG, side.clone().cross(ALONG)),
    );
    for (const [m, from] of [
      [g, stood],
      [this.#mallet, rest],
    ] as const) {
      m.position.lerpVectors(from.at, m.position.clone(), work);
      m.position.z += Math.sin(work * Math.PI) * 0.06;
      m.quaternion.slerpQuaternions(from.turn, m.quaternion.clone(), work);
    }
    this.#grips(g, holds);
  }
  /** The left hand has the chisel, and the right one the mallet. */
  #grips(chisel: T.Group, much: number) {
    this.holds("Right", this.#mallet, much, {
      at: [0.21, 0, 0],
      way: [-1, 0, 0],
      palm: [1, 0.1, 0.35],
      round: 0.016,
    });
    this.holds("Left", chisel, much, {
      at: [0, 0.175, 0],
      way: [0, 1, 0],
      palm: [-1, 0, 0.25],
      round: 0.019,
    });
  }
  /** What was between the blows falls down, and turns over. */
  #fall(dt: number) {
    const m = this.#piece;
    const s = this.#sight;
    if (!m || !s) return;
    this.#falls += dt;
    const t = this.#falls;
    m.visible = t < 1.1 && s.sheet.spot !== null && !this.calm;
    if (!m.visible) return;
    const spot = spotOf(s.sheet.spot ?? 0);
    const [x, y] = [(spot.x - SHEET.wide / 2) / SHEET.wide, -(spot.y - SHEET.high / 2) / SHEET.wide];
    m.position.set(x + Math.sin(t * 5) * 0.05 * t, y - t * t * 0.62, 0.03 + t * 0.16);
    m.rotation.set(t * 3.1, t * 2.2, -spot.turn + t * 1.3);
    m.scale.setScalar(LARGE);
    m.material.side = T.DoubleSide;
    m.material.opacity = Math.min(1, (1.1 - t) * 4);
  }
  /** One sheet after the other goes from the pile to its place on the strings. */
  #flies(dt: number, time: number) {
    const h = this.#hang;
    if (!h) return;
    const to = this.#sight?.hang ? 1 : 0;
    if (!to) this.#flown = 0;
    else this.#flown = this.calm ? 1 : Math.min(1, this.#flown + dt / 3.4);
    h.sheets.visible = h.strings.visible = this.#flown > 0;
    const line = h.strings.material as T.LineBasicMaterial;
    line.opacity = ease(this.#flown * 5) * 0.9;
    const now = this.tall ? "tall" : "wide";
    const b = BOARD[now];
    if (this.#pile) this.#pile.visible = this.#flown === 0;
    if (!h.sheets.visible) return;
    const mat = h.sheets.material as T.ShaderMaterial;
    mat.uniforms.time = { value: this.calm ? 0 : time };
    const from = new T.Vector3(...b.at);
    const m = new T.Matrix4();
    const q = new T.Quaternion();
    const z = new T.Vector3(0, 0, 1);
    for (let i = 0; i < SHEETS; i++) {
      // Those far back first, so that the near ones lie over them.
      const row = ROWS - 1 - Math.floor(i / 10);
      const n = row * 10 + (i % 10);
      const k = ease((this.#flown - (i / SHEETS) * 0.62) / 0.36);
      const p = this.#place(n);
      const at = from.clone().lerp(p.at, k);
      at.z += Math.sin(k * Math.PI) * 0.9;
      at.y += Math.sin(k * Math.PI) * 0.25;
      const size = (b.wide + (p.size - b.wide) * k) * (k > 0 ? 1 : 0);
      q.setFromAxisAngle(z, p.lean * k + Math.sin(k * Math.PI) * 0.3 * (i % 2 ? 1 : -1));
      h.sheets.setMatrixAt(i, m.compose(at, q, new T.Vector3(size, size, size)));
    }
    h.sheets.instanceMatrix.needsUpdate = true;
  }
  override dispose() {
    for (const m of [this.#pile, this.#card, this.#piece]) m?.material.map?.dispose();
    for (const m of this.#hang ? [this.#hang.sheets, this.#hang.strings] : []) {
      m.geometry.dispose();
      (m.material as T.Material).dispose();
    }
    super.dispose();
  }
}
