import type { AppleAsk, ApplesTask } from "./apples-item";
import { APPLES } from "./apples-item";
import { BERRIES, type BerriesTask, type BerryAsk } from "./berries-item";
import { int, kindAt, offered, one, type Random, until } from "./draw";
import { BOX, type FruitTask } from "./fruit-item";
import { shuffled } from "./ladder";

// What is asked at the three stands with fruit. Every number here is drawn, and the tests go over thousands of them.

const tenUp = (n: number) => Math.ceil(n / 10) * 10;
const ones = (n: number) => n % 10;

const APPLE_KINDS = ["take", "ten", "took", "rows", "near"] as const satisfies readonly AppleAsk[];
/** How many there were and how many the monkey took, or null when they don't fit this kind. */
function taken(ask: AppleAsk, random: Random): [from: number, take: number] | null {
  switch (ask) {
    case "take": {
      const from = int(random, 5, 10);
      const take = int(random, 2, from - 1);
      // Where both parts are alike one can't say which of them is meant.
      return take * 2 === from ? null : [from, take];
    }
    case "ten": {
      const from = int(random, 11, 17);
      const take = int(random, from - 9, 9);
      return take > from - 10 ? [from, take] : null;
    }
    case "took": {
      // Over the ten, or over one of the next tens.
      const small = random() < 0.35;
      const left = small ? int(random, 4, 9) : int(random, 16, 49);
      const from = left + int(random, 3, 13);
      const [a, b] = [tenUp(left) - left, from - tenUp(left)];
      const bad = !ones(left) || b < 1 || from > APPLES || ones(left) === a || ones(left) === b;
      return bad || (small && from > 18) ? null : [from, from - left];
    }
    case "rows": {
      const from = int(random, 31, 59);
      const take = int(random, 1, 4) * 10;
      return ones(from) && from - take > 10 ? [from, take] : null;
    }
    case "near": {
      const from = int(random, 31, APPLES);
      const take = int(random, 0, 3) * 10 + one(random, [8, 9]);
      // Otherwise one takes it away without thinking of a round number.
      return ones(from) < ones(take) && from - tenUp(take) > 2 ? [from, take] : null;
    }
  }
}
export function makeApples(level: number, random: Random): ApplesTask {
  const ask = kindAt(random, APPLE_KINDS, level);
  const [from, take] = until(() => taken(ask, random));
  const left = from - take;
  const slips = {
    // One began to count with the number that was there.
    take: [left + 1, left - 1],
    // The smaller digit was taken from the larger one.
    ten: [10 + take - ones(from), left + 1, left - 1],
    // A ten too many, or only what goes on after the ten.
    took: [take + 10, take + 1, from - tenUp(left)],
    // Ones were taken in place of tens, or a ten too many.
    rows: [from - take / 10, left + 10, left - 10],
    // What was too much wasn't given back, or was taken once more.
    near: [from - tenUp(take), from - tenUp(take) - (tenUp(take) - take), left + 10],
  }[ask];
  const right = ask === "took" ? take : left;
  return {
    id: `apples-${ask}-${from}-${take}`,
    level,
    ask,
    from,
    take,
    offers: offered(random, right, slips, { most: APPLES }),
  };
}

