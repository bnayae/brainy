import { expect, test } from "vitest";
import { partOf } from "./later";

const file = (name: string) => `../../packages/world/assets/${name}`;

test("what isn't needed at first is in a part, and everything else is in the install", () => {
  expect(partOf([file("music/slow-burn-1.mp3")])).toBe("music");
  expect(partOf([file("music/take-the-lead-1.mp3")])).toBeUndefined();
  expect(partOf([file("street.bin")])).toBe("sketch");
  expect(partOf([file("sketch-near.webp")])).toBe("sketch");
  expect(partOf([file("stage/sketch-near.webp")])).toBe("sketch");
  expect(partOf([file("stage/city-near.webp")])).toBeUndefined();
  expect(partOf([file("characters/runner.glb")])).toBeUndefined();
  expect(partOf(["src/index.css"])).toBeUndefined();
  expect(partOf([])).toBeUndefined();
});

test("a file with two names is in the install when one of them is", () => {
  expect(partOf([file("sketch-gate.webp"), file("city-gate.webp")])).toBeUndefined();
});
