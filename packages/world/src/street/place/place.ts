import {
  type ColorSpace,
  type Group,
  type Material,
  type Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  type Vector3,
  type WebGLRenderer,
} from "three";
import type { Files } from "../../ahead";
import { bytes, kindOf } from "../load";
import type { Quality } from "../quality";

/**
 * What stands around the game: the houses, the ground and the sky. The engine puts its circles, its triangles and the
 * explorer into it, and doesn't know how it is made. There are two kinds: baked.ts and painted.ts.
 */
export interface Place {
  /** What it is made of, so that it can be brought ahead (../../ahead.ts). */
  readonly files: Files;
  /** How many bytes come before it can be shown, about. */
  readonly size: number;
  readonly group: Object3D;
  /** The colour far away, and how far one can see. */
  readonly air: { color: string; far: number };
  /** What the things that the game puts here are covered with, if they are painted like the place. */
  readonly cover?: Material;
  load(count: (bytes: number) => void): Promise<void>;
  /** Brings and puts on what a level needs, and lets go of the rest. */
  dress(quality: Quality): Promise<void>;
  /** Before the first picture, with what stands here. */
  open(gl: WebGLRenderer, standing: readonly Group[]): void;
  /** The camera moved. */
  follow(eye: Vector3): void;
  step(dt: number, calm: boolean): void;
  dispose(): void;
}

/** The pictures of a place or a gate. Each one is fetched once, and is on the graphics chip only as long as it is needed. */
/** Where a picture lies on a sheet: x, y, width and height. */
export type Box = readonly [number, number, number, number];
export class Pictures {
  #all = new Map<string, Promise<Texture>>();
  #signal: AbortSignal;
  constructor(signal: AbortSignal) {
    this.#signal = signal;
  }
  get(
    url: string,
    max: number,
    count?: (n: number) => void,
    space: ColorSpace = SRGBColorSpace,
  ): Promise<Texture> {
    const key = `${url} ${max}`;
    const old = this.#all.get(key);
    if (old) return old;
    const made = (async () => {
      const blob = new Blob([await bytes(url, count, this.#signal)], { type: kindOf(url) });
      let image = await createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "none" });
      const big = Math.max(image.width, image.height);
      if (big > max) {
        const k = max / big;
        const less = await createImageBitmap(image, {
          resizeWidth: Math.round(image.width * k),
          resizeHeight: Math.round(image.height * k),
          resizeQuality: "medium",
        });
        image.close();
        image = less;
      }
      const t = new Texture(image);
      t.flipY = false;
      t.colorSpace = space;
      t.anisotropy = 4;
      t.needsUpdate = true;
      // The picture is on the graphics chip after this, and doesn't need a second place in memory.
      t.onUpdate = () => image.close();
      return t;
    })();
    made.catch(() => this.#all.delete(key));
    this.#all.set(key, made);
    return made;
  }
  /** Pictures that lie on one sheet, each as its own, so that it can run over its own edge. */
  async cut(url: string, boxes: readonly Box[], count?: (n: number) => void): Promise<Texture[]> {
    if (!boxes.length) return [];
    const blob = new Blob([await bytes(url, count, this.#signal)], { type: kindOf(url) });
    return Promise.all(
      boxes.map(async (box, i) => {
        const image = await createImageBitmap(blob, ...box, {
          imageOrientation: "flipY",
          premultiplyAlpha: "none",
        });
        const t = new Texture(image);
        t.flipY = false;
        t.wrapS = t.wrapT = RepeatWrapping;
        t.anisotropy = 8;
        t.needsUpdate = true;
        t.onUpdate = () => image.close();
        this.#all.set(`${url} ${i} ${box}`, Promise.resolve(t));
        return t;
      }),
    );
  }
  /** Lets go of every picture that isn't one of these. */
  keep(want: readonly (readonly [url: string, max: number])[]) {
    const keep = new Set(want.map(([url, max]) => `${url} ${max}`));
    for (const [key, t] of this.#all)
      if (!keep.has(key)) {
        this.#all.delete(key);
        t.then((old) => old.dispose()).catch(() => {});
      }
  }
  dispose() {
    this.keep([]);
  }
}
