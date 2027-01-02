import { offers as offersOfBarrels } from "../fractions/barrels";
import { answer as boardsIn } from "../fractions/boards";
import { further } from "../fractions/boats";
import { type Fraction, fraction, inParts, simplest } from "../fractions/fraction";
import type {
  BarrelsTask,
  BoardsTask,
  BoatsTask,
  BridgeTask,
  ButterflyTask,
  FountainTask,
  FractionsTask,
  MosaicTask,
  PiesTask,
  TowersTask,
  WallTask,
} from "../fractions/item";
import { called, offersOf, range } from "./kit";

/** The sizes of parts that have a name and a colour of their own in the street. */
const SIZES = [2, 3, 4, 5, 6, 8, 9, 10, 12];
const upTo = (most: number) => SIZES.filter((of) => of <= most);
const say = ({ n, of }: Fraction) => `${n}/${of}`;
/** All the parts of a whole that is cut into so many, without the whole. */
const partsOf = (of: number) => range(1, of - 1).map((n) => fraction(n, of));
const plain = (f: Fraction) => simplest(f).of === f.of;
const shared = (a: number, b: number): number => (b ? shared(b, a % b) : a);
const least = (...all: readonly number[]) => all.reduce((a, b) => (a * b) / shared(a, b), 1);

/** Eighths, then halves and quarters that are as many eighths, and then what stays dry. Some of it is wet before. */
function fountains(): FountainTask[] {
  const all: FountainTask[] = [];
  for (const of of [2, 4, 8])
    for (const ask of partsOf(of))
      for (const dry of [false, true]) {
        const part = (ask.n * 8) / of;
        const to = dry ? 8 - part : part;
        // There is something to do, and not only one part.
        for (const wet of range(0, 7))
          if (Math.abs(wet - to) > 1)
            all.push({
              id: called(dry ? "dry" : "wet", [ask.n, of, wet], to),
              level: dry ? 2 : of === 8 ? 0 : 1,
              at: "fountain",
              ask,
              dry,
              wet,
            });
      }
  return all;
}

/** Bricks that break, first one and then several. Then bricks that are glued, and in the end they are only counted. */
function walls(random: () => number): WallTask[] {
  const all: WallTask[] = [];
  const add = (
    level: number,
    does: WallTask["does"],
    from: Fraction,
    to: number,
    right: number,
    offers: ReturnType<typeof offersOf>,
  ) => {
    const id = called(does, [from.n, from.of, to], right);
    if (offers) all.push({ id, level, at: "wall", does, from, to, offers });
  };
  for (const of of upTo(6))
    for (const to of upTo(12).filter((to) => to > of && to % of === 0))
      for (const from of partsOf(of)) {
        const by = to / of;
        const near = [by + 1, by - 1, by + 2, 2, 3, 4];
        const breaks = offersOf(by, near, random, (n) => n > 1 && of * n <= 24);
        add(from.n > 1 ? 1 : 0, "break", from, to, by, breaks);
        if (to < 8) continue;
        // Only one of the two numbers was changed, or as much was added to both.
        const wrong = [from.n + to - of, from.n, of, to - from.n * by, from.n * by + 1];
        const counts = offersOf(from.n * by, wrong, random, (n) => n > 0 && n <= to);
        add(3, "count", from, to, from.n * by, counts);
      }
  for (const of of upTo(12))
    for (const to of range(2, of - 1).filter((to) => of % to === 0))
      for (const from of partsOf(of)) {
        const by = of / to;
        const others = range(2, of).filter((n) => of % n === 0);
        if (from.n % by === 0)
          add(
            2,
            "glue",
            from,
            to,
            by,
            offersOf(by, others, random, () => true),
          );
      }
  return all;
}

/**
 * Two boats, and what shows best which one is ahead. No easier way fits them too, so that what is asked is what is learned.
 * The answer isn't in the name: there are only three, and whoever knows that two of them were there would know the third.
 */
