import * as T from "three";
import { bytes, kindOf } from "../../street/load";
import { models as waiting } from "./waiting";

/** The shelves whose things have a model: their shapes, and the painting of all of them. Made by `model/things`. */
const files: Record<string, readonly [shapes: string, painting: string]> = {
  first: [
    new URL("../../../assets/words/first.bin", import.meta.url).href,
    new URL("../../../assets/words/first.avif", import.meta.url).href,
  ],
  food: [
    new URL("../../../assets/words/food.bin", import.meta.url).href,
    new URL("../../../assets/words/food.avif", import.meta.url).href,
  ],
  animals: [
    new URL("../../../assets/words/animals.bin", import.meta.url).href,
    new URL("../../../assets/words/animals.avif", import.meta.url).href,
  ],
  tenses: [
    new URL("../../../assets/words/tenses.bin", import.meta.url).href,
    new URL("../../../assets/words/tenses.avif", import.meta.url).href,
  ],
  thrice: [
    new URL("../../../assets/words/thrice.bin", import.meta.url).href,
    new URL("../../../assets/words/thrice.avif", import.meta.url).href,
  ],
  bell: [
    new URL("../../../assets/words/bell.bin", import.meta.url).href,
    new URL("../../../assets/words/bell.avif", import.meta.url).href,
  ],
  home: [
    new URL("../../../assets/words/home.bin", import.meta.url).href,
    new URL("../../../assets/words/home.avif", import.meta.url).href,
  ],
  clothes: [
    new URL("../../../assets/words/clothes.bin", import.meta.url).href,
    new URL("../../../assets/words/clothes.avif", import.meta.url).href,
  ],
  school: [
    new URL("../../../assets/words/school.bin", import.meta.url).href,
    new URL("../../../assets/words/school.avif", import.meta.url).href,
  ],
  city: [
    new URL("../../../assets/words/city.bin", import.meta.url).href,
    new URL("../../../assets/words/city.avif", import.meta.url).href,
  ],
  nature: [
    new URL("../../../assets/words/nature.bin", import.meta.url).href,
    new URL("../../../assets/words/nature.avif", import.meta.url).href,
  ],
  tools: [
    new URL("../../../assets/words/tools.bin", import.meta.url).href,
    new URL("../../../assets/words/tools.avif", import.meta.url).href,
  ],
  adventure: [
    new URL("../../../assets/words/adventure.bin", import.meta.url).href,
    new URL("../../../assets/words/adventure.avif", import.meta.url).href,
  ],
  ...waiting,
};
/** Only this many stay here at once: the one in play and the next one. */
const KEEPS = 2;

/** Numbers as they were packed: each byte of them by itself, and only what changes from one point to the next. */
function unroll(from: Uint8Array, n: number, across: number, size: 1 | 2) {
  const out = size === 2 ? new Int16Array(n * across) : new Int8Array(n * across);
  for (let k = 0; k < across; k++)
    for (let i = 0, was = 0; i < n; i++) {
      const low = from[k * size * n + i] as number;
      was += size === 2 ? low | ((from[(k * size + 1) * n + i] as number) << 8) : low;
      out[i * across + k] = was;
    }
  return out;
}
/** What `model/things/pack.py` wrote, already without its gzip. */
export function shapesOf(file: ArrayBuffer): Map<string, T.BufferGeometry> {
  const long = new DataView(file).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))) as {
    id: string;
    v: number;
    f: number;
  }[];
  let at = 4 + long;
  const take = (n: number, across: number, size: 1 | 2) => {
    const part = new Uint8Array(file, at, n * across * size);
    at += part.length;
    return unroll(part, n, across, size);
  };
  return new Map(
    head.map(({ id, v, f }) => {
      const shape = new T.BufferGeometry();
      shape.setAttribute(
        "position",
        new T.BufferAttribute(
          Float32Array.from(take(v, 3, 2), (q) => q / 8191),
          3,
        ),
      );
      shape.setAttribute("normal", new T.BufferAttribute(take(v, 3, 1), 3, true));
      shape.setAttribute("uv", new T.BufferAttribute(new Uint16Array(take(v, 2, 2).buffer), 2, true));
      shape.setIndex(new T.BufferAttribute(new Uint16Array(take(f * 3, 1, 2).buffer), 1));
      shape.computeBoundingBox();
      return [id, shape];
    }),
  );
}

/** The things of one shelf. */
export interface Shelf {
  shapes: ReadonlyMap<string, T.BufferGeometry>;
  painting: T.Texture;
}
/** Brings a shelf when somebody is about to play it, and lets go of the one that was played longest ago. */
export class Shelves {
  readonly #here = new Map<string, Promise<Shelf | null>>();
  readonly #signal: AbortSignal;
  #gone = false;

  constructor(signal: AbortSignal) {
    this.#signal = signal;
  }
  /** Nothing when it can't come now. It may be asked for again. */
  bring(id: string): Promise<Shelf | null> {
    const shelf = this.#here.get(id) ?? this.#load(id);
    // The newest wish is last.
    this.#here.delete(id);
    this.#here.set(id, shelf);
    for (const old of [...this.#here.keys()].slice(0, -KEEPS)) this.#drop(old);
    return shelf;
  }
  async #load(id: string): Promise<Shelf | null> {
    const [shapes, painting] = files[id] ?? [];
    if (!shapes || !painting) return null;
    try {
      const [s, p] = await Promise.all([shapes, painting].map((u) => bytes(u, undefined, this.#signal)));
      const image = await createImageBitmap(new Blob([p as ArrayBuffer], { type: kindOf(painting) }), {
        premultiplyAlpha: "none",
        colorSpaceConversion: "none",
      });
      const map = new T.Texture(image);
      map.flipY = false;
      map.colorSpace = T.NoColorSpace;
      map.anisotropy = 4;
      map.needsUpdate = true;
      const shelf = { shapes: shapesOf(s as ArrayBuffer), painting: map };
      if (this.#gone) this.#free(shelf);
      return shelf;
    } catch {
      this.#here.delete(id);
      return null;
    }
  }
  #free({ shapes, painting }: Shelf) {
    for (const shape of shapes.values()) shape.dispose();
    painting.dispose();
    (painting.image as ImageBitmap).close();
  }
  /** Lets go of one of them. */
  drop(id: string) {
    this.#drop(id);
  }
  #drop(id: string) {
    void this.#here.get(id)?.then((shelf) => shelf && this.#free(shelf));
    this.#here.delete(id);
  }
  /** Lets go of all of them. Each comes again when it is asked for. */
  rest() {
    for (const id of [...this.#here.keys()]) this.#drop(id);
  }
  dispose() {
    this.#gone = true;
    this.rest();
  }
}
