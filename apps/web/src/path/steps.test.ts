import { expect, test } from "vitest";
import { months, nextStep, skills, subjects } from "./steps";

const day = (iso: string) => Date.parse(iso) / 86_400_000;
const lit = (...ids: string[]) => ids.map((skill, i) => ({ skill, day: i, hinted: false }));

test("the next step stands only on what is lit, and goes on from the last lanterns", () => {
  expect(nextStep([], "math")?.needs).toEqual([]);
  expect(nextStep(lit("times-table", "apples-take"), "math")?.id).toBe("apples-ten");
  expect(nextStep(lit("apples-take", "fraction-part", "fraction-eighths"), "math")?.id).toBe(
    "fraction-equal",
  );
  for (const [id] of subjects) expect(nextStep([], id), id).toBeDefined();
  expect(nextStep(lit(...skills.map((s) => s.id)), "math")).toBeUndefined();
});
test("whoever follows the next step comes to everything", () => {
  const all: string[] = [];
  for (let found = true; found; ) {
    found = false;
    for (const [id] of subjects) {
      const next = nextStep(lit(...all), id);
      if (next) all.push(next.id);
      found ||= !!next;
    }
  }
  expect(all).toHaveLength(skills.length);
});
test("the months go from the first lantern that has a day up to today", () => {
  const all = months([null, day("2027-01-20"), day("2027-02-02")], day("2027-03-05"));
  expect(all.map((m) => m.text)).toEqual(["ינואר", "פברואר", "מרץ"]);
  expect(months([null], 5)).toEqual([]);
});