function races(): BoatsTask[] {
  const all: BoatsTask[] = [];
  const add = (level: number, kind: string, by: BoatsTask["by"], a: Fraction, b: Fraction) =>
    void all.push({ id: called(kind, [level, a.n, a.of, b.n, b.of]), level, at: "boats", two: [a, b], by });
  const every = upTo(12).flatMap(partsOf);
  const twice = ({ n, of }: Fraction) => Math.sign(2 * n - of);
  for (const a of every)
    for (const b of every) {
      const most = Math.max(a.of, b.of);
      if (a.of === b.of) {
        if (a.n !== b.n && a.of > 3 && most <= 8) add(0, "count", "count", a, b);
        continue;
      }
      if (a.n === b.n) {
        if (most <= 8 && a.n < 4) add(a.n < 3 ? 0 : 1, "size", "size", a, b);
        continue;
      }
      const common = least(a.of, b.of);
      const side = further({ two: [a, b] } as BoatsTask);
      const half = twice(a) * twice(b) < 0 || !twice(a) !== !twice(b);
      if (!side) {
        // One of them is the other one in smaller parts.
        if (common === most && (plain(a) || plain(b)))
          add(most <= 6 ? 1 : most <= 10 ? 2 : 3, "same", "same", a, b);
      } else if (half) {
        if (most <= 10 && plain(a) && plain(b)) add(most <= 8 ? 1 : 2, "half", "half", a, b);
      } else if (a.of - a.n === b.of - b.n) {
        if (most <= 10 && a.of - a.n < 4) add(2, "rest", "rest", a, b);
      } else if (common <= 24 && plain(a) && plain(b)) add(3, side > 0 ? "first" : "second", "same", a, b);
    }
  return all;
}

/** Parts of one size together, then away, then up to a whole barrel, then over it, and then three at once. */
function pours(): BarrelsTask[] {
  const all: BarrelsTask[] = [];
  const add = (level: number, does: BarrelsTask["does"], a: number, b: number, of: number, c?: number) => {
    const n = does === "take" ? a - b : does === "fill" ? of - a : a + b + (c ?? 0);
    const id = called(c ? "three" : does, [a, b, ...(c ? [c] : []), of], n);
    const task: BarrelsTask = { id, level, at: "barrels", does, a, b, of, ...(c && { c }) };
    // What is offered are three amounts that differ, and not one amount that is written in two ways.
    const amounts = offersOfBarrels(task).filter((f) => f.n > 0);
    if (new Set(amounts.map((f) => f.n / f.of)).size === 3) all.push(task);
  };
  for (const of of range(3, 12).filter((of) => of !== 11))
    for (const a of range(1, of - 1)) {
      if (of <= 10) add(2, "fill", a, 0, of);
      for (const b of range(1, of - 1)) {
        if (of > 3 && of <= 8 && a + b < of) add(0, "add", a, b, of);
        if (of > 3 && of <= 10 && b < a) add(1, "take", a, b, of);
        if (of > 3 && of <= 8 && a + b > of) add(3, "add", a, b, of);
        if (of > 4) for (const c of range(1, of - a - b)) add(4, "add", a, b, of, c);
      }
    }
  return all;
}

/**
 * Parts of different sizes, and one size into which all of them break. First it is the smaller one of them, then another
 * one that both reach, then one is taken away, and then the sizes grow. In the end there are three.
 */
