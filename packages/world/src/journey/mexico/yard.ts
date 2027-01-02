import * as T from "three";
import { Pictures } from "../../street/place/place";
import { SIDE } from "../../town/globe/eye";
import type { Room, Ways } from "../inside";
import { Solids } from "../solid";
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

const picture = (name: string) => new URL(`../../../assets/town/journey/${name}.avif`, import.meta.url).href;
const files = {
  tall: picture("mexico/far-tall"),
  wide: picture("mexico/far-wide"),
  floor: picture("mexico/floor"),
  house: picture("mexico/house"),
  cactus: picture("mexico/cactus"),
  man: picture("mexico/man"),
  planks: picture("sea/floor"),
} as const;

/** What one sees in the yard now. */
export interface YardSight {
  sheet: SheetLook;
  /** He strikes: with which chisel, and how often. `tries`: on the sheet for trying, and not on the pile. */
  blows?: { edge: Edge; many: number; tries: boolean } | null;
  card?: Card | null;
  /** All the sheets hang on their strings. */
  hang?: boolean;
}
type Spot = readonly [number, number, number];
/** A painting that stands there: where the middle of its foot is, and how high it is. */
interface Stands {
  at: Spot;
  high: number;
}
const FAR: Ways<{ at: Spot; wide: number }> = {
  tall: { at: [0, 3.45, -12], wide: 9.6 },
  wide: { at: [0, 3.5, -12], wide: 25.6 },
};
const HOUSE: Ways<Stands> = {
  tall: { at: [2.2, -0.42, -3.3], high: 4.3 },
  wide: { at: [4.3, -0.5, -2.4], high: 4.5 },
};
const CACTUS: Ways<Stands> = {
  tall: { at: [-3.1, -0.5, -4.2], high: 4.6 },
  wide: { at: [-4.1, -0.42, -2.6], high: 4 },
};
const MAN: Ways<Stands> = {
  tall: { at: [-1.22, 0, -0.86], high: 1.83 },
  wide: { at: [-2.25, 0, -0.86], high: 1.83 },
};
/** The board with the paper: the middle of the sheet, how wide it is, and how far it leans back. */
const BOARD: Ways<{ at: Spot; wide: number }> = {
  tall: { at: [0.22, 2.25, -1.2], wide: 1.8 },
  wide: { at: [0.25, 1.95, -1.2], wide: 1.72 },
};
const LEANS = -0.1;
/** There it stands without any paper, behind the man, once all the sheets hang. */
const ASIDE: Ways<Spot> = { tall: [-1.72, 1.5, -2.7], wide: [-2.9, 1.44, -2.3] };
/** Seconds of the blows, as the logic counts them (games/neighbours/src/logic/paper.ts). */
export const STRIKES = { begins: 0.9, each: 0.62 } as const;
const SHEETS = 50;
const ROWS = 5;
const WOOD = { color: "#f0c9a0", shade: "#8f7aa0", shine: 0 };
const DARK = { color: "#b98d6e", shade: "#8a78a4", shine: 0 };
const STEEL = { color: "#c9d1de", shade: "#77809c", shine: 0.6 };
const HANDLE = { color: "#c56a31", shade: "#8b5a6c", shine: 0.12 };

// Who stands there breathes: from the hips up he goes a little to the side and back, and his feet stay.
const manVertex =
  "uniform float time;varying vec2 v;void main(){v=uv;vec3 p=position;float k=smoothstep(.32,1.,uv.y);p.x+=k*.012*sin(time*.9);p.y+=k*.007*sin(time*1.7);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}";
