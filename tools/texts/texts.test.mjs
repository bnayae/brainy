import { expect, test } from "vitest";
import { books, gather } from "./books.mjs";
import { compare, faults } from "./cli.mjs";
import { read } from "./read.mjs";

const of = (code) => read(code, "a.tsx").texts.map(({ kind, said }) => [kind, said]);

test("every kind of Hebrew in the code is found, and nothing else", () => {
  expect(of('const a = "שלום"; const b = "hello"; // הערה')).toEqual([["text", "שלום"]]);
  expect(of("const a = `נשארו ${n} מתוך ${all.length}`;")).toEqual([["words", "נשארו {0} מתוך {1}"]]);
  expect(of('const a = <p title="כותרת">שורה <b>{x}</b></p>;')).toEqual([
    ["attribute", "כותרת"],
    ["page", "שורה"],
  ]);
});
test("what is surely wrong in a translation is found without reading it", () => {
  const terms = { טור: { is: "column", not: ["row"] } };
  const wrong = (he, said) => faults(he, said, { terms });
  expect(wrong("נשארו {0}", "{0} are left")).toEqual([]);
  expect(wrong("נשארו {0}", "some are left")[0]).toContain("values");
  expect(wrong("נשארו 10", "11 are left")[0]).toContain("numbers");
  expect(wrong("עוד טור", "another row")[0]).toContain("column");
  expect(wrong("עוד טור", "עוד column")[0]).toContain("Hebrew");
  expect(wrong("כן", "Yes, this is surely what you would like to do now")[0]).toContain("letters long");
  expect(wrong("כן", "")).toEqual(["empty"]);
});
test("a Hebrew line that changed is missing again, and the old one is known to be old", () => {
  const code = (said) => [{ path: "a.ts", texts: [{ said }] }];
  const book = { "a.ts": { שלום: "Hello" } };
  expect(compare("en", code("שלום"), book)).toMatchObject({ missing: [], old: [] });
  expect(compare("en", code("שלום לך"), book)).toMatchObject({
    missing: [{ said: "שלום לך" }],
    old: [{ said: "שלום" }],
  });
});
test("nothing in the books of the languages is wrong", () => {
  const sources = gather();
  expect(sources.length).toBeGreaterThan(200);
  expect(compare("en", sources, books("en")).wrong).toEqual([]);
});
