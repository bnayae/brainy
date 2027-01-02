import { languages } from "@brainy/language";
import { beyond, inside, places } from "@brainy/world/town/places";
import { expect, test } from "vitest";
import { shutIn } from "./games";
import { linkAfter, links } from "./links";

// A place that isn't for a language isn't there at all, so nothing may lead to it (docs/languages.md).
for (const { id } of languages)
  test(`${id}: nothing leads to a place that isn't for this language`, () => {
    const shut = shutIn(id);
    const open = places.filter((p) => !shut.includes(p.id));
    expect(open.length).toBeGreaterThan(8);
    // What is behind a place that isn't there isn't there either, or nobody could get to it.
    for (const [to, from] of Object.entries({ ...inside, ...beyond }))
      if (shut.includes(from)) expect(shut, `${to} is behind ${from}`).toContain(to);
    // The street opens its hints, its clouds and its signs only for what is there: they all go by this list.
    for (const l of links)
      expect(shut).not.toContain(linkAfter(l.from.game, l.from.after, (to) => !shut.includes(to))?.to);
  });
test("in the language of the source everything is there", () => {
  expect(shutIn("he")).toEqual([]);
});
