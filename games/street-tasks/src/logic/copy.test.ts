import { expect, test } from "vitest";
import pack from "../packs/garden-copy.json";
import { FOUR } from "./cell";
import { COPY_HINTS, Copy } from "./copy";
import { copyTask } from "./copy-item";

const task = copyTask.parse(pack.items[0]);
const put = (c: Copy) => c.put(FOUR.indexOf(c.needs ?? "A"));

test("each letter gets the one that it fits, from the right to the left, until all have theirs", () => {
  const c = new Copy(task, () => 0);
  const strand = c.state.strand;
  const seen: string[] = [];
  while (c.now) {
    seen.push(`${c.now.letter}${c.needs}`);
    expect(put(c)).toBe(true);
  }
  expect(seen.join(" ")).toBe(
    [...strand]
      .slice(0, task.puts)
      .reverse()
      .map((l) => `${l}${{ A: "T", T: "A", G: "C", C: "G" }[l]}`)
      .join(" "),
  );
  expect(c.state).toMatchObject({ part: "copied", done: 8 });
});

test("a letter that doesn't fit stays out, and is told", () => {
  const c = new Copy(task, () => 0);
  const wrong = FOUR.findIndex((l) => l !== c.needs);
  const { done } = c.state;
  expect(c.put(wrong)).toBe(false);
  expect(c.state).toMatchObject({ done, missed: FOUR[wrong] });
  put(c);
  expect(c.state.missed).toBeNull();
});

test("after the copies a new letter comes in, goes on, and then it ends", () => {
  for (let k = 0; k < task.strands.length; k++) {
    const c = new Copy(task, () => k / task.strands.length);
    while (c.now) put(c);
    expect(c.next()).toBe(false);
    expect(c.state.part).toBe("fresh");
    // It is the change that the laboratory tells of: a G in the place of an A.
    expect(c.state.strand[c.state.other?.at ?? -1]).toBe("A");
    expect(c.state.other?.letter).toBe("G");
    expect(c.next()).toBe(false);
    expect(c.next()).toBe(true);
  }
});

test("whoever opens it again copies another strand", () => {
  const c = new Copy(task);
  for (let i = 0; i < 20; i++) {
    const { strand } = c.state;
    c.open();
    expect(c.state.strand).not.toBe(strand);
  }
});

test("the help goes round, and whoever leaves closes it", () => {
  const c = new Copy(task);
  for (let i = 0; i <= COPY_HINTS; i++) c.hint();
  expect(c.state.hints).toBe(1);
  c.leave();
  expect(c.state.hints).toBe(0);
});
