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
  LanternsTask,
  LightsTask,
  MixedTask,
  MosaicTask,
  PiesTask,
  RestTask,
  TowersTask,
  WallTask,
} from "../fractions/item";
import { hangs } from "../fractions/item";
import { amount as amountOf, mixed as mixedAs, result as resultOf } from "../fractions/mixed";
import { leftOver, measured, answer as restAnswer } from "../fractions/rest";
import { decimal, lightsIn, percent } from "../fractions/written";
import { shuffled } from "../ladder";
import { called, offersOf, one, range, several } from "./kit";

/** The sizes of parts that have a name and a colour of their own in the street. */
const SIZES = [2, 3, 4, 5, 6, 8, 9, 10, 12];
const upTo = (most: number) => SIZES.filter((of) => of <= most);
const say = ({ n, of }: Fraction) => `${n}/${of}`;
const over = (n: number, of: number) => `${n}/${of}`;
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

/**
 * Pies that are more than one. First the slices of both stay less than a whole, then they fill one, then some are taken away,
 * then a whole one has to be cut for that, and in the end the slices are of two sizes.
 */
function tables(random: () => number): MixedTask[] {
  const all: MixedTask[] = [];
  const add = (level: number, does: MixedTask["does"], a: Fraction, b: Fraction) => {
    const sum = { does, a, b } as MixedTask;
    const { of, n } = resultOf(sum);
    const [p, q] = [a.n % a.of, b.n % b.of];
    const [x, y] = [Math.floor(a.n / a.of), Math.floor(b.n / b.of)];
    const right = mixedAs(n, of);
    const write = (whole: number, part: number, parts: number) => `${whole || ""} ${part}/${parts}`.trim();
    const wrong =
      does === "add"
        ? [
            // The numbers below were added as well, or the slices that fill a pie were forgotten.
            write(x + y, p + q, a.of + b.of),
            write(x + y, n % of || 1, of),
            write(x + y + 2, n % of || 1, of),
            write(x + y, p + q, of),
          ]
        : [
            // The smaller part was taken from the larger one, whichever it was, or nothing was cut.
            write(x - y, Math.abs(p - q), of),
            write(x - y, n % of || 1, of),
            write(x - y + 1, n % of || 1, of),
            write(Math.max(0, x - y - 1), Math.abs(p - q), of),
            write(x + y, p + q, of),
          ];
    const value = amountOf(right);
    const fits = [...new Map(wrong.filter((w) => !/(^| )0\//.test(w)).map((w) => [amountOf(w), w])).entries()]
      .filter(([v]) => v > 0 && Math.abs(v - value) > 0.001)
      .map(([, w]) => w);
    const [first] = shuffled(fits.slice(0, 2), random);
    const [other] = shuffled(fits, random).filter((w) => w !== first);
    if (!first || !other || n <= 0) return;
    const id = called(does === "add" ? "together" : "away", [a.n, a.of, b.n, b.of], right);
    all.push({ id, level, at: "mixed", does, a, b, offers: shuffled([right, first, other], random) });
  };
  const some = (of: number, most: number) =>
    range(1, most * of - 1)
      .filter((n) => n % of)
      .map((n) => fraction(n, of));
  for (const of of range(2, 6)) {
    for (const a of some(of, 2))
      for (const b of some(of, 2)) {
        // Something is more than one, or it was learned at the barrels.
        if (a.n < of && b.n < of) continue;
        const slices = (a.n % of) + (b.n % of);
        if (slices < of) add(0, "add", a, b);
        else if (slices > of || a.n + b.n < 4 * of) add(1, "add", a, b);
      }
    for (const a of some(of, 4))
      for (const b of some(of, 3))
        if (a.n > b.n && a.n > of && b.n !== a.n) {
          if (a.n % of > b.n % of) add(2, "take", a, b);
          else if (a.n % of < b.n % of) add(3, "take", a, b);
        }
  }
  for (const [few, many] of [
    [2, 4],
    [3, 6],
    [2, 6],
    [2, 8],
    [4, 8],
  ] as const)
    for (const p of some(few, 2))
      for (const q of some(many, 2)) {
        if (!plain(fraction(q.n % many, many)) || (p.n < few && q.n < many)) continue;
        add(4, "add", p, q);
        add(4, "add", q, p);
        if (p.n * many > q.n * few) add(4, "take", p, q);
        else if (p.n * many < q.n * few) add(4, "take", q, p);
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

/**
 * A hundred lights. First whole columns, then single lights beside them, then which of two numbers is more, then percents, and
 * in the end parts that aren't tenths, such as a quarter.
 */
function hundreds(random: () => number): LightsTask[] {
  const all: LightsTask[] = [];
  /** `wrong`: what comes out of a real mistake, the most telling ones first. */
  const add = (level: number, kind: string, asked: string, right: string, wrong: readonly string[]) => {
    const n = lightsIn(right);
    const fits = [...new Map(wrong.map((w) => [lightsIn(w), w])).entries()]
      // So little isn't seen on the floor.
      .filter(([v]) => v !== n && v >= 1)
      .map(([, w]) => w);
    const [first] = shuffled(fits.slice(0, 2), random);
    const [other] = shuffled(fits, random).filter((w) => w !== first);
    if (!first || !other) return;
    all.push({
      id: called(kind, [asked], right),
      level,
      at: "lights",
      does: "light",
      asked: [asked],
      offers: shuffled([right, first, other], random),
    });
  };
  for (const n of range(1, 9)) {
    const [part, point, hundred] = [over(n, 10), decimal(n * 10), percent(n * 10)];
    // A tenth read as a hundredth, as a whole one, or what is still dark.
    add(0, "tenths", part, point, [`0.0${n}`, `${n}.0`, decimal(100 - n * 10), `1.${n}`]);
    add(0, "point", point, part, [
      over(n, 100),
      ...(n > 1 ? [over(1, n)] : []),
      over(10 - n, 10),
      over(10, n),
    ]);
    // The number that one sees, and not how many of a hundred.
    add(3, "parts", part, hundred, [percent(n), percent(10 + n), percent(100 - n * 10)]);
    add(3, "whole", hundred, point, [`0.0${n}`, `${n}.0`, decimal(100 - n * 10)]);
  }
  for (const n of range(1, 99)) {
    if (n % 10 === 0) continue;
    const [t, u] = [Math.floor(n / 10), n % 10];
    const point = decimal(n);
    const turned = u * 10 + t;
    // The nought was forgotten or put in the wrong place, or the digits changed their places.
    const wrong = t
      ? [`${t}.${u}`, decimal(turned), `0.0${t}`, decimal(t * 10)]
      : [`0.${u}`, `${u}.0`, `0.${u}${u}`];
    const parts = t
      ? [over(n, 10), over(turned, 100), over(t, 100)]
      : [over(u, 10), over(u * 10 + u, 100), over(10, u)];
    add(1, "hundredths", over(n, 100), point, wrong);
    add(1, "both", point, over(n, 100), parts);
    add(3, "percent", percent(n), point, wrong);
    add(
      3,
      "percents",
      point,
      percent(n),
      t ? [percent(turned), percent(t), percent(u)] : [percent(u * 10), percent(u * 11)],
    );
  }
  for (const a of range(1, 9))
    for (const b of range(1, 99)) {
      const [t, u] = [Math.floor(b / 10), b % 10];
      const same = b === a * 10;
      if (!u && !same) continue;
      // What looks like more because it is longer, what is more, what has a nought before it, and what is the same.
      const kind = same ? "same" : !t ? "nought" : b > a * 10 ? "more" : "longer";
      if (Math.abs(b - a * 10) > 25 && t) continue;
      const two = [decimal(a * 10), same ? `0.${a}0` : decimal(b)];
      for (const asked of [two, [...two].reverse()])
        all.push({ id: called(kind, asked), level: 2, at: "lights", does: "compare", asked });
    }
  for (const of of [2, 4, 5, 20, 25, 50])
    for (const { n } of partsOf(of)) {
      const part = fraction(n, of);
      if (!plain(part) || n > 12) continue;
      const lights = (n * 100) / of;
      const [point, hundred] = [decimal(lights), percent(lights)];
      // The numbers that one sees put one beside the other, the part that is left, or only one of them.
      const near = of < 10 ? [n * 10 + of, 100 - lights, of * 10] : [of, n * 10, 100 - lights, n];
      add(4, "named", say(part), point, [...(of < 10 ? [`${n}.${of}`] : []), ...near.map(decimal)]);
      add(4, "share", say(part), hundred, near.filter((v) => v < 100).map(percent));
      // The digits of the number, as if they were a fraction.
      const [x, y] = [Math.floor(lights / 10), lights % 10];
      const back = [over(x || 1, y || 10), over(1, lights), over(of, n), over(of - n, of)].filter((w) => {
        const v = lightsIn(w);
        return v < 100 || (v > 100 && v < 400 && !w.endsWith("/1"));
      });
      add(4, "back", point, say(part), back);
      add(4, "turned", hundred, say(part), back);
    }
  return all;
}

/**
 * Lanterns on a rope. First before or after a half, then among two others with the same number below or above, then among any
 * two, then decimal numbers among fractions, and in the end on a rope that goes on to 2.
 */
function ropes(random: () => number): LanternsTask[] {
  const all: LanternsTask[] = [];
  const at = (text: string) => lightsIn(text);
  const make = (level: number, kind: string, hung: readonly string[], mine: string, most: 1 | 2 = 1) => {
    if (!hangs([mine, ...hung], most)) return null;
    const task: LanternsTask = {
      id: called(kind, [mine, ...hung], mine),
      level,
      at: "lanterns",
      hung: [...hung].sort((a, b) => at(a) - at(b)),
      mine,
      most,
    };
    return task;
  };
  const add = (task: LanternsTask | null) => void (task && all.push(task));
  const some = upTo(10).flatMap(partsOf).filter(plain);
  for (const f of some) add(make(0, "half", ["1/2"], say(f)));
  for (const of of range(4, 10))
    for (const a of range(1, of - 1))
      for (const b of range(a + 1, of - 1))
        for (const c of range(1, of - 1))
          if (c !== a && c !== b) add(make(1, "parts", [over(a, of), over(b, of)], over(c, of)));
  for (const n of range(1, 4))
    for (const a of upTo(10))
      for (const b of upTo(10))
        for (const c of upTo(10))
          if (n < Math.min(a, b, c) && a > b && c !== a && c !== b)
            add(make(1, "tops", [over(n, a), over(n, b)], over(n, c)));
  const unlike = (...three: readonly Fraction[]) => new Set(three.map((f) => f.of)).size === 3;
  all.push(
    ...several(120, () => {
      const [a, b, c] = [one(some, random), one(some, random), one(some, random)];
      return unlike(a, b, c) ? make(2, "three", [say(a), say(b)], say(c)) : null;
    }),
  );
  // Quarters may be written with two digits. The others have one.
  const points = [...range(1, 9).map((n) => decimal(n * 10)), "0.25", "0.75"];
  const named = upTo(6).flatMap(partsOf).filter(plain).map(say);
  for (const kind of ["point", "among"] as const)
    all.push(
      ...several(60, () => {
        const [a, b] = [one(named, random), one(kind === "point" ? named : points, random)];
        const mine = one(
          kind === "point" ? points.slice(0, 9) : random() < 0.5 ? named : points.slice(0, 9),
          random,
        );
        return make(3, kind, [a, b], mine);
      }),
    );
  const long = [2, 3, 4, 5]
    .flatMap((of) => range(1, 2 * of - 1).map((n) => fraction(n, of)))
    .filter((f) => plain(f) && f.of > 1);
  const beyond = (t: string) => at(t) > 100;
  all.push(
    ...several(120, () => {
      const wide = [...long.map(say), "0.5", "1.5", "1.2", "0.8"];
      const [a, b, mine] = [one(wide, random), one(wide, random), one(wide, random)];
      // One whole lies somewhere between them, or it is no new question.
      const past = [a, b, mine].filter(beyond).length;
      return past && past < 3 ? make(4, beyond(mine) ? "beyond" : "before", [a, b], mine, 2) : null;
    }),
  );
  return all;
}

/** So many boards, when it comes out whole and one can count them. */
function boardsOf(way: Fraction, board: Fraction, random: () => number, most = 12): BoardsTask | null {
  const many = boardsIn({ way, board } as BoardsTask);
  const inBoards = (way.n * board.of) / way.of;
  if (!Number.isInteger(many) || many < 2 || many > most || inParts(way, board.of) === null) return null;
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
  return offers && { id, level, at: "boards", way, board, offers };
}
/** Whole ways and boards that are one part, then boards of several parts, then ways that are parts themselves. */
function ditches(random: () => number): BoardsTask[] {
  const all: BoardsTask[] = [];
  const add = (way: Fraction, board: Fraction) => {
    const task = boardsOf(way, board, random);
    if (task) all.push(task);
  };
  for (const board of upTo(12).flatMap(partsOf).filter(plain)) {
    for (const n of range(1, 6)) if (n < 5 || board.n > 1) add(fraction(n, 1), board);
    for (const of of upTo(6))
      for (const n of range(1, of * 2)) if (n % of && plain(fraction(n, of))) add(fraction(n, of), board);
  }
  return all;
}

/** Where a part of a board is over, and where a board is longer than all of the way. */
function restOf(level: number, way: Fraction, board: Fraction, random: () => number): RestTask | null {
  const task = { level, way, board } as RestTask;
  const { all: parts, each, boards, left } = measured(task);
  if (!Number.isInteger(parts) || !left || boards > 4 || shared(left, each) > 1) return null;
  const right = restAnswer(task);
  const value = amountOf(right);
  const write = (w: number, n: number, of: number) =>
    n > 0 && n < of ? [`${w || ""} ${n}/${of}`.trim()] : [];
  const over = leftOver(task);
  // What is left in wholes, what is missing of a board, and one part of the whole. Or one next to the other.
  const wrong = boards
    ? [
        ...write(boards, over.n, over.of),
        ...write(boards, each - left, each),
        ...write(boards, 1, board.of),
        ...write(boards + 1, left, each),
        ...write(boards, 1, each + 1),
      ]
    : [
        ...write(0, each - left, each),
        ...write(0, left, each + left),
        ...write(0, 1, each),
        ...write(0, 1, board.of),
      ];
  const fits = [...new Map(wrong.map((w) => [amountOf(w), w])).entries()]
    .filter(([v]) => Math.abs(v - value) > 0.04)
    .map(([, w]) => w);
  const [first] = shuffled(fits.slice(0, 2), random);
  const [other] = shuffled(fits, random).filter((w) => w !== first);
  if (!first || !other) return null;
  const id = called("left", [level, way.n, way.of, board.n, board.of], right);
  return { id, level, at: "rest", way, board, offers: shuffled([right, first, other], random) };
}
/** Ditches where half a board is over, then a third or a quarter, then ways that aren't whole, then boards that are longer than all of it, and in the end to multiply. */
function leftovers(random: () => number): RestTask[] {
  const all: RestTask[] = [];
  const add = (level: number, way: Fraction, board: Fraction) => {
    const { each, boards } = measured({ way, board } as RestTask);
    if (!boards || (level < 2 && (each === 2) !== (level === 0))) return;
    const task = restOf(level, way, board, random);
    if (task) all.push(task);
  };
  const some = upTo(10)
    .flatMap(partsOf)
    .filter((f) => plain(f) && f.n > 1 && f.n < 6);
  for (const board of some) {
    for (const n of range(1, 3)) {
      add(0, fraction(n, 1), board);
      add(1, fraction(n, 1), board);
      add(4, fraction(n, 1), board);
    }
    // At first the way may also end in the middle, in parts like those of the board.
    for (const n of range(board.of + 1, Math.min(3 * board.of - 1, 12)))
      if (plain(fraction(n, board.of))) add(0, fraction(n, board.of), board);
    for (const of of [2, 3, 4, 5])
      for (const n of range(of + 1, 3 * of - 1)) {
        if (!plain(fraction(n, of)) || n > 12) continue;
        add(2, fraction(n, of), board);
        if (of < 4) add(4, fraction(n, of), board);
      }
  }
  for (const n of [1, 2])
    for (const of of range(2, 6))
      for (const each of range(n * of + 1, 12)) {
        const board = fraction(each, of);
        const task = plain(board) && restOf(3, fraction(n, 1), board, random);
        if (task) all.push(task);
      }
  return all;
}
/** One whole divided by this: what another subject sends somebody here with. It is asked at the station where one learns it. */
export function ditch(board: Fraction, random: () => number): BoardsTask | RestTask | null {
  const way = fraction(1, 1);
  if (board.n === 1) return boardsOf(way, board, random, 16);
  return restOf(board.n > board.of ? 3 : board.n === 2 ? 0 : 1, way, board, random);
}

/** What is asked at each of its stations. */
const MAKES: Readonly<Record<FractionsTask["at"], (random: () => number) => FractionsTask[]>> = {
  fountain: fountains,
  wall: walls,
  boats: races,
  barrels: pours,
  towers: heaps,
  butterfly: wings,
  bridge: spans,
  pies: stalls,
  mixed: tables,
  mosaic: floors,
  lights: hundreds,
  lanterns: ropes,
  boards: ditches,
  rest: leftovers,
};
/** Everything that is asked in the street of the fractions, or at one of its stations. It is computed when one comes there. */
export const fractions = (random: () => number, at?: FractionsTask["at"]): FractionsTask[] =>
  at ? MAKES[at](random) : Object.values(MAKES).flatMap((make) => make(random));
