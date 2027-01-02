import * as T from "three";
import type { Pack } from "./pack";
import places from "./places.json" with { type: "json" };

/** Where something can be written in the street, and how: by the painting that has it, in its own dots. */
interface Place {
  id: string;
  /** What model/unwritten.py took away. */
  wipe: number[];
  /** The middle of the writing. Without it nothing is written there again. */
  at?: number[];
  size?: number;
  colour?: string;
  edge?: [colour: string, wide: number];
  /** How far a shadow falls, for letters that stand out. */
  cast?: number;
  weight?: number;
  turn?: number;
  max?: number;
}
export type PlaceId = string;
/** The paintings that have writing on them, and how many dots they have. */
const sheets = { words: [1600, 1200], print: [1500, 1125], ladder: [1240, 724] } as const;
type Sheet = keyof typeof sheets;
/** The letters of a sign, a page and a stone. The app has this font already. */
const FONT = '"Rubik Variable", "Rubik", sans-serif';
/** How many metres wide the edge is where the writing comes up, and how fast that runs down the street. */
const EDGE = 5;
const FAST = 17;
/** The end of the street is so far from its beginning. */
const ALL = 75;

function draw(sheet: Sheet, pack: Pack) {
  const [width, height] = sheets[sheet];
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  for (const p of places[sheet] as unknown as Place[]) {
    const text = pack.street[p.id];
    const [x, y] = p.at ?? [];
    if (!text || x === undefined || y === undefined) continue;
    c.save();
    c.translate(x, y);
    c.rotate(p.turn ?? 0);
    c.font = `${p.weight ?? 700} ${p.size}px ${FONT}`;
    const wide = c.measureText(text).width;
    if (p.max && wide > p.max) c.scale(p.max / wide, p.max / wide);
    if (p.cast) {
      c.fillStyle = "rgba(40,46,54,.85)";
      c.fillText(text, p.cast, p.cast);
    }
    if (p.edge) {
      [c.strokeStyle, c.lineWidth] = p.edge;
      c.strokeText(text, 0, 0);
    }
    c.fillStyle = p.colour ?? "#33363c";
    c.fillText(text, 0, 0);
    c.restore();
  }
  return canvas;
}
/** The writing of the street. Before a language is chosen there is none, and then it runs from the line down the street. */
export class Written {
  readonly #ink = {} as Record<Sheet, { value: T.Texture }>;
  /** From where it runs, x and z, and how far it has come. */
  readonly #wave = { value: new T.Vector3(0, 0, 0) };
  /** How much of the writing on the ground is there. It goes while other letters stand on it. */
  readonly #ground = { value: 1 };
  quiet = false;
  /** How much of the writing on signs and pages is there. It goes while one reads a sentence before them. */
  readonly #signs = { value: 1 };
  hushed = false;
  /** How much of the big letter stones is there. Where something else lies on the ground they aren't a part of it. */
  readonly #stones = { value: 1 };
  bare = false;
  #runs = false;

  constructor(
    houses: ReadonlyMap<string, T.Mesh<T.BufferGeometry, T.ShaderMaterial>[]>,
    ground: T.Mesh<T.BufferGeometry, T.ShaderMaterial>,
  ) {
    const none = new T.DataTexture(new Uint8Array(4), 1, 1);
    none.needsUpdate = true;
    for (const sheet of Object.keys(sheets) as Sheet[]) this.#ink[sheet] = { value: none };
    // How much of the writing is there, at a point of the street.
    const head = `uniform sampler2D ink;uniform vec3 wave;uniform float written;float there(vec3 p){return 1.-smoothstep(wave.z-${EDGE}.,wave.z,distance(p.xz,wave.xy));}`;
    for (const sheet of ["words", "print"] as const)
      for (const m of new Set(houses.get(sheet)?.map((o) => o.material))) {
        Object.assign(m.uniforms, { ink: this.#ink[sheet], wave: this.#wave, written: this.#signs });
        m.fragmentShader = m.fragmentShader
          .replace("void main(){", `${head}void main(){`)
          .replace(
            "vec4 t=texture2D(map,vU);",
            "vec4 t=texture2D(map,vU),i=texture2D(ink,vU);i*=there(vP)*written;t.rgb=t.rgb*(1.-i.a)+i.rgb;",
          );
      }
    const { material: m } = ground;
    Object.assign(m.uniforms, {
      ink: this.#ink.ladder,
      wave: this.#wave,
      written: this.#ground,
      stones: this.#stones,
    });
    m.fragmentShader = m.fragmentShader
      .replace("void main(){", `${head}uniform float stones;void main(){`)
      .replace(
        /c=textureGrad\(table,([^;]*)\)\.rgb;on=1\.;/,
        (_, at) =>
          `vec3 o=textureGrad(table,${at}).rgb;vec4 i=textureGrad(ink,${at})*there(vP)*written;c=mix(c,o*(1.-i.a)+i.rgb,stones);on=stones;`,
      );
  }
  /** Writes the street in a language. `from`: it runs from there. Without it all of it is there at once. */
  async write(pack: Pack, from?: [x: number, z: number]) {
    // The letters of a font that hasn't come yet would be those of another one.
    await Promise.all([700, 800].map((w) => document.fonts?.load(`${w} 40px "Rubik Variable"`, "Aa"))).catch(
      () => {},
    );
    for (const sheet of Object.keys(sheets) as Sheet[]) {
      const t = new T.CanvasTexture(draw(sheet, pack));
      t.colorSpace = T.NoColorSpace;
      t.anisotropy = 8;
      // Or the edge of each letter would be dark.
      t.premultiplyAlpha = true;
      this.#ink[sheet].value.dispose();
      this.#ink[sheet].value = t;
    }
    if (from) this.#wave.value.set(...from, 0.01);
    else this.#wave.value.set(0, 0, 999);
    this.#runs = !!from;
  }
  step(dt: number) {
    const k = 1 - Math.exp(-dt * 7);
    this.#ground.value += ((this.quiet ? 0 : 1) - this.#ground.value) * k;
    this.#signs.value += ((this.hushed ? 0 : 1) - this.#signs.value) * k;
    this.#stones.value += ((this.bare ? 0 : 1) - this.#stones.value) * k;
    if (!this.#runs) return;
    this.#wave.value.z += dt * FAST;
    if (this.#wave.value.z < ALL) return;
    this.#runs = false;
    this.#wave.value.z = 999;
  }
  dispose() {
    for (const { value } of Object.values(this.#ink)) value.dispose();
  }
}
