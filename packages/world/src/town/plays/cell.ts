import * as T from "three";
import { RoundGlass } from "./glass";
import { formula, SIDEWAYS, soft, strip } from "./jelly";
import { fading, type LabSpot, PER, STRIP, see } from "./lab";
import { sign } from "./paint";
import { chromosomeAt, DEPTHS, type Depth, paintDepth } from "./scenes";
import { drawn, flat } from "./things";

const SIDE = 768;
/** The four letters stand over the circles that one reads them from. */
const FOUR = { wide: 5.9, each: 1.2 };
const fourX = (i: number) => (i - 1.5) * FOUR.each;

/** What is told of a letter: its name, and what it is made of. */
export interface Told {
  name: string;
  formula: string;
}
export interface CellSeen {
  on: boolean;
  /** How much of what stands before the glass is seen. */
  strip: number;
  depth: Depth;
  /** The chromosome that is meant, or null. */
  meant: number | null;
  /** What is written on the glass, or null. */
  told: Told | null;
  /** The picture is lower than it is wide, and needs larger letters. */
  low: boolean;
}

/** On the round glass one goes from cells into the nucleus, to the chromosomes, and on until one sees the letters. */
export class Cell {
  readonly group = new T.Group();
  readonly #calm: boolean;
  #chosen: readonly number[] = [];
  readonly #glass: RoundGlass;
  readonly #words: T.Mesh;
  readonly #strip: T.Mesh;
  readonly #said: T.CanvasTexture;
  readonly #four: T.Texture;
  /** Each is painted when one comes near to it, and not before. */
  readonly #seen = new Map<Depth, T.Texture>();
  #depth: Depth = "cell";
  #much = 0;
  #letters = 0;
  #large = 1;
  #told: Told | null = null;
  #last: [x: number, y: number] = [0, 0];

  constructor(at: LabSpot, calm: boolean) {
    this.#calm = calm;
    const k = at.large;
    this.#glass = new RoundGlass(at, calm);
    const plane = (wide: number, high: number, map: T.Texture, order: number) => {
      const mesh = new T.Mesh(flat(wide, high), fading(map));
      mesh.renderOrder = order;
      return mesh;
    };
    this.#said = drawn(3.4 * PER, 0.95 * PER, () => {});
    this.#words = plane(3.4, 0.95, this.#said, 10);
    this.#words.position.set(0, 3.88, 0.325 * k + 0.05);
    this.#four = drawn(FOUR.wide * PER, STRIP.high * PER, (c, w, h) =>
      strip(c, w, h, "ATGC", { many: 4, where: fourX }),
    );
    this.#strip = plane(FOUR.wide, STRIP.high, this.#four, 9);
    this.#strip.position.set(0, STRIP.y, STRIP.near);
    this.group.add(this.#glass.mesh, this.#words, this.#strip);
    this.group.position.set(at.x, 0, at.z);
    this.group.rotation.y = at.turn;
    this.group.visible = false;
  }
  get covers() {
    return this.#much > 0.98;
  }
  /** One is on the way in, and sees nothing clearly. */
  get goes() {
    return this.#glass.goes;
  }
  /** Other chromosomes are marked this time, so the picture with them is painted anew when one comes to it. */
  choose(numbers: readonly number[]) {
    if (`${numbers}` === `${this.#chosen}`) return;
    this.#chosen = numbers;
    this.#seen.get("pairs")?.dispose();
    this.#seen.delete("pairs");
  }
  #picture(depth: Depth): T.Texture {
    const old = this.#seen.get(depth);
    if (old) return old;
    const map = drawn(SIDE, SIDE, (c) => paintDepth(c, SIDE, depth, this.#chosen));
    map.generateMipmaps = false;
    map.minFilter = T.LinearFilter;
    this.#seen.set(depth, map);
    return map;
  }
  step(dt: number, { on, strip: before, depth, meant, told, low }: CellSeen) {
    const go = (k: number) => (this.#calm ? 1 : 1 - Math.exp(-dt * k));
    this.#much += ((on ? 1 : 0) - this.#much) * go(7);
    this.group.visible = this.#much > 0.01;
    if (!this.group.visible) return;
    this.#large = low ? SIDEWAYS : 1;
    this.#strip.scale.setScalar(this.#large);
    this.#strip.position.y = STRIP.y - (this.#large - 1) * 0.3;
    this.#words.scale.setScalar(low ? 1.5 : 1);
    this.#words.position.y = low ? 4.02 : 3.88;
    if (depth !== this.#depth || this.#glass.empty) {
      const deeper = DEPTHS.indexOf(depth) > DEPTHS.indexOf(this.#depth);
      // Into the nucleus, into the chromosome that was chosen, and then to where the coil lies open.
      const into = { cell: [0, 0], pairs: [0, 0], opened: this.#last, letters: [0.1, -0.5] } as const;
      this.#glass.show(this.#picture(depth), into[depth], !deeper);
      this.#depth = depth;
    }
    const at = meant ? chromosomeAt(meant) : null;
    if (at) this.#last = [at[0], -at[1]];
    this.#glass.mark(at && depth === "pairs" ? [at[0], -at[1] - 0.05] : null, dt);
    this.#glass.step(dt, this.#much);
    if (told && told.name !== this.#told?.name) this.#write(told);
    this.#told = told;
    const near = depth === "letters" && this.#glass.way > 0.6;
    this.#letters += ((near ? 1 : 0) - this.#letters) * go(6);
    see(this.#strip, this.#letters * before * this.#much);
    see(this.#words, told ? this.#letters * this.#much : 0);
  }
  #write({ name, formula: made }: Told) {
    const canvas = this.#said.image as HTMLCanvasElement;
    const c = canvas.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.textAlign = "center";
    c.textBaseline = "middle";
    soft(c, name, canvas.width / 2, 52, 72, sign.text);
    formula(c, made, canvas.width / 2, 130, 72);
    c.restore();
    this.#said.needsUpdate = true;
  }
  /** How far to the right a letter stands. */
  xOf(i: number) {
    return fourX(i) * this.#large;
  }
  dispose() {
    this.#glass.dispose();
    for (const map of [...this.#seen.values(), this.#said, this.#four]) map.dispose();
    this.group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.dispose();
      o.material.dispose();
    });
  }
}
