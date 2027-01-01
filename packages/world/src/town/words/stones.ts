import type * as T from "three";
import { BoxGeometry, PlaneGeometry } from "three";
import type { Kit } from "./kit";

const FONT = '"Rubik Variable", "Rubik", sans-serif';
/** How wide a stone is, how far the next one is, and how high it stands. */
const WIDE = 1.3;
const NEXT = 1.38;
const HIGH = 0.3;
const DOTS = 192;
/** Where an empty stone is on the painting of the letter stones, in its own dots: a pale one, and the orange one. */
const TILES = { pale: [667, 24], orange: [239, 195] } as const;
const TILE = 163;

type Sheet = CanvasImageSource & { height: number };
type Tiles = Record<keyof typeof TILES, HTMLCanvasElement>;
/** The empty stones, cut out at once: the painting itself is let go of as soon as the graphics chip has it. */
function cut(sheet: Sheet): Tiles {
  const one = ([x, y]: readonly [number, number]) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: DOTS, height: DOTS });
    const c = canvas.getContext("2d") as CanvasRenderingContext2D;
    // The paintings of the street are held upside down.
    c.translate(0, DOTS);
    c.scale(1, -1);
    c.drawImage(sheet, x, sheet.height - y - TILE, TILE, TILE, 0, 0, DOTS, DOTS);
    return canvas;
  };
  return { pale: one(TILES.pale), orange: one(TILES.orange) };
}

interface Face {
  letter: string;
  /** The one that changes. */
  orange: boolean;
}
/** One letter stone. To change its letter it goes into the ground, and comes up with the other one. */
class Stone {
  readonly top: T.Mesh;
  readonly side: T.Mesh;
  readonly #c: CanvasRenderingContext2D;
  readonly #map: T.Texture;
  readonly #tiles: Tiles;
  #has = "";
  wants: Face | null = null;
  #up = 0;

  constructor(kit: Kit, tiles: Tiles, z: number) {
    const canvas = Object.assign(document.createElement("canvas"), { width: DOTS, height: DOTS });
    this.#c = canvas.getContext("2d") as CanvasRenderingContext2D;
    this.#tiles = tiles;
    const m = kit.painted(canvas);
    this.#map = m.uniforms.map?.value as T.Texture;
    this.top = kit.mesh(new PlaneGeometry(WIDE, WIDE).rotateX(-Math.PI / 2), m);
    this.side = kit.mesh(new BoxGeometry(WIDE, 0.5, WIDE).translate(0, -0.255, 0), kit.flat("#8d7f63"));
    this.top.position.z = this.side.position.z = z;
    this.top.visible = this.side.visible = false;
  }
  put(x: number) {
    this.top.position.x = this.side.position.x = x;
  }
  #draw({ letter, orange }: Face) {
    const c = this.#c;
    c.drawImage(this.#tiles[orange ? "orange" : "pale"], 0, 0);
    c.font = `800 128px ${FONT}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#33363c";
    c.fillText(letter, DOTS / 2, DOTS * 0.54);
    this.#map.needsUpdate = true;
  }
  step(dt: number, calm: boolean) {
    const key = this.wants ? `${this.wants.letter}${this.wants.orange}` : "";
    const stays = key === this.#has && !!key;
    const by = calm ? 1 : dt / 0.32;
    this.#up = Math.min(1, Math.max(0, this.#up + (stays ? by : -by)));
    if (!stays && this.#up === 0) {
      this.#has = key;
      if (this.wants) this.#draw(this.wants);
    }
    const k = this.#up * this.#up * (3 - 2 * this.#up);
    this.top.position.y = this.side.position.y = -0.03 + k * (HIGH + 0.03);
    this.top.visible = this.side.visible = this.#up > 0;
  }
}
/** A word in big stones that come up out of the ground. */
export class Stones {
  readonly #all: Stone[];
  readonly parts: T.Mesh[];

  constructor(kit: Kit, sheet: Sheet, z: number) {
    const tiles = cut(sheet);
    this.#all = Array.from({ length: 4 }, () => new Stone(kit, tiles, z));
    this.parts = this.#all.flatMap((s) => [s.side, s.top]);
  }
  /** `at`: the one that changes. `many`: for how many letters there is room, so that a new one finds its place. */
  write(word: string, at = -1, many = word.length) {
    this.#all.forEach((s, i) => {
      s.wants = i < many ? { letter: (word[i] ?? "").toUpperCase(), orange: i === at } : null;
      if (i < many) s.put((i - (many - 1) / 2) * NEXT);
    });
  }
  clear() {
    for (const s of this.#all) s.wants = null;
  }
  step(dt: number, calm: boolean) {
    for (const s of this.#all) s.step(dt, calm);
  }
}
