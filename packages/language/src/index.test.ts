import { expect, test } from "vitest";
import { fill, fits, guess, languages } from "./index";
import { keyOf } from "./key";

const asks = (wanted: string[], zone?: string) => guess({ languages: wanted, zone });

test("the language of the device decides, and nobody is asked who doesn't have to be", () => {
  expect(asks(["he-IL", "en-US"], "Asia/Jerusalem")).toEqual({ id: "he" });
  expect(asks(["en-US"], "America/New_York")).toEqual({ id: "en" });
  // Older phones write Hebrew in another way.
  expect(asks(["iw-IL"])).toEqual({ id: "he" });
  // Whoever speaks none of ours gets the one that most people know.
  expect(asks(["fr-FR"], "Europe/Paris")).toEqual({ id: "en" });
  expect(asks([])).toEqual({ id: "en" });
});
test("a device that isn't clear is asked about, with what it is in now first", () => {
  const both = { id: "en", offer: ["en", "he"] };
  expect(asks(["en-US"], "Asia/Jerusalem")).toEqual(both);
  expect(asks(["en-IL"], "Europe/London")).toEqual(both);
  expect(asks(["en-US", "he-IL"], "America/New_York")).toEqual(both);
  expect(asks(["ru-RU"], "Asia/Jerusalem")).toEqual(both);
  // Hebrew isn't the first, and it is the first that we have.
  expect(asks(["ru-RU", "he"], "Asia/Jerusalem")).toEqual({ id: "he" });
});
test("values take their places, and a number chooses its words", () => {
  const by = new Intl.PluralRules("en");
  expect(fill("{1} of {0}", [3, "two"], by)).toBe("two of 3");
  const text = "{0, plural, one {# apple} other {# apples}} in {1}";
  expect(fill(text, [1, "a box"], by)).toBe("1 apple in a box");
  expect(fill(text, [5, "a box"], by)).toBe("5 apples in a box");
  expect(fill("To {0}", ["The Forge"], by)).toBe("To the Forge");
  expect(fill("{0}: closed", ["The Forge"], by)).toBe("The Forge: closed");
  // What comes in is never read as a place of its own.
  expect(fill("{0} {1}", ["{1}", "x"], by)).toBe("{1} x");
});
test("the same Hebrew always has the same key, and a changed one has another", () => {
  expect(keyOf("נכון")).toBe(keyOf("נכון"));
  expect(keyOf("נכון")).not.toBe(keyOf("נכון!"));
});
test("what has no list is for everyone", () => {
  for (const { id } of languages) expect(fits({}, id)).toBe(true);
  expect(fits({ languages: ["he"] }, "en")).toBe(false);
});
