import { mirrorFiles, words } from "@brainy/world/mirrors";
import { mouthFiles, poseNames } from "@brainy/world/mouth";
import { expect, test } from "vitest";
import game from "../index";

const pairs = game.packs[0]?.items ?? [];
test("the mouth can do everything that the words ask of it, and every word has its voice", () => {
  for (const w of pairs.flatMap((p) => [p.want, p.got])) {
    for (const [, form] of w.keys) expect(poseNames).toContain(form);
    expect(Object.keys(words)).toContain(w.id);
  }
});
test("the place says what it is made of, the mouth too", () => {
  expect(mirrorFiles()).toEqual(expect.arrayContaining([...mouthFiles()]));
});
