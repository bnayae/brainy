import { expect, test } from "vitest";
import pack from "../packs/garden-jelly.json";
import { buildOf, threesOf } from "./code";
import { CLUES, EXPLAINS, GLOW_HINTS, Glow, INTRO, rewritten } from "./glow";
import { glowTask } from "./glow-item";
import { chance } from "./made/seeds";

const task = glowTask.parse(pack.items[0]);
const begun = () => {
  const g = new Glow(task);
  for (let i = 0; i < INTRO; i++) g.on();
  return g;
};
const built = () => {
  const g = begun();
  while (g.next) g.build(g.state.choices.indexOf(g.next.letters));
  return g;
};
/** At the first challenge. */
const asked = () => {
  const g = built();
  g.on();
  return g;
};
/** Turns the letters in the middle until these are there, and presses the lamp. */
const tries = (g: Glow, three: string) => {
  for (const i of [0, 1, 2]) for (let k = 0; k < 4 && g.middle[i] !== three[i]; k++) g.turn(i);
  return g.test();
};

test("three letters build a link, by the table of nature, and it is known which ones build it", () => {
  expect(["ATG", "TAA", "TGG", "GGT", "TAT", "CAT", "TCT", "TTC"].map(buildOf).join("")).toBe("M*WGYHSF");
  expect(buildOf("TC")).toBe("");
  expect(["Y", "H", "W", "F", "*"].map(threesOf)).toEqual([
    ["TAT", "TAC"],
    ["CAT", "CAC"],
    ["TGG"],
    ["TTT", "TTC"],
    ["TAA", "TAG", "TGA"],
  ]);
});

test("first it is explained in steps, forward and back, and then one builds", () => {
  const g = new Glow(task);
  g.before();
  expect(g.state).toMatchObject({ part: "intro", step: 0 });
  g.on();
  g.on();
  g.before();
  expect(g.state.step).toBe(1);
  expect(g.points).toEqual([]);
  for (let i = 1; i < INTRO; i++) g.on();
  expect(g.state.part).toBe("build");
  expect(g.state.choices).toHaveLength(3);
});

test("the choices are the same letters in another order, and only one builds the link that is asked for", () => {
  for (const { letters, others } of task.links) {
    for (const o of others) expect([...o].sort()).toEqual([...letters].sort());
    expect(new Set([letters, ...others].map(buildOf)).size).toBe(3);
  }
});

test("what builds another link stays out, and is tried only once", () => {
  const g = begun();
  const wrong = g.state.choices.findIndex((c) => c !== g.next?.letters);
  const three = g.state.choices[wrong];
  expect(g.build(wrong)).toBe(false);
  expect(g.build(wrong)).toBe(false);
  expect(g.state).toMatchObject({ letters: "", tried: [three] });
  expect(g.build(g.state.choices.indexOf(task.links[0]?.letters ?? ""))).toBe(true);
  expect(g.state).toMatchObject({ letters: "TCT", tried: [] });
  expect(g.light).toBeNull();
});

test("nine letters give green light, and then another light is asked for", () => {
  const g = built();
  expect([g.state.letters, g.links.join(""), g.light, g.state.part]).toEqual([
    "TCTTATGGT",
    "SYG",
    "green",
    "lit",
  ]);
  g.turn(0);
  expect(g.middle).toBe("TAT");
  g.on();
  expect([g.state.part, g.goal?.light, g.wanted, g.light]).toEqual(["lock", "blue", "H", "green"]);
});

test("a letter is turned, and only the lamp tells what came of it", () => {
  const g = asked();
  expect(g.test()).toBe(false);
  g.turn(0);
  expect([g.middle, g.light, g.links[1]]).toEqual(["CAT", null, ""]);
  expect(g.test()).toBe(true);
  expect([g.light, g.links.join(""), g.done]).toEqual(["blue", "SHG", true]);
});

test("each three says something true: another light, none, a weak one, or that the chain ends", () => {
  const kind = (three: string) => {
    const g = asked();
    tries(g, three);
    return [g.state.tested?.kind, g.light, g.links.join("")];
  };
  expect(kind("CTT")).toEqual(["dark", null, "SLG"]);
  expect(kind("TGG")).toEqual(["other", "cyan", "SWG"]);
  expect(kind("TAC")).toEqual(["other", "green", "SYG"]);
  expect(kind("TTT")).toEqual(["faint", "faint", "SFG"]);
  for (const stop of ["TAA", "TAG", "TGA"]) expect(kind(stop)).toEqual(["stop", null, "S"]);
});

