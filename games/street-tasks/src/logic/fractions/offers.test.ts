import { expect, test } from "vitest";
import barrelsPack from "../../packs/fractions-barrels.json";
import boatsPack from "../../packs/fractions-boats.json";
import { fractions } from "../made";
import { chance } from "../made/seeds";
import { answer, offers } from "./barrels";
import { further, why } from "./boats";
import { barrelsTask, boatsTask, type FractionsTask } from "./item";

const mine = <At extends FractionsTask["at"]>(at: At) =>
  fractions(chance(4)).filter((t): t is Extract<FractionsTask, { at: At }> => t.at === at);

const text = ({ n, of }: { n: number; of: number }) => `${n}/${of}`;

test("barrels: three different amounts are offered, and only one of them comes out", () => {
  for (const t of barrelsPack.items.map((raw) => barrelsTask.parse(raw)).concat(mine("barrels"))) {
    const sum = answer(t);
    const all = offers(t);
    expect(new Set(all.map(text)).size, t.id).toBe(3);
    expect(all.filter((f) => f.n * sum.of === sum.n * f.of).map(text), t.id).toEqual([text(sum)]);
    for (const f of all) expect(f.n, t.id).toBeGreaterThan(0);
    // What is more than one barrel is only asked on the last level.
    expect(sum.n > sum.of, t.id).toBe(t.level === 3);
  }
});
test("boats: three different reasons, and each of them is true", () => {
  const value = (s: string) => {
    const [n = 0, of = 1] = s.split("/").map(Number);
    return n / of;
  };
  for (const t of boatsPack.items.map((raw) => boatsTask.parse(raw)).concat(mine("boats"))) {
    const all = why(t);
    expect(new Set(all).size, `${t.id}: ${all.join(", ")}`).toBe(3);
    for (const line of all) {
      const [a = "", sign = "", b = ""] = line.split(" ");
      const [x, y] = [value(a), value(b)];
      expect(sign === "=" ? Math.abs(x - y) < 1e-9 : sign === ">" ? x > y : x < y, `${t.id}: ${line}`).toBe(
        true,
      );
    }
  }
  expect(new Set(boatsPack.items.map((t) => further(boatsTask.parse(t)))).size).toBe(3);
});
