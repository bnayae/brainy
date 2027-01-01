import { expect, test } from "vitest";
import { buildOf, CLUES, EXPLAINS, GLOW_HINTS, Glow, INTRO } from "../logic";
import { jelly } from "./jelly-street";
import { jellyWords, LINKS } from "./jelly-words";
import { OPENING } from "./opening";

const task = jelly.packs[0]?.items[0];
if (!task) throw new Error("There is no jellyfish");
const ALL = [..."TCAG"].flatMap((a) => [..."TCAG"].flatMap((b) => [..."TCAG"].map((c) => a + b + c)));
const turnTo = (g: Glow, three: string) => {
  for (const i of [0, 1, 2]) for (let k = 0; k < 4 && g.middle[i] !== three[i]; k++) g.turn(i);
};
/** Everything that is ever said, from the first step to the free play. */
const all = () => {
  const said: { name: string; text: string }[] = [];
  const g = new Glow(task, () => 0.3);
  const say = () => {
    for (const here of [-1, 0, 3]) said.push(jellyWords(g, here));
    for (let i = 0; i < GLOW_HINTS; i++) {
      g.hint();
      said.push(jellyWords(g));
    }
    g.leave();
    for (const id of [...EXPLAINS, ...CLUES])
      for (let i = 0; i < 3; i++) {
        g.press(id);
        if (g.state.point) said.push(jellyWords(g));
        else break;
      }
    g.leave();
  };
  for (let i = 0; i < INTRO; i++) {
    say();
    g.on();
  }
  while (g.next) {
    say();
    for (const i of [0, 1, 2]) {
      const was = g.state.letters;
      g.build(i);
      say();
      if (g.state.letters !== was) break;
    }
  }
  g.on();
  for (const light of ["CAT", "TGG", "TAC", null]) {
    say();
    for (const three of ALL.filter((t) => t !== light)) {
      turnTo(g, three);
      if (g.done) break;
      said.push(jellyWords(g, 0), jellyWords(g, 3));
      if (buildOf(three) !== buildOf(light ?? "")) g.test();
      said.push(jellyWords(g, 3));
    }
    if (!light) break;
    turnTo(g, light);
    g.test();
    expect(g.done).toBe(true);
    say();
    g.on();
  }
  return said;
};

test("there is always something to do or to know, and it finds room on a phone", () => {
  for (const { name, text } of all()) {
    expect(name.length, name).toBeLessThan(34);
    expect(name.length, name).toBeGreaterThan(5);
    expect(text.length, text).toBeGreaterThan(8);
    expect(text.length, text).toBeLessThan(48);
    expect(`${name} ${text}`).not.toMatch(/undefined|null| {2}|מביאה $/);
  }
});

test("each link that letters may build has a name and a formula", () => {
  for (const link of new Set(ALL.map(buildOf))) if (link !== "*") expect(LINKS[link]?.[1]).toMatch(/^C\d/);
});

test("nothing is called a mistake, and a clue doesn't name the link before one saw which it is", () => {
  for (const { name, text } of all()) expect(`${name} ${text}`).not.toMatch(/טעות|לא נכון|כל הכבוד/);
  const g = new Glow(task);
  for (let i = 0; i < INTRO; i++) g.on();
  while (g.next) g.build(g.state.choices.indexOf(g.next.letters));
  g.on();
  g.press("letters");
  expect(jellyWords(g).text).not.toContain("היסטידין");
  g.press("colour");
  g.press("letters");
  expect(jellyWords(g).text).toContain("היסטידין");
  g.press("letters");
  // The help shows the way, and never the letters themselves.
  for (let i = 0; i < GLOW_HINTS; i++) {
    g.hint();
    expect(jellyWords(g).text).not.toMatch(/CA[TC]|היסטידין/);
  }
});

test("what is said before one changes a letter on somebody finds room too", () => {
  for (const { name, text, help } of OPENING) {
    expect(name.length, name).toBeLessThan(34);
    for (const t of [text, help]) expect(t.length, t).toBeLessThan(48);
  }
});