test("from blue to cyan, and to green with other letters, and then one is free", () => {
  const g = asked();
  expect(tries(g, "CAC")).toBe(true);
  g.on();
  expect([g.goal?.light, g.state.fresh, g.light]).toEqual(["cyan", true, "blue"]);
  expect(tries(g, "TGG")).toBe(true);
  // Who turns a letter instead of going on is at the next one too.
  g.turn(0);
  expect(g.goal?.light).toBe("green");
  expect(tries(g, "TAT")).toBe(false);
  expect(g.state.tested?.kind).toBe("same");
  expect(tries(g, "TAC")).toBe(true);
  g.on();
  expect([g.state.part, g.goal, g.changes]).toEqual(["free", null, true]);
  for (const [three, light] of [
    ["CAT", "blue"],
    ["GCA", null],
  ] as const) {
    tries(g, three);
    expect(g.light).toBe(light);
  }
});

test("the points open, go on to their next picture and close, and the next clue is the only one that calls", () => {
  const g = asked();
  expect(g.points).toEqual([...EXPLAINS, ...CLUES]);
  expect(g.nextPoint).toBe("place");
  g.press("light");
  expect([g.state.point, g.nextPoint]).toEqual(["light", null]);
  g.press("light");
  expect([g.state.point, g.state.page]).toEqual(["light", 1]);
  g.press("light");
  expect(g.state.point).toBeNull();
  for (const c of CLUES) {
    expect(g.nextPoint).toBe(c);
    g.press(c);
    g.press(c);
  }
  expect(g.nextPoint).toBeNull();
  tries(g, "CTT");
  expect(g.nextPoint).toBe("letters");
  g.press("colour");
  g.turn(0);
  expect(g.state.point).toBeNull();
});

test("before there is a challenge no clue is there", () => {
  const g = begun();
  expect(g.points).toEqual(EXPLAINS);
  g.press("letters");
  expect(g.state.point).toBeNull();
});

test("the help goes round, and whoever leaves keeps what was reached", () => {
  const g = asked();
  for (let i = 0; i <= GLOW_HINTS; i++) g.hint();
  expect(g.state.hints).toBe(1);
  g.turn(1);
  g.press("dna");
  g.leave();
  expect(g.state).toMatchObject({ hints: 0, point: null, part: "lock" });
  expect(g.middle).toBe("TGT");
});

test("the letters and the order are others each time, and it is the same protein with the same lights", () => {
  const [letters, goals] = [new Set<string>(), new Set<string>()];
  for (let seed = 1; seed <= 600; seed++) {
    const random = chance(seed);
    const now = glowTask.parse(rewritten(task, random));
    expect(now.links.map((l) => buildOf(l.letters)).join("")).toBe("SYG");
    for (const { letters: three, others } of now.links) {
      // The same three letters, and each order builds something else that isn't the end.
      for (const o of others) expect([...o].sort()).toEqual([...three].sort());
      expect(new Set([three, ...others, "TAA"].map(buildOf)).size, `${three} ${others}`).toBe(4);
    }
    expect(now.goals.map((g) => g.light).sort()).toEqual(["blue", "cyan", "green"]);
    expect(now.goals[0]?.not).toBeUndefined();
    expect(now.goals.find((g) => g.not)?.not).toBe(now.links[1]?.letters);
    letters.add(now.links.map((l) => l.letters).join(" "));
    goals.add(now.goals.map((g) => g.light).join(" "));
    // One comes to the end of it, whatever it is.
    const g = new Glow(now, random);
    for (let i = 0; i < INTRO; i++) g.on();
    while (g.next) g.build(g.state.choices.indexOf(g.next.letters));
    g.on();
    for (let i = 0; i < 3; i++) {
      const three = threesOf(g.wanted).find((t) => t !== g.goal?.not) as string;
      expect(tries(g, three), `${goals} ${three}`).toBe(true);
      g.on();
    }
    expect(g.state.part).toBe("free");
  }
  expect(letters.size).toBeGreaterThan(25);
  expect([...goals].sort()).toEqual([
    "blue cyan green",
    "blue green cyan",
    "cyan blue green",
    "cyan green blue",
  ]);
});
