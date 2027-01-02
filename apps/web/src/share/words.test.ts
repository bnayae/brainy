import { expect, test, vi } from "vitest";
import { skills, toldOf } from "../path/steps";
import { site, store } from "./links";
import { askNumber, inWords, mountainSays, saysOf, textOf } from "./words";

test("a number is written in words as it is read", () => {
  expect(inWords(4825)).toBe("ארבעת אלפים שמונה מאות עשרים וחמש");
  expect(inWords(1219)).toBe("אלף מאתיים ותשע עשרה");
  expect(inWords(2133)).toBe("אלפיים מאה שלושים ושלוש");
});
test("another language says it without the Hebrew and, and ties the tens to the ones", async () => {
  vi.resetModules();
  vi.doMock("@brainy/language", async (real) => ({ ...(await real<object>()), source: false }));
  const other = (await import("./words")).inWords;
  expect(other(4825)).toBe("ארבעת אלפים שמונה מאות עשרים-חמש");
  expect(other(1213)).toBe("אלף מאתיים שלוש עשרה");
  vi.doUnmock("@brainy/language");
});
test("the number has four digits and no zero, so each of its words says one", () => {
  for (const r of [0, 0.5, 0.9999]) expect(`${askNumber(() => r)}`).toMatch(/^[1-9]{4}$/);
});
test("what stands on the picture says where, and what was found out", () => {
  expect(saysOf("square", undefined)).toEqual({ first: "עכשיו אני", second: "בכיכר המזרקה!", more: [] });
  const skill = skills[0] as (typeof skills)[number];
  const says = saysOf("sea", { place: "sea", at: "x", skills: [skill.id], lit: [] });
  expect(`${says.first} ${says.second}`).toBe("הצלחתי בים המפלצות!");
  expect(says.more).toEqual([`גיליתי: ${skill.name}.`]);
});
test("the mountain says how many, also when there is one or none yet", () => {
  const told = toldOf(skills.slice(0, 2).map((s) => ({ skill: s.id, day: 1, hinted: false })));
  expect(mountainSays(told).more[0]).toContain("2 דברים");
  expect(mountainSays(told.slice(1)).more[0]).toContain("דבר אחד");
  expect(mountainSays([]).more).toEqual([]);
});
test("the words that go along hold the two addresses, each on its own line and with what it is for", () => {
  const android = store ? `\nלאנדרואיד: ${store}` : "";
  expect(textOf("הנה")).toBe(`הנה${android}\nלכל דפדפן: ${site}`);
});
test("without the store only the site goes along", async () => {
  vi.resetModules();
  vi.doMock("./links", () => ({ store: "", site }));
  expect((await import("./words")).textOf("הנה")).toBe(`הנה\nלכל דפדפן: ${site}`);
  vi.doUnmock("./links");
});