const BERRY_KINDS = ["both", "ten", "three", "tens", "near"] as const satisfies readonly BerryAsk[];
function parts(ask: BerryAsk, random: Random): number[] | null {
  switch (ask) {
    case "both": {
      const [a, b] = [int(random, 1, 8), int(random, 1, 8)];
      return a !== b && a + b > 4 && a + b <= 10 ? [a, b] : null;
    }
    case "ten": {
      const [a, b] = [int(random, 5, 9), int(random, 3, 9)];
      return a + b > 10 ? [a, b] : null;
    }
    case "three": {
      const a = int(random, 1, 9);
      const rest = int(random, 2, 9);
      const pair = [a, 10 - a];
      // Only two of them make ten, and one knows which.
      if (pair.includes(rest) || pair.some((n) => n + rest === 10)) return null;
      return shuffled([...pair, rest], random);
    }
    case "tens": {
      const [a, b] = [int(random, 11, 38), int(random, 11, 38)];
      return ones(a) && ones(b) && a !== b && a + b <= BERRIES - 1 ? [a, b] : null;
    }
    case "near": {
      const a = int(random, 13, 45);
      const b = int(random, 0, 3) * 10 + one(random, [8, 9]);
      // One sees the whole tens too, so there has to be room for them.
      return ones(a) > tenUp(b) - b && ones(a) < 9 && a + tenUp(b) <= BERRIES ? [a, b] : null;
    }
  }
}
export function makeBerries(level: number, random: Random): BerriesTask {
  const ask = kindAt(random, BERRY_KINDS, level);
  // The last one is said together with the word, and nobody says one and a word for many.
  const all = until(() => {
    const it = parts(ask, random);
    return it?.at(-1) === 1 ? null : it;
  });
  const [a = 0, b = 0] = all;
  const sum = all.reduce((x, y) => x + y, 0);
  const full = ones(a) + ones(b) >= 10;
  const slips = {
    both: [sum + 1, sum - 1],
    // What filled the tray was counted once more, or one began with the number that was there.
    ten: [10 + b, sum - 1, sum + 1],
    // One basket was left out, or the ten was there twice.
    three: [sum + 10, sum - 1, sum + 1],
    // The ten that the ones fill was forgotten, or is there though they don't fill it.
    tens: [full ? sum - 10 : sum + 10, sum + 1, sum - 1],
    // What was too much wasn't taken back, or was added once more.
    near: [a + tenUp(b), a + tenUp(b) + tenUp(b) - b, sum - 10],
  }[ask];
  return {
    id: `berries-${ask}-${all.join("-")}`,
    level,
    ask,
    parts: all,
    offers: offered(random, sum, slips, { most: BERRIES }),
  };
}

const FRUIT_KINDS = ["small", "large", "half", "split", "near"] as const;
export function makeFruit(level: number, random: Random): FruitTask {
  const ask = kindAt(random, FRUIT_KINDS, level);
  const place = int(random, 0, 2);
  switch (ask) {
    case "small":
    case "large": {
      const [least, most, low, high, few, many] =
        ask === "small" ? [10, 30, 3, 7, 2, 5] : [32, 81, 4, 9, 4, 9];
      // Another number that it goes into would be right too.
      const other = (fruits: number) => (n: number) =>
        n > 1 && n <= BOX.rows && fruits % n > 0 && Math.ceil(fruits / n) <= BOX.rows;
      const [each, rows] = until(() => {
        const it = [int(random, low, high), int(random, few, many)] as const;
        const all = it[0] * it[1];
        const wrong = Array.from({ length: BOX.rows }, (_, i) => i + 1).filter(other(all));
        return all >= least && all <= most && wrong.length > 1 ? it : null;
      });
      const fruits = each * rows;
      const fits = other(fruits);
      const offers = offered(random, each, [each + 1, each - 1, rows + 1, rows - 1], {
        most: BOX.rows,
        fits,
      });
      return { id: `fruit-${fruits}-${offers.join("-")}`, level, ask: "pack", fruits, offers };
    }
    case "half": {
      const rows = int(random, 2, 4) * 2;
      const cols = int(random, 3, 9);
      // Two more in each row in place of twice as many, or only almost twice.
      const fits = (n: number) => Math.abs(n - cols * 2) <= 4;
      const slips = [cols + 2, cols + rows / 2, cols * 2 - 2, cols * 2 + 2];
      const offers = offered(random, cols * 2, slips, { most: BOX.cols, fits });
      return { id: `fruit-half-${rows}-${cols}`, level, ask, rows, cols, offers };
    }
    case "split": {
      const [rows, cols] = until(() => {
        const it = [int(random, 3, 9), int(random, 12, 16)] as const;
        return it[0] * (it[1] - 10) === it[1] ? null : it;
      });
      return { id: `fruit-split-${rows}-${cols}`, level, ask, rows, cols, place };
    }
    case "near": {
      const [rows, cols] = [int(random, 3, 9), one(random, [8, 9, 18, 19])];
      return { id: `fruit-near-${rows}-${cols}`, level, ask, rows, cols, place };
    }
  }
}
