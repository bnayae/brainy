import * as T from "three";
import { Pictures } from "../../street/place/place";

const url = new URL("../../../assets/town/globe/map.avif", import.meta.url).href;

interface Held {
  pictures: Pictures;
  off: AbortController;
  map: Promise<T.Texture>;
  /** So many show it now. */
  by: number;
}
const all = new WeakMap<T.Object3D, Held>();

/**
 * The painted map of the earth. It is the largest picture of its street, and the globe, the maps and the earth itself all
 * show it, so it is there once for each `scene`. Whoever asked for it says when they are done, and it goes with the last
 * of them.
 */
export async function earthMap(scene: T.Object3D): Promise<{ map: T.Texture; dispose(): void }> {
  let held = all.get(scene);
  if (!held) {
    const off = new AbortController();
    const pictures = new Pictures(off.signal);
    const map = pictures.get(url, 4096, undefined, T.NoColorSpace).then((t) => {
      t.wrapS = T.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    });
    held = { pictures, off, map, by: 0 };
    all.set(scene, held);
  }
  const mine = held;
  mine.by++;
  let done = false;
  const dispose = () => {
    if (done) return;
    done = true;
    if (--mine.by) return;
    if (all.get(scene) === mine) all.delete(scene);
    mine.off.abort();
    mine.pictures.dispose();
  };
  try {
    return { map: await mine.map, dispose };
  } catch (e) {
    // It didn't come, so whoever asks next tries once more.
    if (all.get(scene) === mine) all.delete(scene);
    dispose();
    throw e;
  }
}
