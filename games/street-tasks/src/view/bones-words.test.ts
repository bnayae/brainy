import { expect, test } from "vitest";
import { bones } from "..";
import { BONE_HINTS, Bones, STAYS } from "../logic";
import { bonesWords } from "./bones-words";
import { unread } from "./sums";

test("whatever one did on the plate, it says what is asked and what one does next", () => {
  const all = bones.packs[0]?.items ?? [];
  const b = new Bones(all);
  const says = () => {
    const { name, text } = bonesWords(b.state, all.length);
    expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null/);
    expect(unread(name) + unread(text)).toBe("");
    expect(name.length, name).toBeGreaterThan(3);
    expect(name.length, name).toBeLessThan(36);
    expect(text.length, text).toBeGreaterThan(3);
    expect(text.length, text).toBeLessThan(48);
  };
  for (let i = 0; i < all.length; i++) {
    says();
    for (let k = 0; k < BONE_HINTS; k++) {
      b.hint();
      says();
    }
    b.stand("עצם הבריח", STAYS);
    says();
    b.stand(b.state.task.plate[0] ?? "", STAYS);
    for (let k = 0; k < 2; k++) {
      says();
      b.next();
    }
  }
  says();
});
