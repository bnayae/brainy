import { expect, test } from "vitest";
import { BLOW, forms, OPENS, Paper, type PaperAnswer, paperTask, tools } from "./paper";

const rolls = (seed: number) => {
  let n = seed * 7919;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
};
const right = (p: Paper): PaperAnswer =>
  p.state.round === 0
    ? p.tool
    : p.state.round === 1
      ? (`blows-${forms[p.form].blows}` as PaperAnswer)
      : "sheets-50";

test("one of three chisels makes the form, and no other could do it too", () => {
  const seen = new Set<string>();
  for (let seed = 1; seed < 300; seed++) {
    const { forms: two, tools: offers, blows, spot, colour } = paperTask(rolls(seed));
    const [one, next] = two;
    seen.add(one);
    expect(new Set(offers).size).toBe(3);
    expect(offers).toContain(forms[one].tool);
    if (one === "circle") expect(offers).not.toContain("gouge");
    if (one === "diamond") expect(offers).not.toContain("flat");
    expect(forms[next].tool).not.toBe(forms[one].tool);
    expect(blows).toContain(`blows-${forms[next].blows}`);
    expect([...blows].sort()).toEqual(blows);
    expect(spot).toBeLessThan(8);
    expect(colour).toBeLessThan(5);
  }
  expect(seen.size).toBe(Object.keys(forms).length);
  expect(paperTask(rolls(3), true).forms[0]).toBe("leaf");
});

test("whoever takes another chisel sees what it leaves, and then finds the one", () => {
  const p = new Paper(rolls(2), true);
  const wrong = p.answers.find((a) => a !== "gouge") as PaperAnswer;
  p.choose(wrong);
  expect(p.blows).toEqual({ tool: wrong, many: 1 });
  p.tick(BLOW.begins + BLOW.each + BLOW.ends);
  expect(p.state.phase).toBe("saw");
  p.next();
  p.choose(wrong);
  expect(p.state).toMatchObject({ phase: "guess", tried: [wrong], wrong: 1 });
  p.choose("gouge");
  expect(p.blows).toEqual({ tool: "gouge", many: 2 });
  p.saw();
  expect(p.state.phase).toBe("right");
});

test("then how many blows, then how many sheets, and it ends also for whoever guessed otherwise", () => {
  for (let seed = 1; seed < 40; seed++) {
    const p = new Paper(rolls(seed));
    p.choose(right(p));
    p.saw();
    p.next();
    expect(p.state.round).toBe(1);
    const off = p.answers.find((a) => a !== right(p)) as PaperAnswer;
    p.choose(off);
    expect(p.blows?.many).toBe(Number(off.split("-")[1]));
    p.saw();
    p.next();
    p.choose(right(p));
    p.saw();
    p.next();
    expect(p.answers).toEqual(["sheets-1", "sheets-10", "sheets-50"]);
    p.choose(seed % 2 ? "sheets-10" : "sheets-50");
    expect(p.blows).toBe(null);
    p.tick(OPENS);
    p.next();
    expect(p.state.phase).toBe("over");
    expect(p.state.right).toBe(seed % 2 ? 2 : 3);
  }
});

test("it is found again as it was, and nothing that is broken is taken", () => {
  const p = new Paper(rolls(5));
  p.choose(right(p));
  p.saw();
  p.next();
  expect(new Paper(rolls(9), false, p.keeps).keeps).toEqual(p.keeps);
  for (const bad of [null, 3, {}, { ...p.keeps, round: 7 }, { ...p.keeps, forms: ["circle", "circle"] }])
    expect(new Paper(rolls(9), false, bad).state.round).toBe(0);
});

test("points and help are there while one guesses, and never while it is cut", () => {
  const p = new Paper(rolls(4));
  expect(p.points).toEqual(["chisels", "feast"]);
  p.point("side");
  expect(p.state.point).toBe(null);
  p.point("chisels");
  p.hint();
  p.hint();
  p.hint();
  expect(p.state).toMatchObject({ hints: 2, point: null, seen: ["chisels"] });
  p.shows("open");
  expect(p.answers).toEqual([]);
  p.shows("close");
  p.choose(right(p));
  expect([p.points, p.asks, p.hints]).toEqual([[], false, false]);
  expect(tools).toHaveLength(4);
});