function heaps(random: () => number): TowersTask[] {
  const all: TowersTask[] = [];
  const add = (level: number, does: TowersTask["does"], rows: readonly [Fraction, Fraction, Fraction?]) => {
    const [a, b, c] = rows;
    const sizes = rows.flatMap((f) => (f ? [f.of] : []));
    const common = least(...sizes);
    const fits = (n: number) => n > 2 && n <= 24 && n % common !== 0;
    // Two of three meet there, the bottom numbers were added, or only one of them gets there.
    const pairs = c
      ? [least(a.of, b.of), least(a.of, c.of), least(b.of, c.of)]
      : [a.of + b.of, Math.max(...sizes)];
    const near = [common - 1, common + 1, common + 2, common - 2];
    const some = sizes
      .flatMap((of) => range(1, 24).map((i) => i * of))
      .filter((n) => Math.abs(n - common) < 7);
    const offers = offersOf(common, [...new Set(pairs)].filter(fits).concat(some, near), random, fits);
    const id = called(
      c ? "three" : does,
      [level, ...sizes.flatMap((of, i) => [rows[i]?.n ?? 0, of])],
      common,
    );
    if (offers) all.push({ id, level, at: "towers", does, a, b, ...(c && { c }), offers });
  };
  const some = upTo(12).flatMap(partsOf).filter(plain);
  const value = (f: Fraction) => f.n / f.of;
  for (const a of some)
    for (const b of some) {
      if (a.of === b.of) continue;
      const common = least(a.of, b.of);
      if (common > 24) continue;
      const most = Math.max(a.of, b.of);
      if (value(a) + value(b) < 1.0001) {
        if (common === most) {
          if (common <= 10) add(0, "add", [a, b]);
        } else add(common <= 12 ? 1 : 3, "add", [a, b]);
      }
      if (value(a) > value(b) && common !== most) add(common <= 12 ? 2 : 3, "take", [a, b]);
      else if (value(a) > value(b) && common <= 12 && a.n < 6) add(2, "take", [a, b]);
      // Of three, only parts that one can still see: one of each size, or two of the largest.
      if (a.n > 2 || b.n > 2) continue;
      for (const c of some) {
        if (c.n > 1 || c.of === a.of || c.of === b.of) continue;
        if (value(a) + value(b) + value(c) > 1.0001) continue;
        const of = least(common, c.of);
        if (of <= 24) add(of === Math.max(most, c.of) ? 4 : 5, "add", [a, b, c]);
      }
    }
  return all;
}

/** One part of each, then several, then one is taken away, and then what can also be written in fewer parts. */
function wings(): ButterflyTask[] {
  const all: ButterflyTask[] = [];
  const some = range(2, 10).flatMap(partsOf).filter(plain);
  for (const a of some)
    for (const b of some) {
      const body = a.of * b.of;
      if (a.of === b.of || body > 42) continue;
      const [p, q] = [a.n * b.of, b.n * a.of];
      const alone = shared(a.of, b.of) === 1;
      const add = (level: number, does: ButterflyTask["does"]) => {
        const sum = fraction(does === "add" ? p + q : p - q, body);
        const id = called(does, [a.n, a.of, b.n, b.of], say(sum));
        all.push({ id, level, at: "butterfly", does, a, b });
      };
      if (p + q <= body) add(alone ? (a.n * b.n === 1 ? 0 : 1) : 3, "add");
      if (p > q) add(alone ? 2 : 3, "take");
    }
  // Large numbers wait until one knows the way.
  return all.filter(({ level, a, b }) => level > 0 || a.of * b.of <= 30);
}

/** Every part has its mark, then there are more marks than parts, and then there are none. */
function spans(): BridgeTask[] {
  const all: BridgeTask[] = [];
  const add = (level: number, ask: Fraction, marks: number) =>
    void (
      ask.n > 1 &&
      all.push({
        id: called("place", [level, ask.n, ask.of, marks], say(ask)),
        level,
        at: "bridge",
        ask,
        marks,
      })
    );
  for (const of of upTo(10))
    for (const ask of partsOf(of)) {
      if (of <= 8) add(0, ask, of);
      for (const marks of upTo(12)) if (marks > of && marks % of === 0) add(1, ask, marks);
      if (of <= 6) add(2, ask, 0);
      if (of >= 5) add(3, ask, 0);
    }
  return all;
}

