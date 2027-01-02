import { expect, test } from "vitest";
import { LAB_HINTS, Lab, type LabTask } from "../logic";
import { laboratory } from "./lab-street";
import { labWords } from "./lab-words";

const items: readonly LabTask[] = laboratory.packs[0]?.items ?? [];
const all = () => {
  const said: { name: string; text: string }[] = [];
  for (const begin of [0.1, 0.9]) {
    const lab = new Lab(items, () => begin);
    const say = () => {
      said.push(labWords(lab.state));
      for (let i = 0; i < LAB_HINTS; i++) {
        lab.hint();
        said.push(labWords(lab.state));
      }
      lab.leave();
    };
    say();
    for (const { id, places } of items) {
      lab.open(id);
      say();
      for (let k = 0; k < 3; k++)
        places.forEach((_, i) => {
          lab.swap(i);
          say();
        });
      lab.back();
    }
  }
  return said;
};

test("there is always something to do or to know, and it finds room on a phone", () => {
  for (const { name, text } of all()) {
    expect(name.length, name).toBeLessThan(34);
    expect(text.length, text).toBeGreaterThan(8);
    expect(text.length, text).toBeLessThan(48);
    expect(`${name} ${text}`).not.toMatch(/undefined|null/);
  }
});

test("nothing is right or wrong, and no look is better or the usual one", () => {
  for (const { name, text } of all()) {
    expect(`${name} ${text}`).not.toMatch(/✓|טעות|כל הכבוד|רגיל|יפה|נורמלי|פגום|מחלה|פגם|אמא|אבא|הורים/);
    expect(name).not.toMatch(/נכון/);
  }
});

test("what is said is what is seen", () => {
  const lab = new Lab(items, () => 0.1);
  lab.open("eyes");
  expect(labWords(lab.state).name).toBe("האות A: עיניים חומות");
  lab.swap(0);
  expect(labWords(lab.state)).toEqual({ name: "G במקום A: עיניים כחולות", text: "פחות מלנין, ולא צבע כחול" });
  lab.back();
  lab.open("skin");
  lab.swap(1);
  expect(labWords(lab.state).name).toBe("G במקום C: פחות מלנין");
});
