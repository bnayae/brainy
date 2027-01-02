import { expect, test } from "vitest";
import { BLOW, feasts, forms, OPENS, Paper, type PaperAnswer, paperTask, tools } from "./paper";

const rolls = (seed: number) => {
  let n = seed * 7919;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
};
const right = (p: Paper): PaperAnswer => {
  const { round, task } = p.state;
  if (!round) return feasts[task.feast][0];
  if (round === 2) return "sheets-50";
  return task.craft === "tool" ? p.tool : (`blows-${forms[p.form].blows}` as PaperAnswer);
};
const through = (p: Paper, a = right(p)) => {
  p.choose(a);
  p.saw();
  p.next();
};

test("one of three chisels makes the form, and no other could do it too", () => {
  const seen = new Set<string>();
  for (let seed = 1; seed < 300; seed++) {
    const { feast, offers, craft, form, tools: chisels, blows, spot, colour } = paperTask(rolls(seed));
    seen.add(form).add(feast).add(craft);
    expect([...offers].sort()).toEqual([...feasts[feast]].sort());
    expect(new Set(chisels).size).toBe(3);
    expect(chisels).toContain(forms[form].tool);
    if (form === "circle") expect(chisels).not.toContain("gouge");
    if (form === "diamond") expect(chisels).not.toContain("flat");
    if (craft === "blows") expect(forms[form].blows).toBeGreaterThan(1);
    expect(blows).toContain(`blows-${forms[form].blows}`);
    expect([...blows].sort()).toEqual(blows);
    expect(spot).toBeLessThan(2);
    expect(colour).toBeLessThan(5);
  }
  expect(seen.size).toBe(Object.keys(forms).length + Object.keys(feasts).length + 2);
  expect(paperTask(rolls(3), true)).toMatchObject({ feast: "way", form: "leaf", craft: "tool" });
});

test("first one finds out what the day is about, and whoever guessed otherwise guesses again", () => {
  const p = new Paper(rolls(2), true);
  expect(p.blows).toBe(null);
  p.choose("sign");
  expect(p.blows).toBe(null);
  p.saw();
  expect(p.state.phase).toBe("saw");
  p.next();
  expect(p.state).toMatchObject({ phase: "guess", round: 0, tried: ["sign"], wrong: 1 });
  through(p);
  expect(p.state).toMatchObject({ phase: "guess", round: 1, tried: [], right: 1 });
});

test("whoever takes another chisel sees what it leaves, and then finds the one", () => {
  const p = new Paper(rolls(2), true);
  through(p);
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

test("blows are counted in another round, and it ends also for whoever guessed the sheets otherwise", () => {
  let counted = 0;
  for (let seed = 1; seed < 40; seed++) {
    const p = new Paper(rolls(seed));
    through(p);
    if (p.state.task.craft === "blows") {
      counted++;
      const off = p.answers.find((a) => a !== right(p)) as PaperAnswer;
      p.choose(off);
      expect(p.blows).toEqual({ tool: p.tool, many: Number(off.split("-")[1]) });
      p.saw();
      p.next();
    }
    through(p);
    expect(p.answers).toEqual(["sheets-1", "sheets-10", "sheets-50"]);
    p.choose(seed % 2 ? "sheets-10" : "sheets-50");
    expect(p.blows).toBe(null);
    p.tick(OPENS);
    p.next();
    expect(p.state.phase).toBe("over");
    expect(p.state.right).toBe(seed % 2 ? 2 : 3);
  }
  expect(counted).toBeGreaterThan(5);
});

test("it is found again as it was, and nothing that is broken is taken", () => {
  const p = new Paper(rolls(5));
  through(p);
  expect(new Paper(rolls(9), false, p.keeps).keeps).toEqual(p.keeps);
  const circle = { ...p.keeps, form: "circle", craft: "blows" };
  for (const bad of [null, 3, {}, { ...p.keeps, round: 7 }, { ...p.keeps, form: "square" }, circle])
    expect(new Paper(rolls(9), false, bad).state.round).toBe(0);
});

test("points and help are there while one guesses, and never while it is cut", () => {
  const p = new Paper(rolls(4));
  expect(p.points).toEqual(["table", "evening"]);
  p.point("side");
  expect(p.state.point).toBe(null);
  p.point("table");
  p.hint();
  p.hint();
  p.hint();
  expect(p.state).toMatchObject({ hints: 2, point: null, seen: ["table"] });
  p.shows("open");
  expect(p.answers).toEqual([]);
  p.shows("close");
  p.choose(right(p));
  expect([p.points, p.asks, p.hints]).toEqual([[], false, false]);
  p.saw();
  p.next();
  expect(p.points).toEqual(["chisels", "flower"]);
  expect(p.state.seen).toEqual([]);
  expect(tools).toHaveLength(4);
});