const manFragment = `uniform sampler2D map;varying vec2 v;void main(){gl_FragColor=texture2D(map,v);if(gl_FragColor.a<.01)discard;
 #include <colorspace_fragment>
}`;
const sheetVertex =
  "varying vec2 v;varying vec3 tint;uniform float time;void main(){v=uv;tint=instanceColor;vec3 p=position;float k=1.-uv.y;vec4 q=instanceMatrix*vec4(p,1.);float s=instanceMatrix[3].x*3.+instanceMatrix[3].y*5.;q.z+=k*k*.05*sin(time*1.6+s+uv.x*2.);q.x+=k*.012*sin(time*1.1+s);gl_Position=projectionMatrix*modelViewMatrix*q;}";
// The paper is white and its ink is dark, so that one picture is enough for every colour.
const sheetFragment = `uniform sampler2D map;varying vec2 v;varying vec3 tint;void main(){vec4 t=texture2D(map,v);if(t.a<.02)discard;float k=smoothstep(.12,.9,t.g);gl_FragColor=vec4(mix(vec3(.023,.007,.014),tint*(.9+.2*v.y),k),t.a);
 #include <colorspace_fragment>
}`;
const ease = (k: number) => {
  const a = Math.min(1, Math.max(0, k));
  return a * a * (3 - 2 * a);
};
/** What was drawn in a canvas, for the graphics chip. */
function texture(el: HTMLCanvasElement): T.CanvasTexture {
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

/**
 * The yard of a man who cuts paper, in Mexico. The pile of paper is nailed on a board, and one finds out which chisel makes
 * a form, how many blows it takes, and through how many sheets one blow goes.
 */
export class Yard implements Room {
  readonly group = new T.Group();
  readonly behind = "#7fc0ec";
  readonly shot = {
    tall: { from: [0, 3, 7.6], to: [0, 1.66, 0], fov: 46 },
    wide: { from: [0, 2.5, 7], to: [0, 1.6, 0], fov: 32 },
  } satisfies Room["shot"];
  readonly start = { tall: [0.95, -0.1], wide: [1.55, 0.05] } satisfies Room["start"];
  readonly floor = { tall: [-1.7, 1.7, -0.4, 2], wide: [-4.2, 4.2, -0.4, 1.8] } satisfies Room["floor"];
  readonly light = {
    sun: "#fff3dc",
    shade: "#a08cc0",
    edge: "#fff0c8",
    from: [-0.45, 0.8, 0.5],
  } satisfies Room["light"];
  readonly #pictures: Pictures;
  readonly #calm: boolean;
  readonly #solids: Solids;
  #tex: Partial<Record<keyof typeof files, T.Texture>> = {};
  #rest: { dispose(): void }[] = [];
  #made: { tall: boolean } | null = null;
  #man: T.ShaderMaterial | null = null;
  readonly #stand = new Map<"house" | "cactus" | "man" | "far" | "under", T.Mesh>();
  /** All that stands or falls with the board. */
  readonly #board = new T.Group();
  #pile: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | null = null;
  #card: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | null = null;
  #piece: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | null = null;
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
  /** What falls: for how long already. */
  #falls = 9;

  constructor(signal: AbortSignal, calm: boolean) {
    this.#pictures = new Pictures(signal);
    this.#calm = calm;
    this.#solids = new Solids(
      new T.Vector3(...this.light.from).normalize().applyAxisAngle(new T.Vector3(0, 1, 0), SIDE),
    );
  }
  static files = () => Object.values(files);
  async bring(tall: boolean) {
    const names = (Object.keys(files) as (keyof typeof files)[]).filter(
      (k) => k !== (tall ? "wide" : "tall") && !this.#tex[k],
    );
    await Promise.all(
      names.map(async (k) => {
        const map = await this.#pictures.get(files[k], 2200);
        map.minFilter = T.LinearMipmapLinearFilter;
        this.#tex[k] = map;
      }),
    );
  }
  has(tall: boolean) {
    return !!this.#tex[tall ? "tall" : "wide"] && !!this.#tex.man && !!this.#tex.planks && !!this.#tex.house;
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
    if (this.#made) this.#draws();
  }

  #own<D extends { dispose(): void }>(d: D): D {
    this.#rest.push(d);
    return d;
  }
  #paper(wide: number, high: number, order: number) {
    const m = new T.Mesh(
      this.#own(new T.PlaneGeometry(wide, high)),
      this.#own(new T.MeshBasicMaterial({ transparent: true, depthWrite: false })),
    );
    m.renderOrder = order;
    return m;
  }
  #builds(tall: boolean) {
    if (!this.#man) this.#furnish();
    const now = tall ? "tall" : "wide";
    this.#made = { tall };
    const t = this.#tex;
    const far = this.#stand.get("far") as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
    const sky = t[now] as T.Texture;
    const size = sky.image as { width: number; height: number };
    far.material.map = sky;
    far.material.needsUpdate = true;
    far.position.set(...FAR[now].at);
    far.scale.set(FAR[now].wide, (FAR[now].wide * size.height) / size.width, 1);
    for (const [name, { at, high }] of [
      ["house", HOUSE[now]],
      ["cactus", CACTUS[now]],
      ["man", MAN[now]],
    ] as const) {
      const m = this.#stand.get(name) as T.Mesh;
      const { width, height } = (t[name] as T.Texture).image as { width: number; height: number };
      m.position.set(at[0], at[1] + high / 2, at[2]);
      m.scale.set((high * width) / height, high, 1);
    }
    const under = this.#stand.get("under") as T.Mesh;
    under.position.set(MAN[now].at[0], 0.006, MAN[now].at[2] + 0.06);
    const { at, wide } = BOARD[now];
    this.#board.position.set(...at);
    this.#board.scale.setScalar(wide);
    this.#strings();
    this.#keys.hang = "";
    this.#draws();
  }
  #furnish() {
    const t = this.#tex;
    const floor = t.floor as T.Texture;
    floor.wrapS = floor.wrapT = T.RepeatWrapping;
    floor.anisotropy = 8;
    const ground = this.#own(new T.PlaneGeometry(30, 16, 1, 16));
    const uv = ground.getAttribute("uv");
    // Far away the stones go over into the earth of the painting, without an edge.
    const clear = new Float32Array(uv.count * 4).fill(1);
    for (let i = 0; i < uv.count; i++) {
      clear[i * 4 + 3] = ease((1 - uv.getY(i)) * 5.3);
      uv.setXY(i, uv.getX(i) * 6.4, uv.getY(i) * 3.4 + 0.3);
    }
    ground.setAttribute("color", new T.BufferAttribute(clear, 4));
    const stones = new T.Mesh(
      ground,
      this.#own(
        new T.MeshBasicMaterial({ map: floor, color: "#f4e6dc", vertexColors: true, transparent: true }),
      ),
    );
    stones.rotation.x = -Math.PI / 2;
    stones.position.z = -0.4;
    stones.renderOrder = -8;
    // The ground is flat and all else stands on it or before it, so nothing of it hides a painting behind.
    stones.material.depthWrite = false;
    this.group.add(stones);

    const one = this.#own(new T.PlaneGeometry(1, 1));
    const far = new T.Mesh(one, this.#own(new T.MeshBasicMaterial({ depthWrite: false })));
    far.renderOrder = -9;
    this.#stand.set("far", far);
    for (const [name, order] of [
      ["cactus", -7],
      ["house", -6],
    ] as const) {
      const m = new T.Mesh(
        one,
        this.#own(
          new T.MeshBasicMaterial({ map: t[name] as T.Texture, transparent: true, depthWrite: false }),
        ),
      );
      m.renderOrder = order;
      this.#stand.set(name, m);
    }
    this.#man = this.#own(
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { map: { value: t.man }, time: { value: 0 } },
        vertexShader: manVertex,
        fragmentShader: manFragment,
      }),
    );
    const man = new T.Mesh(this.#own(new T.PlaneGeometry(1, 1, 1, 24)), this.#man);
    // He stands before the strings, and isn't solid, so he comes after what hangs on them.
    man.renderOrder = 8;
    this.#stand.set("man", man);
    const dark = this.#shadow();
    const under = new T.Mesh(one, dark);
    under.rotation.x = -Math.PI / 2;
    under.scale.set(1.25, 0.62, 1);
    under.renderOrder = -5;
    this.#stand.set("under", under);
    const table = new T.Mesh(one, dark);
    table.rotation.x = -Math.PI / 2;
    table.scale.set(3.3, 1.5, 1);
    table.position.set(0.26, 0.007, -1);
    table.renderOrder = -5;
    this.group.add(...this.#stand.values(), table);
    this.#bench(t.planks as T.Texture);
    this.#papers();
    this.#tools();
  }
  #shadow() {
    const el = document.createElement("canvas");
    el.width = el.height = 128;
    const c = el.getContext("2d") as CanvasRenderingContext2D;
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(52,28,40,.62)");
    g.addColorStop(0.55, "rgba(52,28,40,.4)");
    g.addColorStop(1, "rgba(52,28,40,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    return this.#own(
      new T.MeshBasicMaterial({ map: this.#own(texture(el)), transparent: true, depthWrite: false }),
    );
  }
  /** A beam, with the grain of the wood along it. */
  #beam(x: number, y: number, z: number, long = Math.max(x, y, z)) {
    const g = new T.BoxGeometry(x, y, z);
    const [uv, p, n] = [g.getAttribute("uv"), g.getAttribute("position"), g.getAttribute("normal")];
    for (let i = 0; i < uv.count; i++) {
      const up = y === long;
      const a = up ? p.getY(i) : p.getX(i);
      const b = Math.abs(n.getZ(i)) > 0.5 ? (up ? p.getX(i) : p.getY(i)) : p.getZ(i);
      uv.setXY(i, b * 0.8 + 0.37, a * 0.45 + 0.2);
    }
    return g;
  }
  #bench(planks: T.Texture) {
    const map = planks.clone();
    map.wrapS = T.RepeatWrapping;
    map.wrapT = T.MirroredRepeatWrapping;
    map.needsUpdate = true;
    this.#own(map);
    const add = (g: T.BufferGeometry, look: typeof WOOD, at: readonly Spot[], ink = 0.011) =>
      this.#solids.add(this.group, g, { ...look, map }, at, ink);
    const x = 0.26;
    add(this.#beam(2.3, 0.08, 0.74), WOOD, [[x, 0.84, -0.98]]);
    add(
      this.#beam(0.11, 0.8, 0.11),
      DARK,
      [-1, 1].flatMap((q): Spot[] => [[x + q * 1.03, 0.4, -0.68], [x + q * 1.03, 0.4, -1.26]]), // biome-ignore format: two and two
    );
    add(this.#beam(2.05, 0.14, 0.05), DARK, [[x, 0.72, -0.66]]);
    add(this.#beam(2.05, 0.09, 0.06), DARK, [[x, 0.24, -0.68]]);
  }
  /** The board and its two legs, the pile on it, the sheet for trying, and what falls out. */
  #papers() {
    const b = this.#board;
    b.rotation.x = LEANS;
    const high = SHEET.high / SHEET.wide;
    const wood = this.#own((this.#tex.planks as T.Texture).clone());
    wood.wrapS = T.RepeatWrapping;
    wood.wrapT = T.MirroredRepeatWrapping;
    wood.needsUpdate = true;
    const add = (g: T.BufferGeometry, look: typeof WOOD, at: readonly Spot[]) =>
      this.#solids.add(b, g, { ...look, map: wood }, at, 0.012);
    add(this.#beam(1.07, high + 0.06, 0.035, 9), DARK, [[0, 0, -0.03]]);
    add(this.#beam(0.055, 1.3, 0.05), WOOD, [[-0.38, -0.2, -0.075], [0.38, -0.2, -0.075]]); // biome-ignore format: two legs
    add(this.#beam(1.14, 0.05, 0.075), WOOD, [[0, -high / 2 - 0.035, 0]]);
    this.#pile = this.#paper(1, high, 2);
    this.#pile.position.z = -0.006;
    this.#solids.add(
      b,
      new T.SphereGeometry(0.0115, 12, 8),
      STEEL,
      [-1, 1].flatMap((x): Spot[] => [[x * 0.462, high / 2 - 0.037, 0.004], [x * 0.462, -0.21, 0.004]]), // biome-ignore format: two and two
      0.0035,
    );
    this.#card = this.#paper(1.02, (1.02 * CARD.high) / CARD.wide, 4);
    this.#card.visible = false;
    this.#piece = this.#paper(180 / SHEET.wide, 180 / SHEET.wide, 6);
    this.#piece.visible = false;
    b.add(this.#pile, this.#card, this.#piece);
    this.group.add(b);
  }
  #tools() {
    const add = (to: T.Object3D, g: T.BufferGeometry, look: typeof WOOD, at: Spot = [0, 0, 0]) =>
      this.#solids.add(to, g, look, [at], 0.0045);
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
    add(this.#mallet, new T.CylinderGeometry(0.05, 0.05, 0.14, 20), HANDLE);
    add(
      this.#mallet,
      new T.CylinderGeometry(0.014, 0.017, 0.26, 12).rotateZ(Math.PI / 2),
      WOOD,
      [0.16, 0, 0],
    );
    this.#mallet.visible = false;
    this.#board.add(this.#mallet);
  }

  /** Where each sheet hangs: five strings, one behind the other, with ten on each. */
  #place(i: number): { at: T.Vector3; size: number; lean: number } {
    const tall = this.#made?.tall ?? true;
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
          const tall = this.#made?.tall ?? true;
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
      m: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial> | null,
      key: string,
      draw: () => HTMLCanvasElement,
    ) => {
      if (!m || this.#keys[name] === key) return;
      this.#keys[name] = key;
      m.material.map?.dispose();
      m.material.map = texture(draw());
      m.material.needsUpdate = true;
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
      const map = this.#own(texture(hangs(sheet)));
      mat.uniforms.map = { value: map };
    }
  }

  step(dt: number, time: number, tall: boolean) {
    if (this.has(tall) && this.#made?.tall !== tall) this.#builds(tall);
    if (!this.#made) return;
    const calm = this.#calm;
    if (this.#man) this.#man.uniforms.time = { value: calm ? 0 : time };
    this.#cards(dt);
    this.#strike(dt);
    this.#fall(dt);
    this.#flies(dt, time);
    this.#shake = Math.max(0, this.#shake - dt * 5);
    this.#board.rotation.z = calm ? 0 : Math.sin(this.#shake * 14) * this.#shake * 0.006;
  }
  #cards(dt: number) {
    const m = this.#card;
    if (!m) return;
    const to = this.#sight?.card ? 1 : 0;
    const k = this.#calm ? 1 : dt / 0.45;
    this.#shown += Math.max(-k, Math.min(k, to - this.#shown));
    m.visible = this.#shown > 0.01;
    const s = ease(this.#shown);
    m.position.set(0, -0.1 - (1 - s) * 0.16, 0.06);
    m.material.opacity = s;
    m.rotation.z = -0.02;
  }
  /** Where the chisel stands now, on the board. */
  #target(i: number): { x: number; y: number; turn: number } {
    const s = this.#sight as YardSight;
    const size = SHEET.wide;
    if (s.blows?.tries)
      return {
        x: ((TRY.x - CARD.wide / 2) / CARD.wide) * 1.02,
        y: -0.1 - ((TRY.y - CARD.high / 2) / CARD.wide) * 1.02,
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
  #strike(dt: number) {
    const s = this.#sight;
    for (const [edge, g] of this.#chisels) g.visible = edge === s?.blows?.edge;
    const g = s?.blows && this.#chisels.get(s.blows.edge);
    this.#mallet.visible = !!g;
    if (!s?.blows || !g) return;
    this.#gone += dt;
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
    const last = t > many * STRIKES.each;
    const away = last ? ease((t - many * STRIKES.each) / 0.5) : 1 - ease(this.#gone / (STRIKES.begins * 0.8));
    const now = this.#target(i);
    const next = this.#target(Math.min(many - 1, i + 1));
    const go = ease((beat - 0.72) / 0.28);
    const mix = (a: number, b: number) => a + (b - a) * (i < many - 1 ? go : 0);
    let turn = next.turn - now.turn;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const lift = (i < many - 1 ? Math.sin(go * Math.PI) * 0.05 : 0) + away * 0.3;
    // It stands on the paper and leans to the right, so that one sees its edge and what it does.
    g.position.set(
      mix(now.x, next.x) + away * 0.35,
      mix(now.y, next.y) + away * 0.12,
      (s.blows.tries ? 0.07 : 0.005) + lift,
    );
    const up = new T.Vector3(0.52, 0.34, 0.78).normalize();
    g.quaternion
      .setFromUnitVectors(new T.Vector3(0, 1, 0), up)
      .multiply(
        new T.Quaternion().setFromAxisAngle(
          new T.Vector3(0, 1, 0),
          now.turn + (i < many - 1 ? turn * go : 0),
        ),
      );
    const swing =
      t < 0 || last ? 0.16 : beat < 0.42 ? 0.16 * ease(beat / 0.42) : 0.16 * (1 - ease((beat - 0.42) / 0.18));
    const back = last || t < 0 ? 0.16 : beat > 0.6 ? 0.07 * ease((beat - 0.6) / 0.4) : swing;
    const head = g.position.clone().addScaledVector(up, 0.25 + 0.07 + back + away * 0.1);
    this.#mallet.position.copy(head);
    this.#mallet.quaternion
      .setFromUnitVectors(new T.Vector3(0, 1, 0), up)
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), -0.5));
  }
  /** What was between the blows falls down, and turns over. */
  #fall(dt: number) {
    const m = this.#piece;
    const s = this.#sight;
    if (!m || !s) return;
    this.#falls += dt;
    const t = this.#falls;
    m.visible = t < 1.1 && s.sheet.spot !== null && !this.#calm;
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
    else this.#flown = this.#calm ? 1 : Math.min(1, this.#flown + dt / 3.4);
    h.sheets.visible = h.strings.visible = this.#flown > 0;
    const line = h.strings.material as T.LineBasicMaterial;
    line.opacity = ease(this.#flown * 5) * 0.9;
    const now = this.#made?.tall ? "tall" : "wide";
    const b = BOARD[now];
    // The board is carried aside while the sheets go up, so that nothing stands before them.
    const gone = ease((this.#flown - 0.12) / 0.45);
    this.#board.position.set(...b.at).lerp(new T.Vector3(...ASIDE[now]), gone);
    this.#board.position.y += Math.sin(gone * Math.PI) * 0.12;
    this.#board.rotation.y = gone * 0.42;
    if (this.#pile) this.#pile.visible = this.#flown === 0;
    if (!h.sheets.visible) return;
    const mat = h.sheets.material as T.ShaderMaterial;
    mat.uniforms.time = { value: this.#calm ? 0 : time };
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
  dispose() {
    this.#solids.dispose();
    for (const m of [this.#pile, this.#card, this.#piece]) m?.material.map?.dispose();
    for (const m of this.#hang ? [this.#hang.sheets, this.#hang.strings] : []) {
      m.geometry.dispose();
      (m.material as T.Material).dispose();
    }
    for (const d of this.#rest) d.dispose();
    this.#pictures.dispose();
  }
}