/** Slices that fill one plate and more, then two plates and more, and then the same the other way round. */
function stalls(): PiesTask[] {
  const all: PiesTask[] = [];
  for (const of of range(2, 6))
    for (const n of range(of + 1, 3 * of - 1)) {
      const two = n > 2 * of;
      if (n % of === 0 || n > 14) continue;
      const add = (level: number, does: PiesTask["does"]) =>
        void all.push({ id: called(does, [level, n, of], `${n}/${of}`), level, at: "pies", does, n, of });
      if (!two && of < 6) add(0, "serve");
      if (two || of > 4) add(1, "serve");
      if (!two) add(2, "order");
      if (two || of > 4) add(3, "order");
    }
  return all;
}

/** A part of an amount, first of a small one. Then a part of a part: one row of several, and then more of both. */
function floors(): MosaicTask[] {
  const all: MosaicTask[] = [];
  for (const of of range(2, 6))
    for (const across of partsOf(of))
      for (const rows of range(2, 5)) {
        const tiles = of * rows;
        const level = tiles <= 12 ? 0 : 1;
        // Two and two are four, whether one adds or multiplies, so it shows nothing. The same for two by two.
        if (!(across.n === 2 && rows === 2))
          all.push({
            id: called("amount", [across.n, of, rows], across.n * rows),
            level,
            at: "mosaic",
            across,
            down: null,
            rows,
          });
        if (of === 2 && rows === 2) continue;
        for (const down of partsOf(rows)) {
          if (!plain(across) || !plain(down)) continue;
          const lit = across.n * down.n;
          const id = called("part", [down.n, rows, across.n, of], `${lit}/${tiles}`);
          all.push({
            id,
            level: lit > across.n && lit > down.n ? 3 : 2,
            at: "mosaic",
            across,
            down,
            rows: 1,
          });
        }
      }
  return all;
}

/** Whole ways and boards that are one part, then boards of several parts, then ways that are parts themselves. */
function ditches(random: () => number): BoardsTask[] {
  const all: BoardsTask[] = [];
  const add = (way: Fraction, board: Fraction) => {
    const many = boardsIn({ way, board } as BoardsTask);
    const inBoards = (way.n * board.of) / way.of;
    // It comes out whole, and one can count them.
    if (!Number.isInteger(many) || many < 2 || many > 12 || inParts(way, board.of) === null) return;
    const level = way.of === 1 ? (board.n === 1 ? 0 : 1) : board.n === 1 ? 2 : 3;
    // So much too long isn't seen any more.
    const long = board.n / board.of / Math.max(1, way.n / way.of);
    const fits = (n: number) => n > 0 && n <= 16 && n * long <= 2;
    const wrong = [
      board.n > 1 ? inBoards : board.of,
      way.of > 1 ? board.of / way.of : board.of,
      way.n,
      board.n,
      many + 1,
      many - 1,
      way.n + board.of,
    ].filter((n) => Number.isInteger(n) && n !== many);
    const offers = offersOf(many, wrong, random, fits);
    const id = called("boards", [way.n, way.of, board.n, board.of], many);
    if (offers) all.push({ id, level, at: "boards", way, board, offers });
  };
  for (const board of upTo(12).flatMap(partsOf).filter(plain)) {
    for (const n of range(1, 6)) if (n < 5 || board.n > 1) add(fraction(n, 1), board);
    for (const of of upTo(6))
      for (const n of range(1, of * 2)) if (n % of && plain(fraction(n, of))) add(fraction(n, of), board);
  }
  return all;
}

/** Everything that is asked in the street of the fractions, at all ten stations. It is computed when one comes there. */
export function fractions(random: () => number): FractionsTask[] {
  return [
    ...fountains(),
    ...walls(random),
    ...races(),
    ...pours(),
    ...heaps(random),
    ...wings(),
    ...spans(),
    ...stalls(),
    ...floors(),
    ...ditches(random),
  ];
}
