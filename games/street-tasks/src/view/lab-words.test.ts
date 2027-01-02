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
      for (const at of places.keys())
        if (lab.wonders(at)) {
          lab.ask(at);
          say();
          lab.guess(at > 0);
          say();
        }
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

test("one is asked before the letter comes, and the help doesn't tell what it will do", () => {
  const lab = new Lab(items, () => 0.1);
  lab.open("eyes");
  lab.ask(0);
  for (let i = 0; i <= LAB_HINTS; i++) {
    const { name, text } = labWords(lab.state);
    expect(name).toBe("G במקום A: מה יקרה?");
    expect(text).not.toMatch(/כחול|חום|חומות/);
    lab.hint();
  }
  lab.guess(true);
  expect(labWords(lab.state)).toEqual({
    name: "G במקום A: עיניים כחולות",
    text: "הפוך ממה שניחשת: פחות מלנין, ולא צבע כחול",
  });
  lab.back();
  lab.open("skin");
  for (const at of [0, 1]) {
    lab.ask(at);
    lab.guess(true);
  }
  expect(labWords(lab.state)).toEqual({
    name: "G במקום C: פחות מלנין",
    text: "במקום אחר G עשתה הפוך. גם המקום חשוב",
  });
});
