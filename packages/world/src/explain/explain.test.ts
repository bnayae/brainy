import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { type Explanation, lineAt } from "./explanation";
import { explanations, pieces } from "./index";
import { type Mix, Talk } from "./talk";

test("every explanation has words and a sound, and its lines follow one another to the end", async () => {
  expect(explanations.has("rust")).toBe(true);
  for (const [id, { words, file }] of explanations) {
    const it = await words();
    expect(file, id).toBeTruthy();
    expect(it.name && it.text, id).toBeTruthy();
    let end = 0;
    for (const [from, to, who, said] of it.lines) {
      expect(from, said).toBeGreaterThanOrEqual(end);
      expect(to, said).toBeGreaterThan(from);
      expect(["asks", "tells"]).toContain(who);
      end = to;
    }
    expect(end, id).toBeLessThanOrEqual(it.seconds);
    expect(it.seconds - end, id).toBeLessThan(2);
  }
});

test("a formula is written in the colours of its elements", () => {
  expect(pieces("Fe2O3").map(({ text, low }) => [text, low])).toEqual([
    ["Fe", false],
    ["2", true],
    ["O", false],
    ["3", true],
  ]);
  const [fe, two, o] = pieces("Fe2O3");
  expect(fe?.colour).toBe(two?.colour);
  expect(fe?.colour).not.toBe(o?.colour);
  // A mixture says what is in it, and each element has the colour that it has alone.
  expect(pieces("Cu + Sn").map(({ text }) => text)).toEqual(["Cu", " + ", "Sn"]);
  // A group that is there twice: the small number belongs to all of it.
  expect(pieces("Cu(NO3)2").map(({ text, low }) => (low ? `_${text}` : text))).toEqual([
    "Cu",
    "(",
    "N",
    "O",
    "_3",
    ")",
    "_2",
  ]);
  expect(pieces("Cu + Sn")[0]?.colour).toBe(pieces("Cu")[0]?.colour);
  for (const all of ["H2O + NaCl", "CO2", "Cu + Sn", "Au"])
    for (const { text, colour } of pieces(all)) expect(!!colour, text).toBe(text !== " + ");
});

const words: Explanation = {
  name: "",
  text: "",
  seconds: 6,
  lines: [
    [0.2, 2, "asks", "one"],
    [2.5, 5.5, "tells", "two"],
  ],
};
test("the words of a line stay in the breath after it", () => {
  expect(lineAt(words.lines, 0)?.[3]).toBe("one");
  expect(lineAt(words.lines, 2.2)?.[3]).toBe("one");
  expect(lineAt(words.lines, 2.6)?.[3]).toBe("two");
});

beforeEach(() => void vi.useFakeTimers({ toFake: ["performance", "setTimeout"] }));
afterEach(() => void vi.useRealTimers());
const mute: Mix = { on: false, mixer: null, wake() {} };

test("without sound the words go on alone, stop where one stops them, and come to an end", async () => {
  const get = vi.spyOn(globalThis, "fetch");
  const talk = new Talk(words, "a.mp3", mute);
  expect(talk.line).toBeNull();
  await talk.play();
  vi.advanceTimersByTime(1000);
  expect(talk.playing).toBe(true);
  expect(talk.line?.[3]).toBe("one");
  talk.pause();
  vi.advanceTimersByTime(9000);
  expect(talk.at).toBeCloseTo(1);
  await talk.play();
  vi.advanceTimersByTime(2000);
  expect(talk.line?.[3]).toBe("two");
  expect(talk.over()).toBe(false);
  vi.advanceTimersByTime(4000);
  expect(talk.over()).toBe(true);
  expect([talk.playing, talk.at, talk.line]).toEqual([false, 0, null]);
  // Nobody hears it, so nothing is loaded.
  expect(get).not.toHaveBeenCalled();
});

test("whoever stops it while it is still on its way hears nothing", async () => {
  let come = (_: Response) => {};
  vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise((done) => (come = done)));
  const talk = new Talk(words, "a.mp3", { ...mute, on: true });
  const play = talk.play();
  expect(talk.playing).toBe(true);
  talk.pause();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  come(new Response(null, { status: 404 }));
  await play;
  expect([talk.playing, talk.at]).toEqual([false, 0]);
});
