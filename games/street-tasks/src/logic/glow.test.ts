import { expect, test } from "vitest";
import pack from "../packs/garden-jelly.json";
import { buildOf } from "./code";
import { GLOW_HINTS, Glow } from "./glow";
import { glowTask } from "./glow-item";

const task = glowTask.parse(pack.items[0]);
const built = () => {
  const g = new Glow(task);
  g.open();
  while (g.next) g.build(g.state.choices.indexOf(g.next.letters));
  return g;
};

test("three letters build a link, by the table of nature", () => {
  expect(["ATG", "TAA", "TGG", "GGT", "TAT", "CAT", "TCT", "TTC"].map(buildOf).join("")).toBe("M*WGYHSF");
  expect(["TCT", "TCC", "TCA", "TCG"].map(buildOf).join("")).toBe("SSSS");
  expect(buildOf("TC")).toBe("");
});

test("the choices are the same letters in another order, and only one builds the link that is asked for", () => {
  for (const { letters, others } of task.links) {
    for (const o of others) expect([...o].sort()).toEqual([...letters].sort());
    expect(new Set([letters, ...others].map(buildOf)).size).toBe(3);
  }
});

test("what builds another link stays out, and is tried only once", () => {
  const g = new Glow(task);
  g.open();
  const wrong = g.state.choices.findIndex((c) => c !== g.next?.letters);
  const three = g.state.choices[wrong];
  expect(g.build(wrong)).toBe(false);
  expect(g.build(wrong)).toBe(false);
  expect(g.state).toMatchObject({ letters: "", tried: [three] });
  expect(g.build(g.state.choices.indexOf(task.links[0]?.letters ?? ""))).toBe(true);
  expect(g.state).toMatchObject({ letters: "TCT", tried: [] });
  expect(g.light).toBeNull();
});

test("nine letters give green light, and another one in the middle link blue light", () => {
  const g = built();
  expect(g.state.letters).toBe("TCTTATGGT");
  expect([g.links.join(""), g.light]).toEqual(["SYG", "green"]);
  g.change(1);
  expect([g.links.join(""), g.light, g.state.last?.same]).toEqual(["SHG", "blue", false]);
  g.change(1);
  expect([g.light, g.state.last?.to]).toEqual(["green", "T"]);
});

test("the third letter of the first link may be any, and nothing changes", () => {
  const g = built();
  for (const to of ["C", "A", "G", "T"]) {
    g.change(0);
    expect(g.state.last).toMatchObject({ to, same: true });
    expect(g.light).toBe("green");
  }
});

test("before the light is there no letter can be changed, and whoever opens it again begins anew", () => {
  const g = new Glow(task);
  g.open();
  g.change(0);
  expect(g.state.changes).toBe(0);
  const done = built();
  done.open();
  expect(done.state).toMatchObject({ letters: "", last: null });
  expect(done.state.choices).toHaveLength(3);
});

test("the help goes round, and whoever leaves closes it", () => {
  const g = built();
  for (let i = 0; i <= GLOW_HINTS; i++) g.hint();
  expect(g.state.hints).toBe(1);
  g.leave();
  expect(g.state.hints).toBe(0);
});
