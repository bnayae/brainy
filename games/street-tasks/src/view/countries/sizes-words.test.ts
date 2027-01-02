import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { expect, test } from "vitest";
import { unpack } from "../../../../../packages/world/src/street/load";
import { readEarth } from "../../../../../packages/world/src/town/globe/earth";
import { kmOf } from "../../../../../packages/world/src/town/globe/size";
import { made, PLACES, sizes } from "../../logic";
import { chance } from "../../logic/made/seeds";
import { unread } from "../sums";
import { teaches } from "../teaches";
import { geoSizes } from "./sizes-street";
import { km, shown, waysOf, words } from "./sizes-words";

const tasks = [...geoSizes.packs.flatMap((p) => p.items), ...made.sizes(chance(3))];

test("how large each of them is comes from the globe", () => {
  const file = gunzipSync(readFileSync("packages/world/assets/town/globe/lands.bin"));
  const { countries } = readEarth(
    unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer),
  );
  for (const [key, { ids, km: says }] of Object.entries(PLACES)) {
    const all = ids.map((id) => countries.find((c) => c.id === id));
    expect(all.every(Boolean), key).toBe(true);
    const real = all.reduce((sum, c) => sum + (c ? kmOf(c) : 0), 0) / 1e6;
    expect(Math.abs(says / real - 1), `${key}: ${real}`).toBeLessThan(0.025);
  }
});
test("the yellow way is shorter in every task that says so", () => {
  for (const t of tasks) {
    if (t.ask !== "way") continue;
    const { round, straight } = waysOf(t);
    if (sizes.rightOf(t) === 1) expect(km(round), t.id).toBe(km(straight));
    else expect(straight / round, t.id).toBeGreaterThan(1.05);
  }
});
test("whatever one did at the map, it says what is asked and what one does next, and fits a narrow phone", () => {
  const seen = new Set<string>();
  for (const task of tasks)
    for (let seed = 1; seed < 6; seed++) {
      let n = seed * 7919;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const game = new sizes.Sizes({
        tasks: [task],
        kept: { ...sizes.keptOf(null), at: task.level },
        keep() {},
        random,
      });
      for (let i = 0; i < 14; i++) {
        const { name, text } = words(game.state);
        expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
        expect(unread(name) + unread(text)).toBe("");
        expect(name.length, name).toBeLessThan(33);
        expect(name.length, name).toBeGreaterThan(5);
        expect(text.length, text).toBeLessThan(60);
        expect(text, name).not.toBe("");
        seen.add(`${task.ask} ${game.state.phase}`);
        if (game.state.phase === "done") break;
        const any = Math.floor(random() * 3);
        if (game.open) game.choose(any);
        else game.explain(any);
        if (random() < 0.3) game.hint();
      }
    }
  expect(seen.size).toBe(25);
});

test("help shows another one step by step, and never says what comes out of one's own", () => {
  teaches(tasks, (kept, random) => {
    const game = new sizes.Sizes({ tasks, kept, keep() {}, random });
    return { game, words: () => words(game.state), example: shown };
  });
});
