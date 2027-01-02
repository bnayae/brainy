import { expect, test } from "vitest";
import { cast } from "./cast";
import { characters } from "./list";

test("whoever plays isn't met, nobody is met twice, and everybody who is met exists", () => {
  for (const { id } of characters) {
    const met = cast(id);
    expect(met).toHaveLength(4);
    expect(new Set([id, ...met]).size).toBe(5);
    for (const who of met) expect(characters.some((c) => c.id === who)).toBe(true);
  }
});
test("among the friends there is a boy, unless one plays him oneself", () => {
  for (const { id } of characters) {
    const he = cast(id)
      .slice(1)
      .filter((who) => characters.find((c) => c.id === who)?.voice === "him");
    expect(he).toHaveLength(id === "builder" ? 0 : 1);
  }
});
