import * as T from "three";
import type { Word, Words } from "../physics/words";
import { MIDDLE, place, R } from "../town/globe/ball";
import type { Sight, Under } from "./globe";
import { around, type Box, beside, type Dot, type Label, layout } from "./labels";
import { along, type measured } from "./lines";

type Line = ReturnType<typeof measured>;
/** How big the letters are, in pixels of the page: a name, and a length. */
const NAME = 14;
const LENGTH = 16;
/** Pixels: how big a pin is, and the house. */
export const PIN = 13;
export const HOUSE = 20;
/** The same for a drawing of the weather, and where on its way it lies, from 0 to 1. */
export const MARK = 30;
export const ON = 0.36;
/** How much nearer than its point a word is drawn, in metres (../physics/words.ts), and how much bigger that makes it. */
const NEARER = 0.7;
const BIGGER = 1.06;
/** What one sees only from the side isn't written on. */
const SEEN = 0.12;
/** How far apart the points are at which one looks where a way goes, in radians. */
const STEP = 0.025;
/** How far under the middle of a circle its name is, in metres of the circle and in pixels. */
const UNDER = [0.2, 19] as const;

interface Laid {
  word: Omit<Word, "at">;
  /** The point of the globe that it belongs to, and how far from there its middle is, in pixels to the right and down. */
  by: T.Vector3;
  off: Dot;
}
/** The page as somebody sees it: where a point of the street is on it, and the other way round. */
export class Looks {
  readonly #eye: T.PerspectiveCamera;
  readonly #wide: number;
  readonly #high: number;
  readonly #tan: number;
  constructor(eye: T.PerspectiveCamera, [wide, high]: readonly [number, number, ...number[]]) {
    this.#eye = eye;
    this.#wide = wide;
    this.#high = high;
    this.#tan = Math.tan((eye.fov * Math.PI) / 360);
  }
  /** Pixels for each metre that is so deep in the picture. */
  each(deep: number): number {
    return this.#high / (2 * deep * this.#tan);
  }
  page(at: T.Vector3): [x: number, y: number, deep: number] {
    const v = at.clone().applyMatrix4(this.#eye.matrixWorldInverse);
    const k = this.each(-v.z);
    return [this.#wide / 2 + v.x * k, this.#high / 2 - v.y * k, -v.z];
  }
  /** Where a word has to be to be seen at this point of the page. */
  street([x, y]: Dot, deep: number): T.Vector3 {
    const k = this.each(deep - NEARER);
    const v = new T.Vector3((x - this.#wide / 2) / k, (this.#high / 2 - y) / k, -deep);
    return v.applyMatrix4(this.#eye.matrixWorld);
  }
}

/** The names and the lengths on the globe. Each has its place, and keeps it until something else is shown there. */
export class Names {
  readonly #words: Words;
  #laid: Laid[] = [];
  constructor(words: Words) {
    this.#words = words;
  }
  #box(word: Omit<Word, "at">): [wide: number, high: number] {
    const size = (word.size ?? NAME) * BIGGER;
    return [this.#words.wide(word) * size, size * 1.2];
  }
  #under(
    under: readonly Under[],
    looks: Looks,
    upright: boolean,
  ): { word: Omit<Word, "at">; at: Dot; deep: number }[] {
    return under.map(({ text, lit, tall, wide, down: [metres, pixels] = UNDER }) => {
      const [x, z] = upright ? tall : wide;
      const [a, b, deep] = looks.page(new T.Vector3(x, 0.05, z));
      const down = metres * looks.each(deep) + pixels;
      return { word: { key: "under", text, size: LENGTH, gold: lit }, at: [a, b + down], deep };
    });
  }
  /** Finds a place for each, and gives them. `turn` is how the globe stands then, and `shut` where the page has something else. */
  lay(
    sight: Sight,
    lines: ReadonlyMap<object, Line>,
    turn: T.Quaternion,
    eye: T.PerspectiveCamera,
    page: readonly [number, number, number],
    shut: readonly Box[],
  ): Box[] {
    const looks = new Looks(eye, page);
    const on = (v: T.Vector3) => {
      const out = v.clone().applyQuaternion(turn);
      const at = out
        .clone()
        .multiplyScalar(R * 1.01)
        .add(MIDDLE);
      const [x, y] = looks.page(at);
      return { dot: [x, y] as Dot, seen: out.dot(eye.position.clone().sub(at).normalize()) };
    };
    const seen = (line: Line): Dot[] => {
      const many = Math.max(2, Math.ceil(line.long / STEP));
      const out: Dot[] = [];
      for (let i = 0; i <= many; i++) {
        const p = on(along(line, i / many));
        if (p.seen > SEEN) out.push(p.dot);
      }
      return out;
    };
    const ways = sight.ways.map((w) => ({ w, line: lines.get(w) as Line }));
    const drawn = ways.map(({ line }) => seen(line));
    const pins = sight.pins.map((p) => ({ p, by: place(p.at) })).filter(({ by }) => on(by).seen > SEEN);
    const wait: { label: Label; laid: Omit<Laid, "off">; from: Dot }[] = [];
    for (const [i, { w, line }] of ways.entries()) {
      const dots = drawn[i] ?? [];
      const mid = dots[Math.floor(dots.length / 2)];
      if (!w.says || !mid) continue;
      const word = { key: `way ${w.by} ${w.from}`, text: w.says, size: LENGTH, gold: !!w.lit };
      const [wide, high] = this.#box(word);
      const by = along(line, 0.5);
      const label = { id: word.key, wide, high, spots: beside(dots, wide, high) };
      wait.push({ label, laid: { word, by }, from: on(by).dot });
    }
    // The one that is meant chooses first, then the names, and then what else is written at the ways.
    wait.sort((a, b) => Number(!!b.laid.word.gold) - Number(!!a.laid.word.gold));
    const meant = wait.filter((x) => x.laid.word.gold).length;
    const named = pins.flatMap(({ p, by }) => {
      if (!p.name) return [];
      const word = { key: `pin ${p.at}`, text: p.name, size: NAME };
      const [wide, high] = this.#box(word);
      const { dot } = on(by);
      return [
        {
          label: { id: word.key, wide, high, spots: around(dot, wide, high), of: dot },
          laid: { word, by },
          from: dot,
        },
      ];
    });
    wait.splice(meant, 0, ...named);
    const [x, y, deep] = looks.page(MIDDLE);
    const places = layout(
      wait.map(({ label }) => label),
      {
        wide: page[0],
        high: page[1],
        shut: [
          ...shut,
          ...pins.map(({ p, by }) => {
            const [a, b] = on(by).dot;
            const big = p.home ? HOUSE : PIN;
            return { x: a, y: p.home ? b - 12 : b, wide: big - 4, high: big - 4 };
          }),
          ...ways.flatMap(({ w, line }) => {
            const { dot, seen } = on(along(line, ON));
            return w.mark && seen > 0 ? [{ x: dot[0], y: dot[1], wide: MARK - 4, high: MARK - 4 }] : [];
          }),
          ...this.#under(sight.under ?? [], looks, page[1] > page[0]).map(({ word, at }) => {
            const [wide, high] = this.#box(word);
            return { x: at[0], y: at[1], wide, high };
          }),
        ],
        disc: { x, y, r: R * looks.each(Math.sqrt(deep * deep - R * R)) },
        lines: drawn.flat(),
      },
    );
    this.#laid = wait.flatMap(({ label, laid, from }) => {
      const b = places.get(label.id);
      return b ? [{ ...laid, off: [b.x - from[0], b.y - from[1]] as Dot }] : [];
    });
    return [...places.values()];
  }
  /** Draws them. `globe`: how it stands now. `show`: from 0 to 1, without what is under the circles. */
  step(
    globe: T.Object3D,
    under: readonly Under[],
    eye: T.PerspectiveCamera,
    page: readonly [number, number, number],
    show: number,
  ) {
    const looks = new Looks(eye, page);
    const words: Word[] = this.#under(under, looks, page[1] > page[0]).map(({ word, at, deep }) => ({
      ...word,
      at: looks.street(at, deep),
    }));
    for (const { word, by, off } of this.#laid) {
      const [x, y, deep] = looks.page(globe.localToWorld(by.clone().multiplyScalar(R * 1.01)));
      words.push({ ...word, show, at: looks.street([x + off[0], y + off[1]], deep) });
    }
    this.#words.step(words, eye, page[1]);
  }
}
